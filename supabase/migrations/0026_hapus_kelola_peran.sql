-- Migrasi 0026: hapus fitur kelola peran yang tidak terpakai.
--
-- `peran_pilihan` hanya menyimpan label; tidak memberi wewenang apa pun.
-- `profiles.peran` tetap bertipe enum `peran` dengan tiga nilai sistem
-- ('admin', 'supervisor', 'karyawan'), sehingga peran tambahan tidak pernah
-- bisa ditempelkan ke akun. Tabel dan RPC-nya dihapus agar tidak menyesatkan.
-- Kelola sub peran tetap ada dan tidak tersentuh.

drop function if exists tambah_peran(text);
drop function if exists hapus_peran(text);
drop table if exists peran_pilihan;
