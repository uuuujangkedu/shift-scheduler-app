# DESIGN

## Arah

Tampilan seperti **papan jadwal cetak di ruang kontrol**: kertas hangat, tinta gelap, satu warna aksen, tabel padat yang mudah dipindai. Isi lebih penting dari hiasan. Tujuan satu: orang membuka tautan, langsung melihat shift-nya, selesai.

Uji untuk setiap elemen: *apakah ini membantu orang membaca atau mengubah jadwal?* Kalau tidak, buang.

## Pembaruan Jadwal, 28 November 2026

Halaman Jadwal mengikuti rancangan Slate Dark ketika tema gelap aktif. Bagian ini menggantikan aturan yang bertentangan di dokumen ini, khususnya batas sudut 4 px, larangan ikon, dan larangan efek kaca.

- **Warna:** latar `#0F172A`, permukaan `#1E293B`, garis `#334155`, aksen `#38BDF8` dan tombol utama `#0369A1`, teks `#F8FAFC`, teks pendukung `#94A3B8`.
- **Amber:** `#FBBF24` (gelap) dan `#B45309` (terang), hanya untuk informasi penting: jumlah persetujuan menunggu, jadwal yang diubah manual, dan peringatan kurang orang. Merah tetap khusus galat.
- **Sudut:** kartu, input, dan panel 10 px; kontrol kecil 8 px; pil hanya untuk status, pilihan tampilan, dan navigasi bulan.
- **Bilah atas:** menempel saat halaman menggulir. Latar sedikit tembus dengan blur hanya pada bilah atas agar navigasi tetap terbaca di atas jadwal. Merek menuju `/jadwal`, dan saat sudah di sana mengembalikan bulan berjalan. Navigasi tampil sebagai baris tetap di desktop; ikon profil menuju Profil dan tombol **Menu** membuka navigasi pada layar sempit.
- **Halaman:** gulir vertikal milik halaman, bukan cangkang berukuran tetap. Tabel sendiri boleh menggulir mendatar di layar sempit; kolom tanggal tetap terlihat. Sub-navigasi Kelola menempel di bawah bilah atas.
- **Ringkasan:** kartu ringkasan tetap tampil saat pengguna melihat bulan lain, termasuk di HP. Status shift memakai teks, chip, dan progres waktu agar warna bukan satu-satunya penanda. Panel Menu khusus untuk navigasi dan akun.
- **Ikon:** hanya dipakai pada tindakan atau informasi yang lebih cepat dipindai, yaitu profil, jam, tukar shift, dan pengajuan absen.

Alasan keputusan visual: Slate Dark membedakan jadwal kerja dari tema terang yang tetap tersedia; satu aksen biru menuntun tindakan dan status aktif; kartu ringkasan mengutamakan keputusan kerja hari ini, bukan metrik dekoratif; ikon menjelaskan tindakan tanpa menggantikan teks; tanpa animasi dekoratif.

## Yang sengaja dihindari

- Gradien, bayangan lembut berlapis, sudut sangat membulat
- Emoji, ilustrasi, ikon di setiap tombol (ikon hanya pada tindakan atau informasi yang perlu dipindai cepat)
- Halaman sambutan, sapaan "Selamat datang kembali", kartu statistik besar tanpa data
- Kartu di dalam kartu; pakai garis 1 px dan jarak
- Animasi dekoratif, *skeleton shimmer*; cukup tulisan "Memuat…"
- Bahasa promosi. Teks pendek, lugas, bahasa Indonesia sehari-hari

## Token warna

Semua pasangan teks/latar sudah dihitung rasio kontrasnya (≥ 4,5:1 untuk teks). Garis kontrol input ≥ 3:1. Letakkan di `src/app.css`.

```css
:root {
  --bg: #F5F3EE;       /* kertas */
  --surface: #FFFFFF;
  --ink: #1C1F23;
  --muted: #5A626B;
  --line: #D8D4CA;     /* pemisah dekoratif */
  --control: #868B92;  /* batas input & tombol sekunder */
  --accent: #0A5A8C;   /* tombol utama, tautan, fokus */
  --danger: #A32121;

  --pagi-bg: #F7DE94;  --pagi-ink: #3B2A00;
  --malam-bg: #1F2D4D; --malam-ink: #FFFFFF;
  --off-bg: #E9E6DE;   --off-ink: #5A626B;
  --absen-bg: #F0D9D5; --absen-ink: #5C1A12;   /* cuti, izin, sakit */
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #121518;  --surface: #1A1E22;
    --ink: #E9E7E2; --muted: #9AA3AD;
    --line: #2B3137; --control: #6B747E;
    --accent: #6DB3E0; --danger: #F08A84;

    --pagi-bg: #5C4710;  --pagi-ink: #F7DE94;
    --malam-bg: #2E4170; --malam-ink: #E8EEFF;
    --off-bg: #242A30;   --off-ink: #9AA3AD;
    --absen-bg: #5A2A24; --absen-ink: #F5D5D0;
  }
}
```

- Tombol utama: latar `--accent`, teks putih (terang) atau `--bg` (gelap).
- Tema mengikuti perangkat; tidak ada tombol ganti tema.
- **Warna tidak pernah jadi satu-satunya penanda.** Setiap sel memuat teks (`PAGI`, `MALAM`, `OFF`, `CUTI`, `IZIN`, `SAKIT`), sehingga terbaca untuk orang buta warna dan saat dicetak hitam-putih.

## Tipografi

- **IBM Plex Sans** (isi; 400 dan 600) dan **IBM Plex Mono** (tanggal, jam, angka; 400). Dipasang lokal lewat `@fontsource`, tanpa layanan font eksternal.
- Cadangan: `system-ui, sans-serif`.
- Ukuran dasar **16 px** (di bawah itu iPhone memperbesar layar saat mengetik). Tabel 15 px. Label chip 12 px huruf kapital, tebal 600.
- Angka: `font-variant-numeric: tabular-nums`.

```ts
// src/routes/+layout.svelte
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '../app.css';
```

## Tata letak

- Jarak: skala 4 / 8 / 12 / 16 / 24 / 32 px.
- Sudut mengikuti token `--r` (10 px), `--r-kecil` (8 px), dan `--r-pil` untuk status atau kontrol pilihan. Pemisah tetap garis 1 px, tanpa bayangan dekoratif.
- **Bilah atas:** "Jadwal Shift" di kiri; profil dan Menu di kanan. Bilah menempel dan menjadi satu-satunya elemen yang memakai blur.
- **Navigasi:** tampil di bawah bilah atas pada desktop dan berada dalam panel Menu pada HP. "Riwayat" dan "Kelola" hanya muncul untuk peran yang berhak.
- Area sentuh minimal 44 px tingginya di HP.
- Fokus keyboard: garis 2 px `--accent`, tidak pernah dihilangkan.
- `<html lang="id">`, `<meta name="theme-color">`, `@media print` untuk tampilan Tabel.

## Komponen

**Chip** menerima `status`, menampilkan teks dan warna dari token (`--pagi-bg`, dst.), memakai sudut pil, `padding: 2px 6px`, huruf kapital 12 px tebal 600. Di layar < 480 px dipakai singkatan P / M / O / C / I / S. Untuk ringkasan pribadi, chip dapat menampilkan kode dan label, misalnya `P PAGI`.

## Layar

**Masuk:** dua isian (Username, Sandi) dan satu tombol "Masuk". Tanpa logo besar, tanpa tautan "Daftar".

**Jadwal** (halaman utama):

```
Jadwal Shift                                      Rizki · Keluar
Jadwal   Tukar   Absen   Rekap   Riwayat   Kelola
─────────────────────────────────────────────────────────────────
Shift berikutnya: MALAM, hari ini 20:00 – 08:00

‹  November 2026  ›        [ Tabel | Kalender | Harian ]
Cari nama [__________]   Status [Semua ▾]   [ ] Hanya saya
─────────────────────────────────────────────────────────────────
Tanggal      AL      Rizki   Hartoyo  Ridho   Mamad   Luqman
12 Kamis     MALAM   MALAM   PAGI     PAGI    OFF     OFF
13 Jumat     MALAM   MALAM   PAGI     PAGI    OFF     OFF
14 Sabtu     OFF     OFF     MALAM    MALAM   PAGI    PAGI
Keterangan: PAGI 08:00–20:00 · MALAM 20:00–08:00 · OFF
```

Kolom Tanggal tetap `12 Kamis`. Tanggal lengkap di tampilan lain (dialog ubah, riwayat, rekap, filter) memakai `DD/MM/YYYY` lewat `tampilTanggal()`.

Tiga tampilan; pilihan terakhir diingat di perangkat:
1. **Tabel:** baris = tanggal, kolom = orang, meniru Sheets. Di web papan mengisi penuh lebar halaman; di HP menggulir mendatar. Kolom tanggal dan baris judul menempel saat digulir. Kolom milik sendiri bergaris atas 2 px `--accent`; baris hari ini berlatar penuh `--ini-bg` dengan batang kiri 3 px `--accent`. Tanpa pita baris bergantian. Di layar sempit sel memakai P / M / O.
2. **Kalender:** kisi bulanan; tiap sel memuat tanggal, status milik sendiri, dan jumlah orang ("P 2 · M 2"). Sel di bawah minimum diberi teks "Kurang". Ketuk sel membuka tampilan Harian untuk tanggal itu. Saringan "Hanya saya" menyembunyikan jumlah tim dan menyisakan jadwal sendiri.
3. **Harian:** satu tanggal; nama dikelompokkan PAGI, MALAM, OFF, lalu ABSEN. **Bawaan di HP.**

**Mode ubah** (admin/supervisor): ketuk sel → dialog "Ubah jadwal AL, 12 November": pilihan status, catatan, tombol **Simpan** dan **Kembalikan ke rotasi**.

**Tukar:** formulir (tanggal saya, dengan siapa, tanggal dia, alasan), daftar pengajuan beserta statusnya, antrean persetujuan untuk supervisor.

**Absen:** formulir cuti/izin/sakit dengan unggah bukti; antrean persetujuan; saran pengganti.

**Rekap:** tabel per orang per bulan (PAGI, MALAM, OFF, CUTI, IZIN, SAKIT, total jam) dengan tombol Excel dan PDF.

**Riwayat:** tabel perubahan (waktu, siapa, apa, sebelum → sesudah).

**Kelola** (admin): pengguna, grup dan anggota, pola, aturan, wewenang supervisor.

**Pemberitahuan:** berada di panel Menu; membuka daftar. Baris belum dibaca diberi batang kiri aksen dan teks "Belum dibaca"; ketuk baris menandai dibaca, ada juga "Tandai semua dibaca".

**Keadaan kosong dan galat:** satu kalimat biasa, misalnya "Belum ada pengajuan." atau "Gagal memuat jadwal. Coba lagi." dengan tombol "Coba lagi".

## Daftar periksa desain

- [ ] Kontras teks ≥ 4,5:1 di terang dan gelap
- [ ] Setiap status punya teks, bukan hanya warna
- [ ] Input 16 px; tidak ada zoom otomatis di iPhone
- [ ] Area sentuh ≥ 44 px di HP
- [ ] Fokus keyboard terlihat di semua kontrol
- [ ] Tabel tercetak terbaca hitam-putih
- [ ] Tidak ada elemen dari daftar "yang sengaja dihindari"
