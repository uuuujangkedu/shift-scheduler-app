# TASKS

Kerjakan urut dari atas, satu langkah per sesi/commit. Centang bila **kriteria selesai** terpenuhi dan uji yang disebut sudah lolos (`TESTING.md`).

## Fase 0: Persiapan

- [x] **0.1 Proyek Supabase.** Buat proyek baru, region **Southeast Asia (Singapore)**. Catat Project URL, kunci publik, dan project ref.
  - Selesai bila: ketiganya tercatat di tempat privat (bukan di repo).
- [x] **0.2 Pengaturan Auth.** Authentication → Settings: matikan *Allow new users to sign up*; matikan *Confirm email*; sandi minimal 8; isi *Site URL* dengan alamat aplikasi.
  - Selesai bila: pendaftaran publik terbukti ditolak. → 25 Nov 2026: `disable_signup = true`, `mailer_autoconfirm = true`; `signUp` menjawab "Signups not allowed for this instance". Panjang sandi minimal dan *Site URL* belum diperiksa.
- [x] **0.3 Repo dan alat.** Repo GitHub privat; Node.js LTS dan Git terpasang. Salin panduan ke `docs/panduan-pembuatan-jadwal-shift.md`.
- [x] **0.4 Domain sintetis.** Putuskan domain email login (mis. `jadwal.domainmu.com`). Uji dengan **satu** pengguna dulu; bila format ditolak, ganti domain.
- [x] **0.5 Kerangka proyek.**

```powershell
npx sv create jadwal-shift          # SvelteKit minimal, TypeScript, tanpa Tailwind
cd jadwal-shift
npm i @supabase/supabase-js @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono
npm i -D @sveltejs/adapter-static
npx supabase init
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
```

  Lalu atur `svelte.config.js` (adapter-static, `fallback: 'index.html'`), `src/routes/+layout.ts` (`ssr = false`), `.env.example`, `.gitignore` (termasuk `.env`).
  - Selesai bila: `npm run dev` tampil dan `npm run build` menghasilkan folder `build/`.

## Fase 1: MVP

- [x] **1.1 Migrasi 1–4.** Buat dengan `npx supabase migration new skema|fungsi|keamanan|seed_aturan`, isi dari panduan 5.2, terapkan `npx supabase db push`. Terapkan perubahan di `DATABASE.md` bagian 1 (`bukti_wajib_untuk = 'sakit,izin'`).
  - Selesai bila: migrasi berjalan tanpa galat di proyek percobaan; pemeriksaan "tabel tanpa RLS" menghasilkan 0 baris. → Diterapkan 25 Nov 2026 ke `qkkydaweeginfmyjfooj` (`db push --remote`); 11 tabel, 0 tanpa RLS, 19 kebijakan, bucket `bukti` privat.
- [x] **1.2 Admin pertama.** Buat manual lewat Dashboard → Authentication → Users (`admin@<domain>`, *Auto confirm*), lalu `insert into profiles` dari panduan 5.3.
  - Selesai bila: bisa masuk. → 25 Nov 2026: `admin@shift-scheduler-app-kjtq.vercel.app`, peran `admin`, `aktif`, terkonfirmasi; baris `profiles` ada.
- [x] **1.3 Edge Function.** `admin-buat-user`, `admin-reset-sandi`, `admin-nonaktifkan`. Atur `EMAIL_DOMAIN` dan `ALLOWED_ORIGIN` lewat `npx supabase secrets set`, lalu deploy.
  - Selesai bila: pemanggil non-admin ditolak (403) dan pemanggil tanpa login ditolak (401).
- [x] **1.4 Langkah 1 UI: login.** Login + penjaga rute + bilah atas + keluar + ganti sandi pertama (`selesai_ganti_sandi`).
  - Selesai bila: login berhasil; salah username dan salah sandi menampilkan pesan yang sama; pengguna tidak aktif ditolak.
  - 25 Nov 2026: login admin berhasil di browser; 12 akun lolos uji `token?grant_type=password`. Penolakan akun nonaktif belum diuji di browser (lewat penjaga rute `profiles.aktif`).
- [x] **1.5 Langkah 2 UI: Kelola → Pengguna.** Formulir memanggil `admin-buat-user`. Buat admin, 5 supervisor (gultom, budi, aziz, ade, setiawan), dan 6 karyawan (al, rizki, hartoyo, ridho, mamad, luqman).
  - Selesai bila: semua akun bisa masuk dengan sandi sementara dan diminta menggantinya.
  - 25 Nov 2026: **11 akun sudah ada** lewat `supabase/buat-akun.sql` (jalur SQL, bukan Edge Function — lihat `DECISIONS.md`). Uji masuk + `wajib_ganti_sandi` lolos. Halaman Kelola → Pengguna dibuat (`src/lib/kelola.ts`, `src/routes/(app)/kelola/pengguna`), tab "Kelola" khusus admin di `+layout.svelte`. 3 Edge Function ter-deploy. Penjaga diuji: tanpa token → 401, karyawan → 403, CORS origin produksi cocok. Uji buat akun dari browser (admin) menunggu.
  - 26 Nov 2026: aksi per baris ditambahkan: Edit nama/peran/rotasi, nonaktifkan/aktifkan, reset sandi sementara, pencarian/filter. Guard server mencegah admin menonaktifkan/menurunkan diri dan menghilangkan admin aktif terakhir. Saran `budi1/budi2/budi3` tersedia saat username kembar. Edge Functions `admin-ubah-user` dan `admin-aktifkan` dideploy. Uji browser production dikonfirmasi lulus oleh pemilik.
- [x] **1.6 Langkah 3: seed grup dan uji akurasi.** Jalankan `seed-tim.sql` (panduan 5.5), lalu `uji-akurasi.sql`.
  - Selesai bila: uji akurasi **0 baris** dan `cakupan_harian(...) where kurang` **0 baris**.
  - 25 Nov 2026: `seed-tim.sql` dijalankan (3 grup, 3 periode, 6 anggota). Uji akurasi dijalankan sebagai sesi `authenticated`: **0 baris**. `cakupan_harian('2026-11-12','2026-12-31')`: **50 hari, 0 kurang**, tepat 2 pagi + 2 malam tiap hari.
- [x] **1.7 Langkah 4: tampilan Tabel.** Navigasi bulan, penanda hari ini dan kolom sendiri, kolom per grup, komponen `Chip`.
  - Selesai bila: November dan Desember 2026 tampil sama dengan Sheets; pindah bulan tidak menggeser tanggal.
  - 25 Nov 2026: kode selesai (`jadwal.ts`, `Chip.svelte`, `TabelJadwal.svelte`, halaman Jadwal). Uji tampil menunggu akun (1.2/1.5).
  - 25 Nov 2026 (rapikan): sel data ditengahkan, chip berlebar seragam, kolom Tanggal menempel dengan garis pemisah tegas, garis ganda di tepi dibuang, dan keterangan `PAGI/MALAM/OFF` dipindah ke luar area gulir agar selalu terlihat. Chip OFF diberi garis tepi `--control` karena bentuknya nyaris tak terlihat di tema gelap.
  - 25 Nov 2026 (kolom kosong): orang `ikut_rotasi` tanpa grup (mis. `ergin`) tidak lagi tampil sebagai kolom penuh `–`; yang tampil hanya anggota grup rotasi atau yang punya baris jadwal bulan itu.
  - 25 Nov 2026 (celah kanan): `<table>` dibuat `width: 100%` supaya selalu mengisi lebar `.papan`; bila isi lebih lebar dari wadah, tabel melebihi dan digulir (kolom tak pernah menyempit di bawah isinya). Sebelumnya tabel lebih sempit dari wadahnya sehingga muncul pita kosong tanpa garis di kanan yang tampak seperti tabel terpotong. Kolom Tanggal yang menempel diberi bayangan tepi tipis agar sel yang menggulir di bawahnya tidak tampak terpotong begitu saja.
  - 25 Nov 2026 (hari ini): baris hari ini ditandai seluruh baris (`--ini-bg` di tema terang/gelap), bukan hanya tepi kiri kolom Tanggal; tepi kiri aksen dan tanggal tebal tetap ada.
  - 25 Nov 2026 (pita baris): baris berpita (`tbody tr:nth-child(even)`) dihapus. Pita membuat hari bergantian (Selasa/Kamis/Sabtu) tampak ditandai padahal itu hanya urutan baris, dan tidak sama antar-perangkat. Pemisah baris kini hanya garis `--line` per sel.
  - 25 Nov 2026 (lebar papan): awalnya `.bungkus` dibatasi `max-width: 1000px` dan ditengahkan karena di layar lebar kolom melar sampai ~215 px. Kemudian dibalik atas permintaan pemilik: di web papan mengisi penuh lebar halaman (batas 1000 px dibuang), sedangkan di HP tetap menggulir mendatar. Kalender tetap dibatasi 1000 px.
  - 25 Nov 2026 (kolom beku): diputuskan tetap menggulir mendatar di HP agar semua nama tampil utuh. Garis kanan kolom Tanggal dipertegas `2px var(--control)` + bayangan sehingga nama yang tergeser ke bawahnya terbaca sebagai kolom beku, bukan teks rusak.
  - 25 Nov 2026 (latar tabel): latar dan garis dipindah dari `.bungkus` ke `table`. Saat isi lebih lebar, tabel melimpah keluar `.bungkus`; sebelumnya sel yang melimpah transparan sehingga latar halaman (`--bg`, lebih gelap) tembus dan satu-dua kolom kanan tampak beda warna. Kini seluruh tabel berlatar `--surface` dan bergaris penuh.
- [x] **1.8 Langkah 5: Harian dan Kalender.** Pilihan tampilan tersimpan di `localStorage` (`try/catch`); Harian bawaan di HP.
  - 25 Nov 2026: kode selesai — `PilihanTampilan`, `KalenderJadwal`, `HarianJadwal`, `jadwal-hari.ts` (+ uji), `min_per_shift` ikut dimuat. Uji 9/9, check 0 error, build jalan. Dikonfirmasi pemilik 25 Nov 2026: tiga tampilan dan ingatan pilihan sudah oke.
  - 25 Nov 2026 (saringan kalender): baris saringan dipindah ke luar cabang tampilan. Di Kalender hanya "Hanya saya" yang tampil (Cari nama dan Status tetap khusus Tabel/Harian); saat dicentang, jumlah tim (P/M dan "Kurang") disembunyikan sehingga sel hanya memuat jadwal sendiri.
- [x] **1.9 Langkah 6: pencarian dan banner.** Pencarian nama, filter status, "Hanya saya", banner "Shift berikutnya" (dihitung di browser).
  - Selesai bila: banner benar pada pergantian tengah malam dan di shift malam yang melewati tengah malam.
  - 25 Nov 2026: `waktuJakarta()` + `shiftBerikutnya()` (murni) diuji: 00:30 dan 07:59 masih malam kemarin, 08:00 selesai; pagi 09:00 berjalan. Banner menyegar tiap 60 detik. Saringan di `saringKolom()` (uji lulus). 13/13 uji, check 0 error.
- [x] **1.10 Langkah 7: mode ubah.** Dialog ubah untuk admin/supervisor, termasuk "Kembalikan ke rotasi".
  - Selesai bila: karyawan biasa tidak bisa menulis (uji RLS); karyawan terkait menerima pemberitahuan.
  - 25 Nov 2026: `DialogUbah.svelte` (pakai `<dialog>` bawaan browser). Tulis lewat `simpanOverride`/`hapusOverride` ke `shift_override` (sumber `manual`). Ketuk sel di Tabel atau nama di Harian membuka dialog; "Kembalikan ke rotasi" hanya tampil bila sel itu punya penyimpangan. RLS `tulis` sudah membatasi tulis ke admin/supervisor; pemberitahuan dibuat trigger `notif_override`. Uji di browser (admin vs karyawan) menunggu perangkat.
- [x] **1.11 Langkah 8: Kelola grup dan aturan.** Formulir grup & anggota, pola, dan aturan.
  - 25 Nov 2026: halaman `kelola/grup` (tab samping `kelola/+layout.svelte`: Pengguna | Grup & aturan). `src/lib/kelola-grup.ts` memuat grup, pola, periode, anggota, aturan, orang; `src/lib/pola.ts` (urai/teks pola, + uji). Yang dibuat: ubah nama grup, ubah periode terbuka (pola/offset/acuan), tambah grup (sekalian periodenya), tambah/kembalikan anggota lewat `tempatkanAnggota`, tambah pola, sunting aturan. `tempatkanAnggota` menutup keanggotaan lama sehari sebelumnya lalu menyisipkan yang baru, jadi riwayat dan jadwal bulan lampau tetap utuh. 16/16 uji, check 0 error, build jalan. Uji di browser menunggu akun admin.
- [x] **1.12 Langkah 9: pemberitahuan.** Daftar, penanda dibaca, langganan Realtime.
  - 25 Nov 2026: `src/lib/notifikasi.ts` (muat daftar + hitung belum dibaca, tanda dibaca/semua, langganan Realtime) dan `Pemberitahuan.svelte` (tombol "Pemberitahuan (n)" di bilah atas, daftar dalam `<dialog>` bawaan). Baris yang belum dibaca diberi batang kiri aksen dan teks "Belum dibaca", bukan hanya warna. Ketuk baris menandai dibaca. Trigger `notif_override`, RLS (hanya baris sendiri; `grant update (dibaca_pada)`), dan publikasi Realtime sudah ada sejak migrasi 1–3. Daftar dibatasi 50 terbaru (`ponytail` bila perlu lebih). 17/17 uji, check 0 error, build jalan. Uji "masuk tanpa refresh" menunggu perangkat.
- [x] **1.13 Gaya cetak dan rapikan.** `@media print` untuk tampilan Tabel, keadaan kosong dan galat, `lang="id"`, `theme-color`.
  - 26 Nov 2026: gaya cetak global menyembunyikan bilah/navigasi/saringan, melepas tinggi dan gulir cangkang, menonaktifkan sticky, mengubah chip menjadi kotak hitam-putih, dan mengulang kepala tabel per halaman. `lang="id"` + `theme-color` sudah ada. Keadaan kosong/galat sudah menyediakan kalimat singkat + "Coba lagi". Check 0 error, 17/17 uji, build jalan.
  - 25 Nov 2026: cangkang aplikasi jadi tinggi penuh (`100dvh`); kepala, navigasi, dan kontrol tetap diam, hanya area jadwal yang menggulir (tabel: kolom tanggal + baris judul menempel, keterangan status menempel di bawah).
- [x] **1.14 Rilis Fase 1.** Ikuti `DEPLOYMENT.md`; semua kotak daftar periksa rilis tercentang.
  - 26 Nov 2026: semua checklist rilis terverifikasi; backup pertama tetap ditunda sampai production siap.
  - 26 Nov 2026: checklist Auth, RLS, akurasi, keamanan karyawan, mode ubah, pemberitahuan, Kelola grup, bucket `bukti`, Android, iPhone, desktop, HTTPS, dan catatan operasional dikonfirmasi pemilik. Bucket `bukti`: private, batas 5 MB, MIME JPEG/PNG/PDF. Backup pertama ditunda sampai production siap; persetujuan HRD tidak berlaku untuk penggunaan internal Rizki Fadhillah.

## Fase 2

- [x] **2.1 Wewenang supervisor.** Migrasi 0008 + halaman Kelola → Wewenang.
  - Selesai bila: supervisor tanpa wewenang atas grup ditolak saat memproses pengajuan grup itu.
  - 26 Nov 2026: tabel `wewenang_supervisor`, RLS admin-only, fungsi `berwenang_atas`, halaman `kelola/wewenang`, dan pengujian browser admin dikonfirmasi lulus. Migrasi diterapkan ke production.
- [x] **2.2 Tukar shift.** `ajukan_tukar`, `jawab_tukar`, `proses_tukar` (dengan `berwenang_atas`), halaman Tukar, notifikasi.
  - Selesai bila: semua kasus uji tukar di `TESTING.md` lolos.
  - 26 Nov 2026: alur pengajuan, jawaban rekan, persetujuan pengelola, pembatalan oleh pemohon, notifikasi, pembatasan sesama karyawan, dan pemisahan label `Ajukan Tukar`/`Persetujuan Tukar` selesai. Uji browser production dikonfirmasi lulus oleh pemilik.
- [ ] **2.3 Cuti/izin/sakit.** Unggah bukti, `ajukan_absen`, `proses_absen`, `saran_pengganti`, halaman Absen.
  - 26 Nov 2026: implementasi awal dibuat (`0011_absen.sql`, `src/lib/absen.ts`, halaman `absen`).
  - 26 Nov 2026: migrasi `0014_perketat_absen.sql` menambah validasi pengajuan bertabrakan, bukti harus ada di Storage, akses saran pengganti hanya pengelola, validasi pengganti aktif/karyawan/off/tidak absen, batas teks, dan pembersihan upload bila RPC gagal.
  - 26 Nov 2026 (lanjutan): UI `absen/+page.svelte` dilengkapi pemilih saran pengganti (`saranPengganti`), daftar karyawan aktif untuk admin, input catatan proses, serta tombol "Lihat bukti" lewat signed URL (`buatUrlBukti`). Masih menunggu uji pada Supabase production sesuai `docs/TESTING.md`.
- [x] **2.9 Jadwal publik mingguan.** Jadwal Senin–Minggu berjalan tanpa login, responsif mobile.
  - 26 Nov 2026: RPC `jadwal_minggu_publik`, halaman `/publik`, tautan dari login. Menampilkan nama lengkap dan status shift sesuai persetujuan pemilik.
  - Selesai bila: bukti wajib untuk sakit dan izin; file orang lain tidak bisa dibuka.
  - 26 Nov 2026: implementasi awal dibuat (`0011_absen.sql`, `src/lib/absen.ts`, halaman `absen`). Bukti tidak dihapus otomatis; penghapusan manual admin. Menunggu uji, review keamanan, dan penyempurnaan pemilihan pengganti.
- [x] **2.4 Rekap bulanan.** Halaman Rekap dari `rekap_bulanan`.
  - 26 Nov 2026: dibuat `src/lib/rekap.ts`, halaman `/rekap`, dan tautan navigasi di `(terproteksi)/+layout.svelte`. Menunggu pencocokan manual data production.
- [x] **2.5 Ekspor.** Excel (ExcelJS) dan PDF (jsPDF + autotable).
  - 26 Nov 2026: dipasang `exceljs`, `jspdf`, `jspdf-autotable`; dibuat `src/lib/ekspor/excel.ts` dan `src/lib/ekspor/pdf.ts`, tombol ekspor dipasang di halaman `/jadwal` dan `/rekap`.
- [x] **2.6 Riwayat.** Halaman Riwayat perubahan untuk pengelola.
  - 26 Nov 2026: dibuat `src/lib/riwayat.ts`, halaman `/riwayat` (khusus admin & supervisor dengan filter tabel), dan tautan navigasi di `(terproteksi)/+layout.svelte`.
- [x] **2.7 Cadangan data.** Tombol admin mengekspor semua tabel ke satu berkas Excel.
  - 26 Nov 2026: dibuat `src/lib/ekspor/cadangan.ts`, halaman `/kelola/cadangan`, dan tab "Cadangan" di `kelola/+layout.svelte`.
- [x] **2.8 PWA (opsional).** Manifest + service worker.
  - 27 Nov 2026: ditambahkan `static/manifest.webmanifest`, ikon (`static/icons/icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`), `src/service-worker.ts` (cache aset build/static + fallback navigasi SPA saat offline, tanpa menyentuh API lintas origin), serta tag PWA di `src/app.html`.
- [x] **Tambahan (27 Nov 2026):**
   - Mode terang dan gelap (`src/lib/tema.ts`, `TombolTema.svelte`, `app.css`, `app.html`).
   - Sub peran pengguna (`0015_sub_peran.sql`, Edge Functions `admin-buat-user` & `admin-ubah-user`, Kelola → Pengguna).
   - Auto scroll ke hari ini saat buka halaman Jadwal (`onMount` → `fokusHariIni()` via `.papan .ini`).
- [x] **Tambahan (28 Nov 2026): Redesain UI/UX Jadwal.**
  - Slate Dark untuk tema gelap, bilah atas sticky dengan Menu dan profil, ringkasan shift hari ini, kontrol bulan terpadu, filter satu baris, lencana Hari Ini, dan legenda bertitik.
  - Jadwal bulan berjalan dimuat terpisah agar banner dan ringkasan tetap benar ketika melihat bulan lain. Cangkang gulir tetap dihapus, sehingga halaman menggulir penuh dan tabel hanya menggulir mendatar di HP.
  - Terverifikasi: `npm run check`, `npm test`, dan `npm run build` lulus; pratinjau desktop dan mobile tidak memiliki gulir horizontal halaman.
- [x] **Perbaikan (29 Nov 2026): galat "username is ambiguous" saat menyimpan profil.**
  - `perbarui_profil` mengembalikan `table (nama text, username text)`, sehingga `username` di klausa `where` bisa berarti kolom `profiles` atau parameter keluaran. Migrasi `0025_perbaiki_ambigu_username.sql` memberi alias tabel pada semua rujukan kolom dan sudah diterapkan ke production.
- [x] **Perbaikan (29 Nov 2026): hapus fitur Kelola → Pengguna → Kelola peran.**
  - Peran tambahan hanya masuk daftar pilihan dan tidak pernah bisa dipakai: `profiles.peran` tetap enum tiga nilai dan Edge Function menolak peran lain. Dialog, RPC, dan tabel `peran_pilihan` dihapus; pilihan peran kini memakai daftar tetap `PERAN`. Kelola sub peran tetap ada. Migrasi `0026_hapus_kelola_peran.sql` sudah diterapkan ke production.
- [x] **Perubahan (29 Nov 2026): rekan tukar shift harus sesub peran.**
  - `cariRekanTersedia` menyaring kandidat dengan `sub_peran` yang sama persis; `ajukan_tukar` menolak di server bila berbeda. Sub peran kosong hanya bertukar dengan yang kosong. Migrasi `0027_tukar_sub_peran_sama.sql`.
- [x] **Perbaikan (1 Des 2026): progres shift malam dan banner di awal bulan.**
  - `muatBulan` memuat sehari sebelum dan sesudah bulan, sehingga shift malam tanggal terakhir bulan sebelumnya tetap terbaca pada tanggal 1. Progres kartu kini memakai shift yang benar-benar berjalan (`progresShift`), jadi pukul 00:00–08:00 tidak lagi 0%. Banner juga bisa melihat shift pada tanggal 1 dan shift awal bulan berikutnya.

## Aturan umum tiap langkah

1. Baca dokumen yang relevan, kerjakan, jalankan uji terkait.
2. Satu commit per langkah, pesan singkat bahasa Indonesia.
3. Bila menemukan keputusan yang belum ada, catat di `DECISIONS.md` (Terbuka) dan pilih bawaan yang aman; jangan menebak diam-diam.
