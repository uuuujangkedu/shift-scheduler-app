-- Migrasi 0028: tolak hapus sub peran yang masih dipakai profil.
--
-- Sebelumnya `hapus_sub_peran` hanya menghapus baris dari daftar pilihan, tanpa
-- memeriksa pemakaian. Akibatnya profil yang masih memakai nilai itu menjadi
-- yatim: tampil normal, tetapi edit profilnya gagal dengan 'Sub peran tidak valid'
-- karena Edge Function hanya menerima nilai yang ada di `sub_peran_pilihan`.
--
-- Perbandingan pakai lower(trim(...)) karena data lama bisa berbeda huruf besar/kecil.

create or replace function hapus_sub_peran(p_nama text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not adalah_admin() then
    raise exception 'Tidak berwenang';
  end if;
  if exists (
    select 1 from profiles
    where lower(trim(sub_peran)) = lower(trim(p_nama))
  ) then
    raise exception 'Sub peran masih dipakai profil';
  end if;
  delete from sub_peran_pilihan where nama = p_nama;
end $$;

revoke execute on function hapus_sub_peran(text) from public, anon;
grant  execute on function hapus_sub_peran(text) to authenticated;