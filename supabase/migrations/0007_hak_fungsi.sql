-- Migrasi 0007: pulihkan hak fungsi jadwal untuk pengguna authenticated.
-- Diperlukan karena proyek produksi menolak cakupan saat uji rilis.
revoke execute on function cakupan_harian(date, date) from public, anon;
grant execute on function cakupan_harian(date, date) to authenticated;

revoke execute on function jadwal_rentang(date, date) from public, anon;
grant execute on function jadwal_rentang(date, date) to authenticated;

revoke execute on function rekap_bulanan(int, int) from public, anon;
grant execute on function rekap_bulanan(int, int) to authenticated;

revoke execute on function selesai_ganti_sandi() from public, anon;
grant execute on function selesai_ganti_sandi() to authenticated;
