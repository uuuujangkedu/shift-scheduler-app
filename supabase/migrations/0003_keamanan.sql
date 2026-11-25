-- Migrasi 3: keamanan (RLS dan hak akses). Sumber: panduan bagian 5.2.

-- 1. Semua tabel: RLS aktif. Baca: semua pengguna aktif.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'pola_rotasi', 'grup_rotasi', 'grup_periode',
                           'anggota_grup', 'shift_override', 'aturan']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy baca on %I for select to authenticated
                    using (peran_saya() is not null)', t);
  end loop;

  -- Tulis: pengelola (admin + supervisor)
  foreach t in array array['pola_rotasi', 'grup_rotasi', 'grup_periode',
                           'anggota_grup', 'shift_override', 'aturan']
  loop
    execute format('create policy tulis on %I for all to authenticated
                    using (adalah_pengelola()) with check (adalah_pengelola())', t);
  end loop;
end $$;

-- Pengguna: hanya admin yang boleh menulis langsung
create policy tulis on profiles for all to authenticated
  using (adalah_admin()) with check (adalah_admin());

-- 2. Tukar shift, absen, riwayat: hanya baca; menulis lewat fungsi rpc
alter table tukar_shift enable row level security;
create policy baca on tukar_shift for select to authenticated
  using (pemohon_id = auth.uid() or rekan_id = auth.uid() or adalah_pengelola());

alter table pengajuan_absen enable row level security;
create policy baca on pengajuan_absen for select to authenticated
  using (profile_id = auth.uid() or adalah_pengelola());

alter table riwayat_perubahan enable row level security;
create policy baca on riwayat_perubahan for select to authenticated
  using (adalah_pengelola());

-- 3. Notifikasi: milik sendiri; hanya kolom dibaca_pada yang boleh diubah
alter table notifikasi enable row level security;
create policy baca on notifikasi for select to authenticated
  using (penerima_id = auth.uid());
create policy tandai_dibaca on notifikasi for update to authenticated
  using (penerima_id = auth.uid()) with check (penerima_id = auth.uid());
revoke update on notifikasi from authenticated;
grant update (dibaca_pada) on notifikasi to authenticated;
alter publication supabase_realtime add table notifikasi;

-- 4. Anon tidak boleh apa-apa
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- 5. Fungsi yang dipanggil browser: hak akses tegas (aturan 4 AGENTS.md)
revoke execute on function jadwal_rentang(date, date) from public, anon;
grant execute on function jadwal_rentang(date, date) to authenticated;

revoke execute on function cakupan_harian(date, date) from public, anon;
grant execute on function cakupan_harian(date, date) to authenticated;

revoke execute on function rekap_bulanan(int, int) from public, anon;
grant execute on function rekap_bulanan(int, int) to authenticated;

revoke execute on function selesai_ganti_sandi() from public, anon;
grant execute on function selesai_ganti_sandi() to authenticated;

-- 6. Bukti sakit/izin: bucket privat; pemilik dan pengelola yang boleh membaca
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bukti', 'bukti', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf']);

create policy bukti_baca on storage.objects for select to authenticated
  using (bucket_id = 'bukti'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.adalah_pengelola()));
create policy bukti_unggah on storage.objects for insert to authenticated
  with check (bucket_id = 'bukti' and (storage.foldername(name))[1] = auth.uid()::text);
