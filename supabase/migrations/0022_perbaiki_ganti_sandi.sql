-- Migrasi 0022: perbaiki selesai_ganti_sandi agar idempotent dan tidak bisa
-- di-bypass — hanya berpengaruh jika flag wajib_ganti_sandi memang aktif.
create or replace function selesai_ganti_sandi() returns void
language sql security definer set search_path = public as $$
  update profiles
  set wajib_ganti_sandi = false
  where id = auth.uid()
    and wajib_ganti_sandi = true
$$;
