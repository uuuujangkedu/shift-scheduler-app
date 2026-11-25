# ARCHITECTURE

## Gambaran

```
Browser / HP
   │ HTTPS
   ▼
Shared hosting ── file statis (SvelteKit, mode SPA)
   │ supabase-js (kunci publik + token login)
   ▼
Supabase (region Singapore)
 ├─ Auth             login username → email sintetis; peran di tabel profiles
 ├─ Postgres + RLS   data dan aturan akses
 ├─ Fungsi + trigger jadwal, validasi, rekap, riwayat, notifikasi
 ├─ Storage          bucket privat "bukti"
 ├─ Realtime         notifikasi masuk tanpa refresh
 └─ Edge Function    admin-buat-user, admin-reset-sandi, admin-nonaktifkan
                     (satu-satunya yang memakai service_role)
```

Tidak ada server aplikasi sendiri. Shared hosting hanya menyajikan berkas statis dan aturan `.htaccess`.

## Prinsip

1. **Jadwal dihitung, bukan disimpan.** `jadwal_rentang(dari, sampai)` menggabungkan rotasi (`grup_periode` + `anggota_grup` + `pola_rotasi`) dengan `shift_override`. Hanya penyimpangan yang disimpan.
2. **Keamanan di database.** Browser memegang kunci publik; RLS dan fungsi `security definer` yang menentukan siapa boleh apa.
3. **Penulisan sensitif lewat fungsi.** Tukar shift, absen, dan tindakan admin ditulis lewat fungsi rpc atau Edge Function, bukan `insert` langsung dari browser.
4. **Satu tempat untuk tanggal.** `src/lib/tanggal.ts`, teks `YYYY-MM-DD`, tanpa konversi zona pada objek `Date`.
5. **Sederhana dulu.** Tanpa state manager tambahan, tanpa kerangka CSS, tanpa PWA di MVP.

## Struktur repo

```
jadwal-shift/
  supabase/
    migrations/         0001 skema, 0002 fungsi, 0003 keamanan, 0004 seed aturan,
                        0005 wewenang supervisor (Fase 2)
    functions/
      admin-buat-user/index.ts
      admin-reset-sandi/index.ts
      admin-nonaktifkan/index.ts
    seed-tim.sql        grup & anggota (dijalankan manual)
    uji-akurasi.sql     pencocokan dengan Sheets
  src/
    app.html            lang="id"
    app.css             token warna, tipografi, gaya dasar
    lib/
      supabase.ts
      tanggal.ts        semua hitung tanggal (Asia/Jakarta)
      jadwal.ts         ambil dan susun data jadwal
      jadwal-hari.ts    kelompok/saring/banner per hari
      kelola.ts         akun pengguna (Edge Function)
      kelola-grup.ts    grup, periode, anggota, pola, aturan
      notifikasi.ts     daftar, tanda dibaca, langganan Realtime
      pola.ts           baca/tulis teks pola rotasi
      komponen/         Chip, TabelJadwal, KalenderJadwal, HarianJadwal,
                        DialogUbah, Pemberitahuan, PilihanTampilan
      ekspor/           excel.ts, pdf.ts
    routes/
      +layout.ts        ssr = false
      masuk/+page.svelte
      (app)/+layout.svelte     penjaga login, bilah atas, navigasi
      (app)/+page.svelte       Jadwal
      (app)/kelola/+layout.svelte   sub-navigasi Kelola
      (app)/kelola/pengguna/   (app)/kelola/grup/
      (app)/tukar/  absen/  rekap/  riwayat/
  static/.htaccess
  docs/                AGENTS, TASKS, DESIGN, DATABASE, ARCHITECTURE, PRD,
                       TESTING, DEPLOYMENT, DECISIONS, panduan-pembuatan-jadwal-shift
  .env.example
```

## Alur utama

### Login
1. Pengguna mengisi username dan sandi.
2. Frontend menyusun `username@PUBLIC_EMAIL_DOMAIN` (huruf kecil, tanpa spasi) dan memanggil `signInWithPassword`.
3. Penjaga rute di `(app)/+layout.svelte` memuat `profiles` milik sendiri (peran, `aktif`, `wajib_ganti_sandi`).
4. Jika `wajib_ganti_sandi`, arahkan ke ganti sandi; setelah `updateUser({ password })`, panggil `rpc('selesai_ganti_sandi')`.
5. Pengguna tidak aktif ditolak.

Pendaftaran publik dimatikan. Hanya admin yang membuat akun.

### Membuat pengguna (admin)
Formulir Kelola → Pengguna memanggil Edge Function `admin-buat-user` dengan token admin. Fungsi memeriksa pemanggil adalah admin aktif, memvalidasi masukan, membuat akun Auth lalu baris `profiles`, dan membatalkan akun bila profil gagal. Admin pertama dibuat manual satu kali lewat dashboard dan SQL Editor.

### Membaca jadwal
Per bulan, tiga panggilan paralel:
- `rpc('jadwal_rentang', { p_dari, p_sampai })`
- `from('profiles').select(...)` (aktif saja)
- `rpc('cakupan_harian', { p_dari, p_sampai })`

Disusun menjadi peta `${tanggal}|${profile_id}` → `{ status, sumber }`. Urutan kolom: per grup (dari `anggota_grup`), lalu nama; orang tanpa grup yang punya override bulan itu ditaruh di akhir.

### Mengubah jadwal
Dialog "Ubah jadwal" menulis ke `shift_override` (sumber `manual`); "Kembalikan ke rotasi" menghapus barisnya. Trigger mencatat riwayat dan membuat pemberitahuan untuk orang yang bersangkutan.

### Pemberitahuan
Tabel `notifikasi`; browser berlangganan Realtime pada baris milik sendiri. Pengguna hanya boleh mengubah kolom `dibaca_pada`.

### Tukar shift dan absen (Fase 2)
Ditulis lewat fungsi rpc (`ajukan_tukar`, `jawab_tukar`, `proses_tukar`, `ajukan_absen`, `proses_absen`, `saran_pengganti`). Persetujuan menghasilkan baris `shift_override` dengan `sumber` = `tukar`, `cuti`, atau `pengganti`.

## Variabel lingkungan

Frontend (`.env`, hanya yang berawalan `PUBLIC_` terbaca di browser):

| Nama | Isi |
|---|---|
| `PUBLIC_SUPABASE_URL` | URL proyek |
| `PUBLIC_SUPABASE_ANON_KEY` | Kunci publik (anon/publishable) |
| `PUBLIC_EMAIL_DOMAIN` | Domain sintetis, mis. `jadwal.domainmu.com` |

Edge Function (`npx supabase secrets set`):

| Nama | Isi |
|---|---|
| `EMAIL_DOMAIN` | Sama dengan `PUBLIC_EMAIL_DOMAIN` |

`ALLOWED_ORIGIN` tidak lagi dipakai: fungsi memantulkan `Origin` pemanggil (CORS bukan pengaman; penolakan non-admin lewat token Bearer).

`SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` disediakan otomatis di lingkungan Edge Function. Jangan menyalinnya ke tempat lain.

## Penyimpanan di browser

`localStorage` hanya untuk kenyamanan per perangkat (pilihan tampilan Tabel/Kalender/Harian). Selalu dibungkus `try/catch`; halaman harus benar tanpanya.

## Ekspor (Fase 2)

Semua di browser, tanpa server:
- **Excel (ExcelJS):** sheet "Jadwal" (baris = tanggal, kolom = orang, sel berwarna, baris judul dibekukan) dan sheet "Rekap".
- **PDF (jsPDF + jspdf-autotable):** A4 lanskap, judul "Jadwal Shift — <Bulan> <Tahun>", teks status tetap tercetak, kaki halaman berisi tanggal cetak.

## Batasan yang disengaja

- Tanpa notifikasi dorong; banner "Shift berikutnya" hanya terlihat saat aplikasi dibuka.
- Satu tim dalam satu proyek Supabase. Lihat `DECISIONS.md` mengenai tim lain dan hitungan minimum per shift.
