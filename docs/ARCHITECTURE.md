# ARCHITECTURE

## Gambaran

```
Browser / HP
   │ HTTPS
   ▼
Vercel (hosting statis SvelteKit SPA)
   │ supabase-js (kunci publik + token login)
   ▼
Supabase (region Singapore)
 ├─ Auth             login username → email sintetis; peran di tabel profiles
 ├─ Postgres + RLS   data dan aturan akses
 ├─ Fungsi + trigger jadwal, validasi, rekap, riwayat, notifikasi, profil
 ├─ Storage          bucket privat "bukti"
 ├─ Realtime         notifikasi, jadwal, tukar, absen masuk tanpa refresh
 └─ Edge Function    admin-buat-user, admin-ubah-user, admin-hapus-user,
                     admin-aktifkan, admin-nonaktifkan, admin-reset-sandi,
                     ubah-profil (satu-satunya yang memakai service_role)
```

Tidak ada server aplikasi sendiri (backend seluruhnya ditangani oleh Supabase PostgREST, RPC PL/pgSQL, RLS, dan Edge Functions).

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
    migrations/         0001 skema s/d 0023 (keamanan, wewenang, tukar, absen,
                        sub-peran, sinkronisasi override, tautan notif, profil)
    functions/
      _shared/admin.ts  helper auth admin & CORS allowlist
      admin-buat-user/index.ts
      admin-ubah-user/index.ts
      admin-hapus-user/index.ts
      admin-aktifkan/index.ts
      admin-nonaktifkan/index.ts
      admin-reset-sandi/index.ts
      ubah-profil/index.ts
    seed-tim.sql        grup & anggota (dijalankan manual)
    uji-akurasi.sql     pencocokan dengan Sheets
  src/
    app.html            lang="id"
    app.css             token warna, tipografi, gaya dasar, cursor tombol global
    lib/
      supabase.ts
      tanggal.ts        semua hitung tanggal (Asia/Jakarta)
      sesi.ts           batas idle sesi 7 hari
      tema.ts           tema terang/gelap
      warna-user.ts     warna identitas per pengguna
      jadwal.ts         ambil dan susun data jadwal
      jadwal-hari.ts    kelompok/saring/banner per hari
      jadwal-publik.ts  jadwal minggu berjalan untuk halaman publik
      tukar.ts          alur tukar shift & cari rekan tersedia
      absen.ts          alur cuti/izin/sakit & saran pengganti
      rekap.ts          rekap bulanan
      riwayat.ts        audit log & ringkasan diff perubahan
      profil.ts         edit profil mandiri & ubah sandi
      wewenang.ts       wewenang supervisor per grup
      kelola.ts         akun pengguna (Edge Function), peran & sub-peran
      kelola-grup.ts    grup, periode, anggota, pola, aturan
      notifikasi.ts     daftar, tanda dibaca, langganan Realtime
      pola.ts           baca/tulis teks pola rotasi
      komponen/         Chip, TabelJadwal, KalenderJadwal, HarianJadwal,
                        DialogUbah, DialogKonfirmasi, Pemberitahuan,
                        PilihanTampilan, TombolTema
      ekspor/           excel.ts, pdf.ts, cadangan.ts
    routes/
      +layout.ts        ssr = false
      +page.svelte      Jadwal publik minggu berjalan
      masuk/+page.svelte
      (terproteksi)/+layout.svelte     penjaga login, bilah atas, sapaan, navigasi
      (terproteksi)/jadwal/            Jadwal utama
      (terproteksi)/tukar/             Ajukan & persetujuan tukar shift
      (terproteksi)/absen/             Ajukan & persetujuan absen
      (terproteksi)/rekap/             Rekap bulanan & ekspor
      (terproteksi)/riwayat/           Riwayat perubahan (admin/supervisor)
      (terproteksi)/profil/            Edit profil & sandi mandiri
      (terproteksi)/ganti-sandi/       Wajib ganti sandi pertama
      (terproteksi)/kelola/+layout.svelte   sub-navigasi Kelola
      (terproteksi)/kelola/pengguna/   kelola/grup/  kelola/wewenang/  kelola/cadangan/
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

Edge Function (`npx supabase secrets set` / Supabase Dashboard Secrets):

| Nama | Isi |
|---|---|
| `EMAIL_DOMAIN` | Sama dengan `PUBLIC_EMAIL_DOMAIN` |
| `ALLOWED_ORIGINS` | Daftar domain frontend yang diizinkan (pisah koma, tanpa `/` di akhir), mis. `https://enakturu.vercel.app,https://berliansaeindonesia.vercel.app` |

Jika `ALLOWED_ORIGINS` tidak diset, fungsi memakai fallback `*`; jika diset, hanya origin di daftar yang diterima (selain tetap wajib token Bearer yang valid).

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
