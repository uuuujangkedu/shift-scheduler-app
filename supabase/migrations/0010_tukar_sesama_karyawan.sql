-- Migrasi 0010: tukar shift hanya antar karyawan.
create or replace function ajukan_tukar(
  p_rekan_id uuid, p_tanggal_1 date, p_tanggal_2 date default null, p_alasan text default null
) returns bigint language plpgsql security definer set search_path = public as $$
declare hasil bigint; peran_rekan peran;
begin
  select peran into peran_rekan from profiles where id = p_rekan_id and aktif;
  if auth.uid() is null or auth.uid() = p_rekan_id or peran_rekan <> 'karyawan' then raise exception 'Rekan harus karyawan aktif'; end if;
  if (select peran from profiles where id = auth.uid()) <> 'karyawan' then raise exception 'Hanya karyawan yang mengajukan tukar'; end if;
  if p_tanggal_1 < hari_ini() or (p_tanggal_2 is not null and p_tanggal_2 < hari_ini()) then raise exception 'Tanggal sudah lewat'; end if;
  insert into tukar_shift (pemohon_id, rekan_id, tanggal_1, tanggal_2, alasan)
  values (auth.uid(), p_rekan_id, p_tanggal_1, p_tanggal_2, p_alasan)
  returning id into hasil;
  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (p_rekan_id, 'tukar', 'Permintaan tukar shift', 'Ada permintaan tukar shift baru.');
  return hasil;
end $$;
revoke execute on function ajukan_tukar(uuid,date,date,text) from public, anon;
grant execute on function ajukan_tukar(uuid,date,date,text) to authenticated;
