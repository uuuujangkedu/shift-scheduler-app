# AGENTS.md

Aturan kerja untuk AI agent yang mengerjakan proyek **Jadwal Shift**. Baca berkas ini lebih dulu, lalu dokumen lain sesuai kebutuhan.

## Ringkasan proyek

Aplikasi web jadwal shift untuk tim kerja bergilir (pelabuhan), menggantikan Google Sheets yang sulit dibuka dan tanpa pemberitahuan perubahan. Sekitar 20 pengguna, tampilan bahasa Indonesia, utama dibuka lewat HP.

- Jadwal **dihitung dari aturan rotasi** (2 malam, 2 off, 2 pagi), lalu ditimpa penyimpangan (`shift_override`). Jadwal tidak disimpan baris per hari.
- Frontend statis di shared hosting. Backend sepenuhnya Supabase.

## Peta dokumen

| Berkas | Isi | Kapan dibaca |
|---|---|---|
| `docs/PRD.md` | Tujuan, peran, kebutuhan fitur per fase | Sebelum membuat fitur |
| `docs/ARCHITECTURE.md` | Arsitektur, struktur repo, alur login dan data | Sebelum menambah modul |
| `docs/DATABASE.md` | Tabel, fungsi, RLS, perubahan atas SQL panduan | Sebelum menyentuh SQL |
| `docs/DESIGN.md` | Token warna, tipografi, tata letak, layar | Sebelum menulis UI |
| `docs/TASKS.md` | Urutan pengerjaan dengan kriteria selesai | Setiap awal sesi kerja |
| `docs/TESTING.md` | Uji akurasi, keamanan, tanggal, perangkat | Setelah tiap langkah |
| `docs/DEPLOYMENT.md` | Build, unggah, `.htaccess`, daftar periksa rilis | Saat rilis |
| `docs/DECISIONS.md` | Keputusan terkunci dan pertanyaan yang masih terbuka | Saat ragu |
| `docs/panduan-pembuatan-jadwal-shift.md` | Sumber SQL lengkap dan kode contoh | Salin SQL dari sini |

Jika dua dokumen bertentangan, urutan prioritasnya: `docs/DECISIONS.md` > `docs/DATABASE.md` (bagian "Perubahan atas panduan") > panduan asli > dokumen lain.

## Tumpukan teknologi

- SvelteKit (mode SPA, `adapter-static`, `ssr = false`), TypeScript
- CSS biasa dengan token warna (**tanpa Tailwind**)
- Supabase: Auth, Postgres + RLS, Storage, Realtime, Edge Function
- ExcelJS (Excel), jsPDF + jspdf-autotable (PDF), semua di browser
- Font lokal lewat `@fontsource` (IBM Plex Sans dan Plex Mono)

## Perintah (Windows PowerShell)

```powershell
npm install
npm run dev                          # pengembangan
npm run build                        # hasil di build/
npm run check                        # tipe dan Svelte
npx supabase db push                 # terapkan migrasi ke proyek Supabase
npx supabase functions deploy <nama> # deploy Edge Function
```

Supabase CLI dijalankan lewat `npx`. Docker tidak wajib; alur kerja memakai proyek Supabase di cloud.

## Aturan yang tidak boleh dilanggar

1. **Tanggal selalu teks `YYYY-MM-DD`.** Semua hitung tanggal lewat `src/lib/tanggal.ts`. Jangan membuat objek `Date` lokal lalu memformatnya; itu sumber jadwal bergeser sehari. Zona waktu acuan: `Asia/Jakarta`.
2. **RLS adalah satu-satunya pengaman data.** Kunci publik terlihat di browser. Setiap tabel baru wajib `enable row level security` dan punya kebijakan sebelum dipakai.
3. **`service_role` hanya ada di Edge Function.** Jangan pernah di kode frontend, `.env`, repo, atau hasil build.
4. **Setiap fungsi SQL yang dipanggil browser** wajib diakhiri `revoke execute ... from public, anon;` dan `grant execute ... to authenticated;`.
5. **Perubahan skema hanya lewat migrasi** di `supabase/migrations/`. Jangan mengubah skema lewat dashboard tanpa membuat migrasinya.
6. **Jangan menyimpan jadwal turunan.** Jika terasa perlu tabel jadwal harian, berhenti dan baca `docs/DECISIONS.md`.
7. **Jangan menghapus akun.** Nonaktifkan (`profiles.aktif = false`) agar riwayat tetap utuh.
8. **Login memakai username.** Email sintetis `username@<EMAIL_DOMAIN>` tidak pernah dikirimi email. Tidak ada fitur "lupa sandi" lewat email; admin yang mengatur ulang.
9. **Pesan galat login tidak membedakan** username salah dan sandi salah: "Username atau sandi salah."
10. **Fetch jadwal selalu per bulan.** Batas bawaan API 1000 baris.

## Aturan tampilan

- Semua teks UI **bahasa Indonesia sehari-hari**, pendek dan lugas ("Tukar shift", "Ajukan", "Simpan").
- Warna tidak pernah jadi satu-satunya penanda; setiap sel memuat teks status.
- Hindari: gradien, efek kaca, bayangan berlapis, sudut > 4 px, emoji, ilustrasi, ikon di tiap tombol, halaman sambutan, kartu di dalam kartu, animasi dekoratif.
- Input 16 px agar iPhone tidak memperbesar layar. Area sentuh minimal 44 px di HP.
- Fokus keyboard tidak boleh dihilangkan.
- Rincian lengkap ada di `docs/DESIGN.md`.

## Alur kerja agent

1. Buka `docs/TASKS.md`, ambil **satu** langkah yang belum selesai, urut dari atas.
2. Baca bagian dokumen yang relevan dengan langkah itu.
3. Kerjakan, lalu jalankan uji di `docs/TESTING.md` yang berkaitan dengan langkah itu.
4. Jika lolos, centang langkah di `docs/TASKS.md` dan commit dengan pesan singkat bahasa Indonesia.
5. Jika menemukan keputusan yang belum ada, **jangan menebak**. Catat di bagian "Terbuka" `docs/DECISIONS.md`, pilih bawaan yang aman, dan beri tahu pemilik proyek.

Satu commit = satu langkah yang bisa diuji sendiri.

## Peringatan penting

- SQL di panduan **belum pernah dijalankan di Postgres sungguhan**. Jalankan di proyek Supabase percobaan dulu. Uji akurasi (`docs/TESTING.md`) harus menghasilkan **0 baris** sebelum jadwal dianggap benar.
- Jika `create policy` pada `storage.objects` ditolak karena kepemilikan tabel, buat kebijakannya lewat dashboard (Storage → Policies) dengan isi yang sama.
- Bila Supabase menolak format email sintetis, ganti domainnya. Uji dengan satu pengguna dulu.
- Jangan menjalankan SQL yang merusak (drop, truncate, delete massal) pada proyek yang dipakai tim tanpa persetujuan pemilik proyek.
- Data karyawan dan bukti kesehatan adalah data sensitif. Jangan mencetaknya ke log atau menaruhnya di data contoh.

## Data acuan

- Tanggal acuan rotasi: **2026-11-12**. Tahun 2026 sudah dikonfirmasi.
- Pola: `malam, malam, off, off, pagi, pagi`. Offset: Grup A = 0, Grup B = 4, Grup C = 2.
- Pagi 08:00–20:00. Malam 20:00–08:00 hari berikutnya. Minimal 2 orang per shift.
- Shift malam dihitung pada **tanggal mulainya** untuk rekap.
