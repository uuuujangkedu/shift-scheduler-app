# PRD: Jadwal Shift

Versi 1.0 · 25 November 2026

## 1. Latar belakang

Jadwal shift tim saat ini ada di Google Sheets. Masalahnya:
- Banyak orang sulit membuka Sheets, terutama di HP.
- Tidak ada pemberitahuan ketika jadwal berubah.
- Tukar shift, cuti, izin, dan sakit dicatat di luar jadwal, sehingga sulit melihat kecukupan orang per shift.

Seluruh isi Sheets (50 hari: 12 November – 31 Desember 2026, 3 grup) mengikuti satu rumus rotasi tanpa penyimpangan manual. Karena itu jadwal bisa dihitung dari aturan, bukan disalin baris demi baris.

## 2. Tujuan

1. Karyawan membuka tautan, login, dan langsung melihat shift-nya di HP tanpa bantuan.
2. Jadwal di aplikasi **identik** dengan Sheets untuk seluruh 50 hari (uji akurasi 0 selisih).
3. Admin dan supervisor dapat mengubah jadwal dan melihat bila jumlah orang di bawah minimum.
4. Perubahan jadwal diketahui orang yang bersangkutan lewat pemberitahuan di aplikasi.

Prioritas: **mudah diakses, lancar di semua perangkat, mudah dipahami.** Tidak ada tenggat, dikerjakan secepatnya.

## 3. Bukan tujuan (saat ini)

- Notifikasi di luar aplikasi (Telegram, WhatsApp, email)
- Fitur AI atau ML, generator jadwal otomatis
- Perhitungan lembur dan jatah cuti
- Multi-perusahaan
- PWA penuh (ditunda ke akhir Fase 2, opsional)
- Aplikasi native

## 4. Pengguna dan peran

Sekitar 20 pengguna.

| Peran | Jumlah | Keterangan |
|---|---|---|
| `admin` | 1 | Kelola pengguna, grup, pola, aturan, wewenang supervisor |
| `supervisor` | 5 saat ini, bisa bertambah | gultom, budi, aziz, ade, setiawan. Tidak ikut rotasi |
| `karyawan` | sisanya | Ikut rotasi. Awal: AL, Rizki, Hartoyo, Ridho, Mamad, Luqman |

Tim lain yang tampak di baris header Sheets (Ergin, Danang, Ageng, TRI, Nur) akan ditambahkan sendiri oleh admin lewat dashboard, bukan diimpor.

Username: huruf kecil dari nama panggilan. Nama kembar dibedakan dengan angka (mis. `budi1`, `budi2`). Format: `^[a-z0-9._-]{2,32}$`.

## 5. Aturan jadwal

- Pola standar: `MALAM, MALAM, OFF, OFF, PAGI, PAGI`, mengulang tiap 6 hari. Hanya untuk karyawan.
- Pagi 08:00–20:00. Malam 20:00–08:00 hari berikutnya. Durasi 12 jam.
- Minimal **2 orang** per shift setiap hari.
- Tanggal acuan 12 November 2026. Offset: Grup A = 0, Grup B = 4, Grup C = 2.
- Rumus: `indeks = (tanggal − acuan + offset) mod 6`; 0–1 malam, 2–3 off, 4–5 pagi.
- Hari libur nasional: tetap bekerja. Supervisor yang memutuskan bila ada pengecualian.
- Pola atau grup dapat berubah lewat supervisor dan kesepakatan antar karyawan.
- Ukuran grup tidak selalu 2 orang. Saat ini 3 grup, ke depan diatur lewat admin.
- Jadwal efektif = rotasi, ditimpa `shift_override` bila ada.

## 6. Hak akses

| Aksi | Karyawan | Supervisor | Admin |
|---|---|---|---|
| Lihat jadwal semua orang | ya | ya | ya |
| Ajukan tukar shift / absen | ya (yang ikut rotasi) | – | – |
| Setujui tukar shift / absen | – | ya, hanya untuk grup yang diberi wewenang | ya ✱ |
| Ubah jadwal langsung | – | ya | ya |
| Ubah pola, grup, aturan | – | ya | ya |
| Atur wewenang supervisor per grup | – | – | ya |
| Kelola pengguna | – | – | ya |
| Lihat riwayat perubahan | – | ya | ya |
| Lihat bukti sakit/izin | pemilik | ya | ya |

✱ = asumsi yang belum dikonfirmasi (lihat `DECISIONS.md`).

## 7. Kebutuhan fungsional

### Fase 1 (MVP)

| ID | Kebutuhan |
|---|---|
| F1 | Login dengan username dan sandi; keluar; sandi sementara dari admin wajib diganti saat masuk pertama |
| F2 | Admin membuat pengguna, mengatur ulang sandi, menonaktifkan pengguna |
| F3 | Halaman Jadwal dengan tiga tampilan (Tabel, Kalender, Harian); pilihan terakhir diingat di perangkat; Harian jadi bawaan di HP |
| F4 | Navigasi bulan; penanda hari ini; penanda kolom milik sendiri; pencarian nama; filter status; "Hanya saya" |
| F5 | Banner "Shift berikutnya" (dihitung di browser dari data bulan berjalan) |
| F6 | Jadwal efektif dihitung dari rotasi dan override (`jadwal_rentang`) |
| F7 | Admin/supervisor mengubah satu sel (status + catatan) dan "Kembalikan ke rotasi" |
| F8 | Tanda teks "Kurang" bila orang per shift di bawah minimum (`cakupan_harian`) |
| F9 | Admin mengelola grup, anggota, pola, dan aturan lewat formulir |
| F10 | Pemberitahuan dalam aplikasi: daftar, penanda dibaca, masuk tanpa refresh (Realtime) |

### Fase 2

| ID | Kebutuhan |
|---|---|
| F11 | Tukar shift: pemohon → rekan menerima → supervisor terkait menyetujui. Jumlah orang per shift tidak berubah |
| F12 | Wewenang supervisor: admin menetapkan supervisor mana yang berwenang atas grup mana |
| F13 | Cuti/izin/sakit dengan unggah bukti (**wajib untuk sakit dan izin**), persetujuan, dan saran pengganti |
| F14 | Rekap bulanan per orang (pagi, malam, off, cuti, izin, sakit, total jam) |
| F15 | Ekspor Excel dan PDF untuk atasan dan HRD |
| F16 | Halaman Riwayat perubahan (waktu, siapa, apa, sebelum → sesudah) |
| F17 | Cadangan data (admin): semua tabel ke satu berkas Excel |
| F18 | PWA (opsional) |

Rincian aturan tukar shift, absen, dan saran pengganti ada di `DATABASE.md`.

## 8. Kebutuhan nonfungsional

- **Responsif:** nyaman di HP (≤ 480 px) hingga komputer. Diuji di Android, iPhone, dan satu komputer.
- **Bahasa:** seluruh UI bahasa Indonesia.
- **Zona waktu:** Asia/Jakarta untuk semua tanggal.
- **Keamanan:** RLS di semua tabel; pendaftaran publik dimatikan; bucket bukti privat.
- **Aksesibilitas:** kontras teks ≥ 4,5:1; kontrol input ≥ 3:1; warna bukan satu-satunya penanda; fokus keyboard terlihat.
- **Performa:** jadwal diambil per bulan (≈ 620 baris untuk 20 orang); hanya tulisan "Memuat…" sebagai keadaan muat.
- **Cetak:** tampilan Tabel punya gaya `@media print`.
- **Tema:** mengikuti pengaturan perangkat (terang/gelap), tanpa tombol ganti tema.

## 9. Kriteria keberhasilan

**Fase 1 selesai jika:**
1. Semua karyawan bisa masuk dengan username dan melihat jadwal di HP tanpa bantuan.
2. Uji akurasi 0 baris, dan `cakupan_harian` tidak menandai kekurangan pada 12 Nov – 31 Des 2026.
3. Admin/supervisor bisa mengubah satu sel dan mengembalikannya ke rotasi; karyawan terkait melihat pemberitahuan.
4. Tiga pilihan tampilan berfungsi dan pilihan diingat.
5. Daftar periksa rilis di `DEPLOYMENT.md` terpenuhi.

**Fase 2 selesai jika:** tukar shift dan absen berjalan sampai persetujuan, rekap cocok dengan hitungan manual untuk satu bulan, dan ekspor Excel/PDF dapat dibuka dan dicetak oleh atasan/HRD.

## 10. Risiko dan batasan

- Tier gratis Supabase dapat menjeda proyek bila lama tidak aktif dan tidak menjamin cadangan harian. Ambil cadangan berkala.
- Logika di SQL lebih sulit di-debug; semua perubahan lewat migrasi di Git dan setiap fungsi baru punya uji.
- Satu pemilik proyek adalah titik tunggal; tulis catatan cara deploy dan pemegang akun di repo.
- Data karyawan dan bukti kesehatan ada di layanan cloud pihak ketiga; perlu persetujuan atasan/HRD sebelum dipakai sungguhan.
- Pemberitahuan hanya terlihat saat aplikasi dibuka. Perlu disepakati tim; ditinjau ulang setelah uji coba.

## 11. Pertanyaan terbuka

Lihat `DECISIONS.md`, bagian "Terbuka".
