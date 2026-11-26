-- Migrasi 0016: perbaiki cast enum pada proses_absen dan aktifkan Realtime untuk tabel jadwal/tukar/absen.

create or replace function proses_absen(
  p_id bigint, p_setuju boolean, p_pengganti_id uuid default null, p_catatan text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare r pengajuan_absen; d date; asal status_hari; pengganti_status status_hari;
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

  insert into notifikasi(penerima_id, jenis, judul, isi)
  values (
    r.profile_id,
    'absen',
    case when p_setuju then 'Absen disetujui' else 'Absen ditolak' end,
    'Pengajuan absen Anda telah diproses.'
  );
end $$;

revoke execute on function proses_absen(bigint, boolean, uuid, text) from public, anon;
grant execute on function proses_absen(bigint, boolean, uuid, text) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['shift_override', 'anggota_grup', 'periode_rotasi', 'tukar_shift', 'pengajuan_absen']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
