-- Migrasi 0017: lengkapi detail notifikasi jadwal, absen, dan tukar shift, serta notifikasi pengajuan baru untuk pengelola.

create or replace function notif_override() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  aktor text;
  sumber_teks text;
  catatan_teks text;
begin
  if tg_op = 'DELETE' then
    insert into notifikasi (penerima_id, jenis, judul, isi)
    values (
      old.profile_id,
      'jadwal',
      'Jadwal kembali ke rotasi',
      format('Tanggal %s kembali mengikuti pola rotasi.', to_char(old.tanggal, 'DD/MM/YYYY'))
    );
    return old;
  end if;

  select nama into aktor from profiles where id = new.dibuat_oleh;
  sumber_teks := case new.sumber
    when 'manual' then 'perubahan manual'
    when 'tukar' then 'tukar shift'
    when 'cuti' then 'absen disetujui'
    when 'pengganti' then 'tugas pengganti'
    else new.sumber
  end;
  catatan_teks := case
    when nullif(trim(coalesce(new.catatan, '')), '') is not null
      then ' Catatan: ' || trim(new.catatan) || '.'
    else ''
  end;

  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (
    new.profile_id,
    'jadwal',
    'Jadwal berubah',
    format(
      'Tanggal %s menjadi %s (%s%s).%s',
      to_char(new.tanggal, 'DD/MM/YYYY'),
      upper(new.status::text),
      sumber_teks,
      case when aktor is not null then ' oleh ' || aktor else '' end,
      catatan_teks
    )
  );
  return new;
end $$;

create or replace function ajukan_absen(
  p_jenis jenis_absen,
  p_mulai date,
  p_selesai date,
  p_alasan text default null,
  p_bukti_path text default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  hasil bigint;
  wajib text;
  pemohon_nama text;
  rentang_teks text;
  alasan_teks text;
begin
  if auth.uid() is null or p_selesai < p_mulai or p_mulai < hari_ini() then
    raise exception 'Rentang tanggal tidak valid';
  end if;
  if (select peran from profiles where id = auth.uid()) <> 'karyawan' then
    raise exception 'Hanya karyawan yang dapat mengajukan';
  end if;
  if length(coalesce(p_alasan, '')) > 500 then
    raise exception 'Alasan terlalu panjang';
  end if;
  if p_bukti_path is not null and split_part(p_bukti_path, '/', 1) <> auth.uid()::text then
    raise exception 'Bukti tidak valid';
  end if;
  if p_bukti_path is not null and not exists (
    select 1 from storage.objects
    where bucket_id = 'bukti' and name = p_bukti_path
  ) then
    raise exception 'Bukti tidak ditemukan';
  end if;

  if exists (
    select 1 from pengajuan_absen a
    where a.profile_id = auth.uid()
      and a.status in ('menunggu', 'disetujui')
      and a.tanggal_mulai <= p_selesai
      and a.tanggal_selesai >= p_mulai
  ) then
    raise exception 'Tanggal bertabrakan dengan pengajuan lain';
  end if;

  select nilai into wajib from aturan where kunci = 'bukti_wajib_untuk';
  if coalesce(wajib, 'sakit,izin') like '%' || p_jenis::text || '%'
     and nullif(trim(p_bukti_path), '') is null then
    raise exception 'Bukti wajib untuk jenis absen ini';
  end if;

  insert into pengajuan_absen(profile_id, jenis, tanggal_mulai, tanggal_selesai, alasan, bukti_path)
  values (auth.uid(), p_jenis, p_mulai, p_selesai, nullif(trim(p_alasan), ''), nullif(trim(p_bukti_path), ''))
  returning id into hasil;

  select nama into pemohon_nama from profiles where id = auth.uid();
  rentang_teks := case
    when p_mulai = p_selesai then to_char(p_mulai, 'DD/MM/YYYY')
    else to_char(p_mulai, 'DD/MM/YYYY') || ' – ' || to_char(p_selesai, 'DD/MM/YYYY')
  end;
  alasan_teks := case
    when nullif(trim(coalesce(p_alasan, '')), '') is not null
      then ' Alasan: ' || trim(p_alasan) || '.'
    else ''
  end;

  insert into notifikasi(penerima_id, jenis, judul, isi)
  select p.id, 'absen', 'Pengajuan absen baru',
    format('%s mengajukan %s tanggal %s.%s', coalesce(pemohon_nama, 'Karyawan'), upper(p_jenis::text), rentang_teks, alasan_teks)
  from profiles p
  where p.aktif
    and (
      p.peran = 'admin'
      or (
        p.peran = 'supervisor'
        and exists (
          select 1
          from anggota_grup ag
          join wewenang_supervisor ws on ws.grup_id = ag.grup_id
          where ag.profile_id = auth.uid()
            and ws.supervisor_id = p.id
            and (ag.berlaku_sampai is null or ag.berlaku_sampai >= hari_ini())
        )
      )
    );

  return hasil;
end $$;

create or replace function proses_absen(
  p_id bigint, p_setuju boolean, p_pengganti_id uuid default null, p_catatan text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  r pengajuan_absen;
  d date;
  asal status_hari;
  pengganti_status status_hari;
  pemroses_nama text;
  pengganti_nama text;
  rentang_teks text;
  catatan_teks text;
  pengganti_teks text;
begin
  select * into r from pengajuan_absen where id = p_id for update;
  if not found or r.status <> 'menunggu' then
    raise exception 'Pengajuan tidak ditemukan atau sudah diproses';
  end if;
  if length(coalesce(p_catatan, '')) > 500 then
    raise exception 'Catatan terlalu panjang';
  end if;
  if not adalah_admin() and not berwenang_atas(r.profile_id) then
    raise exception 'Tidak berwenang atas grup pemohon';
  end if;

  if p_setuju and p_pengganti_id is not null then
    if p_pengganti_id = r.profile_id then
      raise exception 'Pengganti tidak valid';
    end if;
    if not exists (
      select 1 from profiles p
      where p.id = p_pengganti_id and p.aktif and p.peran = 'karyawan' and p.ikut_rotasi
    ) then
      raise exception 'Pengganti tidak valid';
    end if;
  end if;

  if p_setuju then
    d := r.tanggal_mulai;
    while d <= r.tanggal_selesai loop
      select status into asal from jadwal_rentang(d, d) where profile_id = r.profile_id;
      if p_pengganti_id is not null and asal in ('pagi', 'malam') then
        select status into pengganti_status from jadwal_rentang(d, d) where profile_id = p_pengganti_id;
        if pengganti_status <> 'off' then
          raise exception 'Pengganti harus sedang off';
        end if;
        if exists (
          select 1 from pengajuan_absen a
          where a.profile_id = p_pengganti_id and a.status = 'disetujui'
            and a.tanggal_mulai <= d and a.tanggal_selesai >= d
        ) then
          raise exception 'Pengganti sedang absen';
        end if;
        if exists (
          select 1 from jadwal_rentang(d - 1, d - 1) j
          where j.profile_id = p_pengganti_id and j.status = 'malam'
        ) and asal = 'pagi' then
          raise exception 'Pengganti mendapat MALAM sebelum PAGI';
        end if;
        insert into shift_override(tanggal, profile_id, status, sumber, referensi_id, dibuat_oleh)
        values (d, p_pengganti_id, asal, 'pengganti', r.id, auth.uid())
        on conflict (tanggal, profile_id) do update set status = excluded.status, sumber = excluded.sumber,
          referensi_id = excluded.referensi_id, dibuat_oleh = excluded.dibuat_oleh, dibuat_pada = now();
      end if;
      insert into shift_override(tanggal, profile_id, status, sumber, referensi_id, catatan, dibuat_oleh)
      values (d, r.profile_id, r.jenis::text::status_hari, 'cuti', r.id, p_catatan, auth.uid())
      on conflict (tanggal, profile_id) do update set status = excluded.status, sumber = 'cuti',
        referensi_id = excluded.referensi_id, catatan = excluded.catatan, dibuat_oleh = excluded.dibuat_oleh,
        dibuat_pada = now();
      d := d + 1;
    end loop;
  end if;

  update pengajuan_absen
  set status = case when p_setuju then 'disetujui'::status_pengajuan else 'ditolak'::status_pengajuan end,
      diproses_oleh = auth.uid(),
      diproses_pada = now(),
      catatan_proses = p_catatan,
      pengganti_id = p_pengganti_id
  where id = r.id;

  select nama into pemroses_nama from profiles where id = auth.uid();
  if p_setuju and p_pengganti_id is not null then
    select nama into pengganti_nama from profiles where id = p_pengganti_id;
  end if;

  rentang_teks := case
    when r.tanggal_mulai = r.tanggal_selesai then to_char(r.tanggal_mulai, 'DD/MM/YYYY')
    else to_char(r.tanggal_mulai, 'DD/MM/YYYY') || ' – ' || to_char(r.tanggal_selesai, 'DD/MM/YYYY')
  end;
  pengganti_teks := case
    when pengganti_nama is not null then ' Pengganti: ' || pengganti_nama || '.'
    else ''
  end;
  catatan_teks := case
    when nullif(trim(coalesce(p_catatan, '')), '') is not null
      then ' Catatan: ' || trim(p_catatan) || '.'
    else ''
  end;

  insert into notifikasi(penerima_id, jenis, judul, isi)
  values (
    r.profile_id,
    'absen',
    case when p_setuju then 'Absen disetujui' else 'Absen ditolak' end,
    format(
      'Pengajuan %s tanggal %s %s oleh %s.%s%s',
      upper(r.jenis::text),
      rentang_teks,
      case when p_setuju then 'disetujui' else 'ditolak' end,
      coalesce(pemroses_nama, 'Pengelola'),
      pengganti_teks,
      catatan_teks
    )
  );
end $$;

create or replace function ajukan_tukar(
  p_rekan_id uuid,
  p_tanggal_1 date,
  p_tanggal_2 date default null,
  p_alasan text default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  hasil bigint;
  pemohon_nama text;
  tgl_teks text;
  alasan_teks text;
begin
  if auth.uid() is null or auth.uid() = p_rekan_id then
    raise exception 'Rekan tidak valid';
  end if;
  if (select peran from profiles where id = auth.uid()) <> 'karyawan'
     or (select peran from profiles where id = p_rekan_id) <> 'karyawan' then
    raise exception 'Tukar hanya antar karyawan';
  end if;
  if p_tanggal_1 < hari_ini() or (p_tanggal_2 is not null and p_tanggal_2 < hari_ini()) then
    raise exception 'Tanggal sudah lewat';
  end if;

  insert into tukar_shift (pemohon_id, rekan_id, tanggal_1, tanggal_2, alasan)
  values (auth.uid(), p_rekan_id, p_tanggal_1, p_tanggal_2, p_alasan)
  returning id into hasil;

  select nama into pemohon_nama from profiles where id = auth.uid();
  tgl_teks := to_char(p_tanggal_1, 'DD/MM/YYYY') || case
    when p_tanggal_2 is not null then ' dan ' || to_char(p_tanggal_2, 'DD/MM/YYYY')
    else ''
  end;
  alasan_teks := case
    when nullif(trim(coalesce(p_alasan, '')), '') is not null
      then ' Alasan: ' || trim(p_alasan) || '.'
    else ''
  end;

  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (
    p_rekan_id,
    'tukar',
    'Permintaan tukar shift',
    format('%s mengajak tukar shift tanggal %s.%s', coalesce(pemohon_nama, 'Rekan'), tgl_teks, alasan_teks)
  );
  return hasil;
end $$;

create or replace function jawab_tukar(p_id bigint, p_setuju boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  r tukar_shift;
  pemohon_nama text;
  rekan_nama text;
  tgl_teks text;
begin
  select * into r from tukar_shift where id = p_id for update;
  if not found or r.rekan_id <> auth.uid() or r.status <> 'menunggu' then
    raise exception 'Pengajuan tidak ditemukan';
  end if;

  update tukar_shift
  set disetujui_rekan = p_setuju,
      status = case when p_setuju then 'menunggu'::status_pengajuan else 'ditolak'::status_pengajuan end
  where id = p_id;

  select nama into pemohon_nama from profiles where id = r.pemohon_id;
  select nama into rekan_nama from profiles where id = r.rekan_id;
  tgl_teks := to_char(r.tanggal_1, 'DD/MM/YYYY') || case
    when r.tanggal_2 is not null then ' dan ' || to_char(r.tanggal_2, 'DD/MM/YYYY')
    else ''
  end;

  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (
    r.pemohon_id,
    'tukar',
    case when p_setuju then 'Tukar disetujui rekan' else 'Tukar ditolak rekan' end,
    format(
      '%s %s permintaan tukar shift tanggal %s.',
      coalesce(rekan_nama, 'Rekan'),
      case when p_setuju then 'menyetujui' else 'menolak' end,
      tgl_teks
    )
  );

  if p_setuju then
    insert into notifikasi (penerima_id, jenis, judul, isi)
    select p.id, 'tukar', 'Persetujuan tukar shift',
      format('%s ↔ %s menunggu persetujuan untuk tanggal %s.', coalesce(pemohon_nama, 'Pemohon'), coalesce(rekan_nama, 'Rekan'), tgl_teks)
    from profiles p
    where p.aktif
      and (
        p.peran = 'admin'
        or (
          p.peran = 'supervisor'
          and exists (
            select 1
            from anggota_grup ag
            join wewenang_supervisor ws on ws.grup_id = ag.grup_id
            where ag.profile_id = r.pemohon_id
              and ws.supervisor_id = p.id
              and (ag.berlaku_sampai is null or ag.berlaku_sampai >= hari_ini())
          )
        )
      );
  end if;
end $$;

create or replace function proses_tukar(p_id bigint, p_setuju boolean, p_catatan text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r tukar_shift;
  t date;
  sa status_hari;
  sb status_hari;
  pemohon_nama text;
  rekan_nama text;
  pemroses_nama text;
  tgl_teks text;
  catatan_teks text;
  judul_teks text;
  isi_teks text;
begin
  if not adalah_pengelola() then raise exception 'Tidak berwenang'; end if;
  select * into r from tukar_shift where id = p_id for update;
  if not found or r.status <> 'menunggu' then
    raise exception 'Pengajuan tidak ditemukan atau sudah diproses';
  end if;
  if p_setuju and not r.disetujui_rekan then
    raise exception 'Rekan belum menyetujui';
  end if;
  if p_setuju and not adalah_admin() and not berwenang_atas(r.pemohon_id) then
    raise exception 'Tidak berwenang atas grup pemohon';
  end if;

  if p_setuju then
    foreach t in array (array[r.tanggal_1] || case when r.tanggal_2 is null then '{}'::date[] else array[r.tanggal_2] end) loop
      if t < hari_ini() then raise exception 'Tanggal sudah lewat'; end if;
      select status into sa from jadwal_rentang(t, t) where profile_id = r.pemohon_id;
      select status into sb from jadwal_rentang(t, t) where profile_id = r.rekan_id;
      if sa is null or sb is null or sa = sb or sa in ('cuti', 'izin', 'sakit') or sb in ('cuti', 'izin', 'sakit') then
        raise exception 'Tukar tidak valid';
      end if;
      insert into shift_override (tanggal, profile_id, status, sumber, referensi_id, dibuat_oleh)
      values (t, r.pemohon_id, sb, 'tukar', r.id, auth.uid()), (t, r.rekan_id, sa, 'tukar', r.id, auth.uid())
      on conflict (tanggal, profile_id) do update set status = excluded.status, sumber = excluded.sumber,
        referensi_id = excluded.referensi_id, dibuat_oleh = excluded.dibuat_oleh, dibuat_pada = now();
    end loop;
  end if;

  update tukar_shift
  set status = case when p_setuju then 'disetujui'::status_pengajuan else 'ditolak'::status_pengajuan end,
      diproses_oleh = auth.uid(),
      diproses_pada = now(),
      catatan_proses = p_catatan
  where id = r.id;

  select nama into pemohon_nama from profiles where id = r.pemohon_id;
  select nama into rekan_nama from profiles where id = r.rekan_id;
  select nama into pemroses_nama from profiles where id = auth.uid();
  tgl_teks := to_char(r.tanggal_1, 'DD/MM/YYYY') || case
    when r.tanggal_2 is not null then ' dan ' || to_char(r.tanggal_2, 'DD/MM/YYYY')
    else ''
  end;
  catatan_teks := case
    when nullif(trim(coalesce(p_catatan, '')), '') is not null
      then ' Catatan: ' || trim(p_catatan) || '.'
    else ''
  end;

  judul_teks := case when p_setuju then 'Tukar shift disetujui' else 'Tukar shift ditolak' end;
  isi_teks := format(
    'Tukar shift %s ↔ %s tanggal %s %s oleh %s.%s',
    coalesce(pemohon_nama, 'Pemohon'),
    coalesce(rekan_nama, 'Rekan'),
    tgl_teks,
    case when p_setuju then 'disetujui' else 'ditolak' end,
    coalesce(pemroses_nama, 'Pengelola'),
    catatan_teks
  );

  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (r.pemohon_id, 'tukar', judul_teks, isi_teks),
         (r.rekan_id, 'tukar', judul_teks, isi_teks);
end $$;

revoke execute on function ajukan_absen(jenis_absen, date, date, text, text) from public, anon;
grant execute on function ajukan_absen(jenis_absen, date, date, text, text) to authenticated;
revoke execute on function proses_absen(bigint, boolean, uuid, text) from public, anon;
grant execute on function proses_absen(bigint, boolean, uuid, text) to authenticated;
revoke execute on function ajukan_tukar(uuid, date, date, text) from public, anon;
grant execute on function ajukan_tukar(uuid, date, date, text) to authenticated;
revoke execute on function jawab_tukar(bigint, boolean) from public, anon;
grant execute on function jawab_tukar(bigint, boolean) to authenticated;
revoke execute on function proses_tukar(bigint, boolean, text) from public, anon;
grant execute on function proses_tukar(bigint, boolean, text) to authenticated;
