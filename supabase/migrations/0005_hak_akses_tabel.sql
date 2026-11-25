-- Migrasi 5: hak akses tabel.
-- Proyek Supabase baru tidak lagi memberi hak bawaan ke authenticated/service_role;
-- ACL bawaan hanya TRUNCATE/REFERENCES/TRIGGER/MAINTAIN. RLS saja tidak cukup:
-- tanpa GRANT, semua baca dan tulis dari browser ditolak "permission denied for table".
-- Ketemu 25 Nov 2026 saat login pertama di produksi.

grant usage on schema public to authenticated, service_role;

-- Baca: semua pengguna aktif (RLS yang menentukan barisnya).
grant select on all tables in schema public to authenticated;

-- Tulis: hanya tabel yang kebijakannya mengizinkan pengelola/admin.
-- tukar_shift, pengajuan_absen, riwayat_perubahan: tulis lewat fungsi rpc, bukan langsung.
grant insert, update, delete on
  profiles, pola_rotasi, grup_rotasi, grup_periode, anggota_grup, shift_override, aturan
  to authenticated;

-- Identitas (generated always as identity) perlu hak pada sequence-nya.
grant usage, select on all sequences in schema public to authenticated;

-- service_role: hanya dipakai Edge Function, bukan browser.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Tabel dan sequence yang dibuat setelah ini mengikuti pola yang sama.
alter default privileges in schema public grant select on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
