-- ============================================================
-- 0019: Sinkronisasi perubahan jadwal manual dengan pengajuan_absen
--       serta penyesuaian notifikasi
-- ============================================================

-- ----------------------------------------------------------------
-- 1. Perbarui notif_override agar memberi konteks jelas saat
--    jadwal absen/pengganti diubah atau dikembalikan ke rotasi
-- ----------------------------------------------------------------
create or replace function notif_override() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  aktor text;
  sumber_teks text;
  catatan_teks text;
  ket_tambahan text;
begin
  if tg_op = 'DELETE' then
    if old.sumber = 'cuti' then
      insert into notifikasi (penerima_id, jenis, judul, isi)
      values (
        old.profile_id,
        'jadwal',
        'Jadwal kembali ke rotasi',
        format(
          'Tanggal %s dikembalikan ke pola rotasi (sebelumnya %s). Pengajuan absen disesuaikan.',
          to_char(old.tanggal, 'DD/MM/YYYY'),
          upper(old.status::text)
        )
      );
    elsif old.sumber = 'pengganti' then
      insert into notifikasi (penerima_id, jenis, judul, isi)
      values (
        old.profile_id,
        'jadwal',
        'Tugas pengganti dibatalkan',
        format(
          'Tanggal %s kembali mengikuti pola rotasi karena tugas pengganti dibatalkan.',
          to_char(old.tanggal, 'DD/MM/YYYY')
        )
      );
    else
      insert into notifikasi (penerima_id, jenis, judul, isi)
      values (
        old.profile_id,
        'jadwal',
        'Jadwal kembali ke rotasi',
        format('Tanggal %s kembali mengikuti pola rotasi.', to_char(old.tanggal, 'DD/MM/YYYY'))
      );
    end if;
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

  ket_tambahan := '';
  if tg_op = 'UPDATE' and old.sumber = 'cuti' and (new.sumber <> 'cuti' or new.status <> old.status) then
    ket_tambahan := format(' Sebelumnya %s; pengajuan absen disesuaikan.', upper(old.status::text));
  elsif tg_op = 'UPDATE' and old.sumber = 'pengganti' and new.sumber <> 'pengganti' then
    ket_tambahan := ' Tugas pengganti sebelumnya dibatalkan.';
  end if;

  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (
    new.profile_id,
    'jadwal',
    'Jadwal berubah',
    format(
      'Tanggal %s menjadi %s (%s%s).%s%s',
      to_char(new.tanggal, 'DD/MM/YYYY'),
      upper(new.status::text),
      sumber_teks,
      case when aktor is not null then ' oleh ' || aktor else '' end,
      ket_tambahan,
      catatan_teks
    )
  );
  return new;
end $$;

-- ----------------------------------------------------------------
-- 2. Trigger sinkronisasi saat override cuti diubah manual/dihapus
-- ----------------------------------------------------------------
create or replace function sinkron_absen_dari_override() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.sumber = 'cuti' and old.referensi_id is not null and (
    tg_op = 'DELETE'
    or (tg_op = 'UPDATE' and (new.sumber <> 'cuti' or new.status <> old.status))
  ) then
    -- Hapus jadwal pengganti pada tanggal yang sama jika ada
    delete from shift_override
    where tanggal = old.tanggal
      and sumber = 'pengganti'
      and referensi_id = old.referensi_id;

    -- Jika seluruh hari pada pengajuan absen sudah tidak aktif di shift_override,
    -- ubah status pengajuan_absen menjadi dibatalkan
    if not exists (
      select 1 from shift_override
      where referensi_id = old.referensi_id
        and sumber = 'cuti'
    ) then
      update pengajuan_absen
      set status = 'dibatalkan'::status_pengajuan,
          catatan_proses = case
            when coalesce(trim(catatan_proses), '') = ''
              then 'Dibatalkan karena jadwal diubah manual.'
            when catatan_proses like '%Dibatalkan karena jadwal diubah manual.%'
              then catatan_proses
            else trim(catatan_proses) || ' · Dibatalkan karena jadwal diubah manual.'
          end
      where id = old.referensi_id
        and status = 'disetujui'::status_pengajuan;
    end if;
  end if;
  return null;
end $$;

drop trigger if exists sinkron_absen_dari_override on shift_override;
create trigger sinkron_absen_dari_override
  after update or delete on shift_override
  for each row execute function sinkron_absen_dari_override();

-- ----------------------------------------------------------------
-- 3. Perbarui ajukan_absen: untuk status 'disetujui', cek bentrok
--    berdasarkan hari absen yang masih aktif di shift_override
-- ----------------------------------------------------------------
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
      and a.tanggal_mulai <= p_selesai
      and a.tanggal_selesai >= p_mulai
      and (
        a.status = 'menunggu'
        or (
          a.status = 'disetujui'
          and exists (
            select 1 from shift_override o
            where o.profile_id = auth.uid()
              and o.referensi_id = a.id
              and o.sumber = 'cuti'
              and o.tanggal between p_mulai and p_selesai
          )
        )
      )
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

revoke execute on function ajukan_absen(jenis_absen, date, date, text, text) from public, anon;
grant  execute on function ajukan_absen(jenis_absen, date, date, text, text) to authenticated;

-- ----------------------------------------------------------------
-- 4. Sinkronisasi data lama yang sudah terlanjur tidak sinkron
-- ----------------------------------------------------------------
delete from shift_override p
where p.sumber = 'pengganti'
  and p.referensi_id is not null
  and p.tanggal >= hari_ini()
  and not exists (
    select 1 from shift_override c
    where c.sumber = 'cuti'
      and c.referensi_id = p.referensi_id
      and c.tanggal = p.tanggal
  );

update pengajuan_absen a
set status = 'dibatalkan'::status_pengajuan,
    catatan_proses = case
      when coalesce(trim(a.catatan_proses), '') = ''
        then 'Dibatalkan karena jadwal diubah manual.'
      when a.catatan_proses like '%Dibatalkan karena jadwal diubah manual.%'
        then a.catatan_proses
      else trim(a.catatan_proses) || ' · Dibatalkan karena jadwal diubah manual.'
    end
where a.status = 'disetujui'::status_pengajuan
  and a.tanggal_selesai >= hari_ini()
  and not exists (
    select 1 from shift_override o
    where o.referensi_id = a.id
      and o.sumber = 'cuti'
  );
