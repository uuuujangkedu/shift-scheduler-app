# DEPLOYMENT

Frontend statis di shared hosting; backend di Supabase.

## 1. Penyiapan Supabase

1. Proyek baru, region **Southeast Asia (Singapore)**.
2. Authentication → Settings: matikan *Allow new users to sign up*; matikan *Confirm email*; sandi minimal 8; *Site URL* = alamat aplikasi.
3. Terapkan migrasi: `npx supabase db push`.
4. Buat admin pertama (manual, sekali):
   - Dashboard → Authentication → Users → *Add user*, email `admin@jadwal.domainmu.com`, centang *Auto confirm*.
   - SQL Editor:

```sql
insert into profiles (id, username, nama, peran, ikut_rotasi)
select id, 'admin', 'Admin', 'admin', false
from auth.users where email = 'admin@jadwal.domainmu.com';
```

5. Edge Function:

```powershell
npx supabase secrets set EMAIL_DOMAIN=jadwal.domainmu.com
npx supabase secrets set ALLOWED_ORIGINS=https://enakturu.vercel.app,https://berliansaeindonesia.vercel.app
npx supabase functions deploy admin-buat-user --remote
npx supabase functions deploy admin-ubah-user --remote
npx supabase functions deploy admin-hapus-user --remote
npx supabase functions deploy admin-aktifkan --remote
npx supabase functions deploy admin-nonaktifkan --remote
npx supabase functions deploy admin-reset-sandi --remote
npx supabase functions deploy ubah-profil --remote
```

6. Bila kebijakan `storage.objects` ditolak karena kepemilikan tabel, buat dua kebijakan (`bukti_baca`, `bukti_unggah`) lewat dashboard Storage → Policies dengan isi yang sama seperti migrasi 3.
7. Buat pengguna lewat halaman Kelola, lalu jalankan `seed-tim.sql` dan `uji-akurasi.sql`.

## 2. Build dan unggah

```powershell
npm run build            # hasil: folder build/
```

1. Unggah **isi** folder `build/` ke folder web domain (mis. `public_html` atau subfolder subdomain) lewat cPanel File Manager atau FTP.
2. Pastikan `.htaccess` ikut terunggah. Simpan sumbernya di `static/.htaccess` agar otomatis masuk ke `build/`.

```apache
RewriteEngine On

# Paksa HTTPS
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# SPA: semua rute yang bukan berkas diarahkan ke index.html
RewriteRule ^index\.html$ - [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]

# Halaman utama jangan di-cache agar versi baru langsung terpakai
<IfModule mod_headers.c>
  <FilesMatch "\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
```

3. Supabase → Authentication → URL Configuration: *Site URL* sama dengan alamat aplikasi.
4. Uji di dua HP dan satu komputer, termasuk muat ulang pada alamat dalam (mis. `/rekap`).

## 3. Memperbarui versi

1. Perubahan skema: buat migrasi baru, uji di proyek percobaan, lalu `npx supabase db push`.
2. `npm run build`, unggah isi `build/` menimpa yang lama.
3. Karena `index.html` tidak di-cache, pengguna mendapat versi baru pada muat berikutnya.

## 4. Daftar periksa sebelum dipakai tim

- [x] Pendaftaran publik dimatikan; konfirmasi email dimatikan; sandi minimal 8 karakter
- [x] RLS aktif di semua tabel (pemeriksaan di `DATABASE.md` bagian 7 → 0 baris)
- [x] Kunci `service_role` tidak ada di repo, `.env`, maupun hasil build (cari teks `service_role` di `build/`)
- [x] `.env` masuk `.gitignore`; repo GitHub privat
- [x] Uji akurasi menghasilkan 0 baris
- [x] Panggilan rpc tanpa login ditolak; karyawan biasa tidak bisa menulis ke tabel mana pun
- [x] Bucket `bukti` privat; hanya pemilik dan pengelola yang dapat membuka berkas. Konfigurasi diverifikasi 26 Nov 2026: Public bucket nonaktif, batas 5 MB, MIME JPEG/PNG/PDF.
- [x] HTTPS aktif; aturan `.htaccess` berfungsi pada muat ulang halaman dalam
- [x] Jadwal dilihat di dua HP dan satu komputer; kontras terbaca di bawah sinar matahari
- [ ] Cadangan data pertama diambil dan disimpan di tempat privat — ditunda sampai production siap
- [x] Persetujuan atasan/HRD: tidak berlaku — aplikasi digunakan internal oleh Rizki Fadhillah; persetujuan HRD formal belum diperlukan.
- [x] Catatan operasional (di bawah) terisi
- [x] Uji browser production fitur Kelola Pengguna dan Tukar dikonfirmasi lulus oleh pemilik.

## 5. Catatan operasional (isi sendiri)

| Hal | Isi |
|---|---|
| Pemilik proyek Supabase | Rizki Fadhillah |
| Akun hosting dan domain dipegang oleh | Rizki Fadhillah |
| Penerus bila pemilik tidak ada | Rizki Fadhillah |
| Lokasi cadangan | Disiapkan saat production |
| Kanal laporan masalah | Rizki Fadhillah |

## 6. Cadangan dan risiko

- Tier gratis Supabase: proyek dapat dijeda bila lama tidak aktif dan tidak ada jaminan cadangan harian. Cek kebijakan dan kuota terbaru di dashboard.
- Ambil cadangan berkala (tombol "Cadangkan data" di Fase 2; sebelum itu ekspor manual dari dashboard).
- Simpan semua perubahan skema sebagai migrasi di Git.
- Kunci publik terlihat di browser; **RLS satu-satunya pengaman data**. Tabel baru wajib RLS sebelum dipakai.
- Satu pemilik proyek adalah titik tunggal; lengkapi bagian 5.

## 7. Pemecahan masalah singkat

| Gejala | Kemungkinan penyebab |
|---|---|
| 404 saat muat ulang `/rekap` | `.htaccess` tidak terunggah atau `mod_rewrite` nonaktif |
| Login gagal untuk semua orang | Domain email sintetis tidak cocok antara `.env`, Edge Function, dan akun |
| Supabase menolak format email | Ganti domain sintetis |
| Jadwal bergeser satu hari | Ada hitung tanggal di luar `tanggal.ts` (konversi zona waktu) |
| Fungsi rpc mengembalikan "permission denied" | Lupa `grant execute ... to authenticated` |
| Browser memblokir panggilan ke Edge Function | Cek secret `ALLOWED_ORIGINS` di Supabase Dashboard agar sesuai domain frontend (tanpa `/` di akhir), lalu deploy ulang fungsi terkait |
| Versi lama masih tampil | `index.html` ter-cache; cek aturan `Cache-Control` |
