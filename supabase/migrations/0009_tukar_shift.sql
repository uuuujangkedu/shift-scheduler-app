-- Migrasi 0009: alur pengajuan tukar shift.
create or replace function ajukan_tukar(
  p_rekan_id uuid,
  p_tanggal_1 date,
  p_tanggal_2 date default null,
  p_alasan text default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare hasil bigint;
begin
  if auth.uid() is null or auth.uid() = p_rekan_id then raise exception 'Rekan tidak valid'; end if;
  if p_tanggal_1 < hari_ini() or (p_tanggal_2 is not null and p_tanggal_2 < hari_ini()) then raise exception 'Tanggal sudah lewat'; end if;
  insert into tukar_shift (pemohon_id, rekan_id, tanggal_1, tanggal_2, alasan)
  values (auth.uid(), p_rekan_id, p_tanggal_1, p_tanggal_2, p_alasan)
  returning id into hasil;
  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (p_rekan_id, 'tukar', 'Permintaan tukar shift', 'Ada permintaan tukar shift baru.');
  return hasil;
end $$;

create or replace function jawab_tukar(p_id bigint, p_setuju boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r tukar_shift;
begin
  select * into r from tukar_shift where id = p_id for update;
  if not found or r.rekan_id <> auth.uid() or r.status <> 'menunggu' then raise exception 'Pengajuan tidak ditemukan'; end if;
  update tukar_shift set disetujui_rekan = p_setuju, status = case when p_setuju then 'menunggu'::status_pengajuan else 'ditolak'::status_pengajuan end where id = p_id;
  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (r.pemohon_id, 'tukar', case when p_setuju then 'Tukar disetujui rekan' else 'Tukar ditolak rekan' end, 'Permintaan tukar shift diperbarui.');
end $$;

create or replace function proses_tukar(p_id bigint, p_setuju boolean, p_catatan text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r tukar_shift; t date; sa status_hari; sb status_hari;
begin
  if not adalah_pengelola() then raise exception 'Tidak berwenang'; end if;
  select * into r from tukar_shift where id = p_id for update;
  if not found or r.status <> 'menunggu' then raise exception 'Pengajuan tidak ditemukan atau sudah diproses'; end if;
  if p_setuju and not r.disetujui_rekan then raise exception 'Rekan belum menyetujui'; end if;
  if p_setuju and not berwenang_atas(r.pemohon_id) then raise exception 'Tidak berwenang atas grup pemohon'; end if;
  if p_setuju then
    foreach t in array (array[r.tanggal_1] || case when r.tanggal_2 is null then '{}'::date[] else array[r.tanggal_2] end) loop
      if t < hari_ini() then raise exception 'Tanggal sudah lewat'; end if;
      select status into sa from jadwal_rentang(t,t) where profile_id=r.pemohon_id;
      select status into sb from jadwal_rentang(t,t) where profile_id=r.rekan_id;
      if sa is null or sb is null or sa=sb or sa in ('cuti','izin','sakit') or sb in ('cuti','izin','sakit') then raise exception 'Tukar tidak valid'; end if;
      insert into shift_override (tanggal,profile_id,status,sumber,referensi_id,dibuat_oleh) values (t,r.pemohon_id,sb,'tukar',r.id,auth.uid()),(t,r.rekan_id,sa,'tukar',r.id,auth.uid()) on conflict (tanggal,profile_id) do update set status=excluded.status,sumber=excluded.sumber,referensi_id=excluded.referensi_id,dibuat_oleh=excluded.dibuat_oleh,dibuat_pada=now();
    end loop;
  end if;
  update tukar_shift set status=case when p_setuju then 'disetujui'::status_pengajuan else 'ditolak'::status_pengajuan end,diproses_oleh=auth.uid(),diproses_pada=now(),catatan_proses=p_catatan where id=r.id;
end $$;

revoke execute on function ajukan_tukar(uuid,date,date,text) from public, anon; grant execute on function ajukan_tukar(uuid,date,date,text) to authenticated;
revoke execute on function jawab_tukar(bigint,boolean) from public, anon; grant execute on function jawab_tukar(bigint,boolean) to authenticated;
revoke execute on function proses_tukar(bigint,boolean,text) from public, anon; grant execute on function proses_tukar(bigint,boolean,text) to authenticated;
grant insert, update on tukar_shift to authenticated;
