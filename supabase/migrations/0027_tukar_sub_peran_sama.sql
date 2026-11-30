-- Migrasi 0027: tukar shift hanya antar karyawan dengan sub peran yang sama.
--
-- Sebelumnya `ajukan_tukar` hanya mensyaratkan kedua pihak berperan 'karyawan'.
-- Sekarang sub peran juga harus sama persis; sub peran kosong (null) hanya boleh
-- bertukar dengan yang kosong. Pemeriksaan di sini adalah pengaman sebenarnya;
-- daftar rekan di UI hanya menyaring tampilan.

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
  if (select sub_peran from profiles where id = auth.uid())
     is distinct from
     (select sub_peran from profiles where id = p_rekan_id) then
    raise exception 'Rekan harus memiliki sub peran yang sama';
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

revoke execute on function ajukan_tukar(uuid, date, date, text) from public, anon;
grant execute on function ajukan_tukar(uuid, date, date, text) to authenticated;
