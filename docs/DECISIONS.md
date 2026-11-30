# DECISIONS

Catatan keputusan proyek. Bila ragu, berkas ini menjadi rujukan pertama.

## Keputusan terkunci

| Hal | Keputusan |
|---|---|
| Pengguna | ±20 orang |
| Login | Username + sandi (tidak semua punya email). Email sintetis `username@domain`, tidak pernah dikirimi email |
| Peran | `admin` (1), `supervisor` (5: gultom, budi, aziz, ade, setiawan; bisa bertambah), `karyawan` |
| Username kembar | Dibedakan dengan angka (1, 2, 3) |
| Visibilitas | Semua orang bisa melihat jadwal semua orang |
| Jam shift | PAGI 08:00–20:00, MALAM 20:00–08:00 hari berikutnya |
| Pola | 2 malam, 2 off, 2 pagi; hanya untuk karyawan |
| Grup | 3 grup dulu; ke depan diatur admin; ukuran tidak harus 2 orang |
| Minimal per shift | 2 orang |
| Tahun data Sheets | 2026 (dikonfirmasi) |
| Hari libur nasional | Tetap bekerja; supervisor yang memutuskan |
| Ubah jadwal langsung | Admin dan supervisor |
| Tukar shift | Diajukan karyawan; rekan harus setuju; lalu supervisor terkait menyetujui |
| Wewenang supervisor | Admin mengatur supervisor mana berwenang atas grup mana |
| Pengganti | Disarankan sistem; admin boleh memilih manual |
| Bukti | Wajib untuk **sakit dan izin**; diunggah ke bucket privat |
| Notifikasi | Di dalam aplikasi saja, untuk semua kejadian |
| Tampilan jadwal | Tiga pilihan: Tabel, Kalender, Harian |
| Ekspor | Excel dan PDF untuk atasan dan HRD |
| Hosting | Shared hosting untuk frontend; domain sudah ada |
| Backend | Sepenuhnya Supabase (Postgres) |
| Platform | Web responsif dulu; PWA ditunda |
| CSS | CSS biasa dengan token warna (bukan Tailwind) |
| Excel | ExcelJS (bukan SheetJS) |
| Variabel lingkungan | Berawalan `PUBLIC_` untuk yang dibaca browser |
| Tim lain di Sheets | Disiapkan sendiri oleh admin lewat dashboard; tidak diimpor |
| Tampilan tanggal | `DD/MM/YYYY` (`tampilTanggal`); teks tersimpan tetap `YYYY-MM-DD` |
| Tema tampilan | Mengikuti sistem secara bawaan + tombol ganti mode terang/gelap (`tema-jadwal` di `localStorage`, 27 Nov 2026) |
| Sub peran | `profiles.sub_peran` (`security`, `planner`, `admin`, atau kosong), dapat diedit admin tanpa mengubah hak akses `peran` (27 Nov 2026) |
| Redesain halaman Jadwal | Rancangan Slate Dark diterapkan pada 28 Nov 2026: bilah atas sticky dengan Menu, ringkasan tetap terlihat saat bulan lain dibuka, kontrol bulan dan pilihan tampilan menjadi satu panel, dan halaman memakai gulir penuh. Ketentuan lama di `DESIGN.md` yang bertentangan digantikan oleh bagian "Pembaruan Jadwal". |

## Perubahan atas spesifikasi sebelumnya

| Sebelumnya | Sekarang | Alasan |
|---|---|---|
| Tailwind CSS | CSS biasa | Komponen sedikit, kontrol penuh, tidak terlihat seperti template |
| SheetJS | ExcelJS | Lebih mudah dipasang dan dirawat lewat npm, mendukung warna sel |
| Offset grup 0, 2, 4 (contoh) | Offset nyata 0, 4, 2 | Sudah dicocokkan dengan data Sheets |
| `SUPABASE_URL`/`SUPABASE_ANON_KEY` | `PUBLIC_SUPABASE_URL`/`PUBLIC_SUPABASE_ANON_KEY` | SvelteKit hanya membaca `PUBLIC_` di browser |
| PWA di MVP | PWA ditunda ke Fase 2 | Prioritas: mudah diakses, lancar, mudah dipahami |
| `bukti_wajib_untuk = sakit` | `sakit,izin` | Jawaban pemilik proyek |
| Persetujuan oleh semua pengelola | Hanya supervisor yang berwenang atas grup | Jawaban pemilik proyek; tabel `wewenang_supervisor` |
| Pembuatan akun hanya lewat Edge Function `admin-buat-user` (panduan 5.3) | 11 akun awal dibuat sekali lewat `supabase/buat-akun.sql` (`auth.users` + `auth.identities` + `profiles`) | Pemilik proyek memilih jalur SQL agar tidak menunggu deploy Edge Function; hanya untuk menyiapkan tim sekali. Setelah ini, pembuatan akun lewat Edge Function |
| CORS Edge Function memakai daftar putih `ALLOWED_ORIGIN` (panduan 5.3) | Origin pemanggil dipantulkan apa adanya; rahasia `ALLOWED_ORIGIN` tidak dipakai | Preview Vercel berganti alamat tiap deploy sehingga daftar putih rapuh. CORS bukan pengaman di sini: penolakan non-admin tetap lewat token Bearer, tanpa kredensial cookie |

## Terbuka

Pilih bawaan yang aman dan catat bila keputusan akhirnya berbeda.

| # | Pertanyaan | Bawaan sementara | Perlu diputuskan oleh |
|---|---|---|---|
| 1 | **Jeda malam → pagi.** Orang yang kerja MALAM (selesai 08:00) lalu PAGI keesokan harinya (mulai 08:00) tidak punya waktu istirahat sama sekali. Rotasi normal tidak pernah menghasilkannya; hanya tukar shift yang bisa. Mau diizinkan, diberi peringatan, atau diblokir? | `peringatan` (aturan `malam_ke_pagi`) | Supervisor / pemilik proyek |
| 2 | **Lama simpan data** (riwayat perubahan) | Belum ada penghapusan otomatis | Atasan/HRD |
| 3 | **Persetujuan atasan/HRD** untuk menyimpan data karyawan dan bukti kesehatan di layanan cloud pihak ketiga | Belum dipakai sungguhan sebelum ada persetujuan | Atasan/HRD |
| 4 | **Notifikasi di luar aplikasi** (mis. Telegram) | Ditinjau setelah uji coba | Pemilik proyek |
| 5 | **Tim lain dalam satu aplikasi.** `cakupan_harian` menghitung semua orang yang ikut rotasi dengan minimum global 2. Bila tim lain ditambahkan, hitungan per tim akan tercampur | Tambahkan tim lain hanya setelah ada keputusan cara menghitung minimum per tim/grup | Pemilik proyek |
| 6 | **Admin ikut menyetujui** tukar shift/absen? | Ya (asumsi ✱) | Pemilik proyek |
| 7 | **Perubahan jadwal langsung per grup.** Saat ini semua supervisor boleh mengubah jadwal siapa pun (jawaban "keduanya"). Perlu dibatasi ke grup yang diawasi? | Tidak dibatasi | Pemilik proyek |
| 8 | Pengganti saat absen: siapa yang mengusulkan (pemohon atau supervisor)? | Supervisor memilih dari saran sistem; admin boleh manual | Supervisor |
| 9 | Jenis cuti, jatah cuti, batas tukar shift per bulan, lembur | Tidak dibangun | Atasan/HRD |
| 10 | Batas shift kerja berturut-turut dan jam istirahat | Tidak dibatasi (`maks_shift_berturut` kosong) | Atasan/HRD |
| 11 | Domain email sintetis (mis. `jadwal.domainmu.com`) | **Dev: `shift-scheduler-app-kjtq.vercel.app`** (final untuk dev, sudah dipakai 12 akun). Ganti ke domain sendiri berarti mengganti email tiap akun | Pemilik proyek |
| 12 | **Versi SvelteKit.** Versi terbaru (3.x) menghapus `svelte.config.js`, alias `$lib`, dan `adapter-static` versi lama; dokumen di repo memakai cara 2.x | Dipasang SvelteKit 2.x (`2.70.4`, Vite 5, adapter-static 3) agar cocok dengan `ARCHITECTURE.md`; naik ke 3.x berarti memperbarui dokumen | Pemilik proyek |
| 13 | Letak proyek: akar repo ini, bukan subfolder `jadwal-shift/` seperti di `ARCHITECTURE.md` | Akar repo dipakai karena dokumen sudah ada di sana | Pemilik proyek |
| 14 | **Hosting frontend: Vercel atau shared hosting?** Keputusan terkunci menyebut shared hosting; akun Vercel sudah disiapkan | `vercel.json` dipakai (`framework: null`, keluaran `build/`, rewrite SPA); `static/.htaccess` tetap disimpan untuk shared hosting | Pemilik proyek |
| 15 | **Lama simpan bukti absen** | Tidak dihapus otomatis; penghapusan dilakukan manual oleh admin bila diperlukan | Pemilik proyek, 26 Nov 2026 |
| 16 | **Jadwal publik** | Nama lengkap dan status shift tujuh hari berjalan (Senin–Minggu) dapat dilihat tanpa login | Pemilik proyek, 26 Nov 2026 |
| 17 | **Rekan tukar shift** | Hanya antar karyawan dengan `sub_peran` sama persis; sub peran kosong hanya bertukar dengan yang kosong. Ditegakkan di `ajukan_tukar` dan disaring di daftar rekan | Pemilik proyek, 29 Nov 2026 |

## Catatan

- Setiap keputusan baru ditambahkan ke tabel "Keputusan terkunci" lengkap dengan tanggal bila perlu, dan dihapus dari "Terbuka".
- Jika sebuah keputusan mengubah skema, buat migrasi baru dan perbarui `DATABASE.md`.
