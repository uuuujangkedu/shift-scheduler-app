# TESTING

Semua uji SQL dijalankan di SQL Editor Supabase (proyek percobaan lebih dulu). Uji dengan peran yang sesuai: karyawan biasa, supervisor, admin, dan tanpa login.

## 1. Uji akurasi jadwal (wajib)

Jadwal aplikasi harus identik dengan Sheets untuk seluruh 50 hari (12 Nov – 31 Des 2026).

- Jalankan `supabase/uji-akurasi.sql` (isi lengkap di panduan 5.5). Kode tiap baris = status AL, Hartoyo, Mamad (M = malam, P = pagi, O = off).
- **Hasil yang benar: 0 baris.**
- Pola kode tiap 6 hari: `MPO, MPO, OMP, OMP, POM, POM`, mulai 12 November.

Pemeriksaan tangan: 12 Nov 2026 → AL malam, Hartoyo pagi, Mamad off; 14 Nov → AL off, Hartoyo malam, Mamad pagi.

## 2. Uji cakupan

| Uji | Hasil yang benar |
|---|---|
| `select * from cakupan_harian('2026-11-12', '2026-12-31') where kurang;` | 0 baris (selalu 2 orang tiap shift) |
| Tambah override AL → `sakit` pada 20 Nov | `jadwal_rentang` tanggal itu berubah; `cakupan_harian` menandai `kurang = true` |
| Hapus override tadi | Kembali normal; `kurang = false` |

## 3. Uji keamanan

| Uji | Hasil yang benar |
|---|---|
| Karyawan biasa `insert` ke `shift_override` lewat konsol browser | Ditolak |
| Karyawan biasa menulis ke tabel mana pun | Ditolak |
| `rpc('jadwal_rentang')` tanpa login | Ditolak |
| Karyawan `update` kolom selain `dibaca_pada` di `notifikasi` | Ditolak |
| Karyawan membaca notifikasi orang lain | 0 baris |
| Pendaftaran publik (`signUp`) | Ditolak |
| Edge Function `admin-buat-user` oleh non-admin / tanpa login | 403 / 401 |
| Pengguna `aktif = false` mencoba masuk | Ditolak |
| Karyawan membuka berkas bukti milik orang lain | Ditolak |
| Karyawan mengunggah ke folder orang lain di bucket `bukti` | Ditolak |
| Pemeriksaan tabel tanpa RLS | 0 baris |
| Cari teks `service_role` di folder `build/` | Tidak ditemukan |
| Cari kunci rahasia di repo dan riwayat Git | Tidak ditemukan |

## 4. Uji tanggal (unit)

Untuk `src/lib/tanggal.ts`:

| Masukan | Hasil |
|---|---|
| `tambahHari('2026-12-31', 1)` | `2027-01-01` |
| `tambahHari('2026-11-30', 1)` | `2026-12-01` |
| `tambahHari('2026-11-12', -1)` | `2026-11-11` |
| `labelTanggal('2026-11-12')` | `12 Kamis` |
| `labelTanggal('2026-12-01')` | `1 Selasa` |
| `akhirBulan(2026, 11)` | `2026-11-30` |
| `akhirBulan(2026, 12)` | `2026-12-31` |
| `tampilTanggal('2026-11-12')` | `12/11/2026` |
| `hariIni()` pada 00:30 WIB | tanggal WIB, bukan tanggal UTC hari sebelumnya |

Uji `hariIni()` penting: server dan sebagian perangkat memakai UTC, sedangkan jadwal memakai Jakarta.

## 5. Uji tukar shift (Fase 2 — selesai)

Uji browser production dikonfirmasi lulus oleh pemilik. Navigasi menampilkan `Ajukan Tukar` untuk karyawan dan `Persetujuan Tukar` untuk admin/supervisor; form pengajuan hanya tampil untuk karyawan.



| Kasus | Hasil yang benar |
|---|---|
| Tukar sah (pemohon malam, rekan off) | Status keduanya bertukar |
| Status keduanya sama | Ditolak |
| Salah satu sedang cuti/izin/sakit | Ditolak |
| Tanggal sudah lewat (`hari_ini()`) | Ditolak |
| Rekan belum menyetujui | Supervisor tidak bisa menyetujui |
| Pemohon membatalkan pengajuan berstatus menunggu | Status menjadi dibatalkan; pemohon lain tidak dapat membatalkan |
| Diproses dua kali | Kedua kali ditolak |
| Dijalankan oleh karyawan | Ditolak |
| Dijalankan supervisor yang **tidak** berwenang atas grup pemohon | Ditolak |
| Dijalankan supervisor berwenang / admin | Berhasil |
| `cakupan_harian` sebelum dan sesudah tukar | Identik |
| MALAM d lalu PAGI d+1 dengan `malam_ke_pagi = peringatan` | Berhasil dengan peringatan |
| Sama, dengan `blokir` | Ditolak |

## 6. Uji absen (Fase 2)

Implementasi awal tersedia. Migrasi `0014_perketat_absen.sql` menambah validasi server untuk bukti, overlap tanggal, akses saran pengganti, dan kelayakan pengganti. Fitur belum dianggap lulus sebelum uji production berikut selesai: bukti wajib untuk sakit/izin, upload hanya ke folder sendiri, file privat, pengajuan karyawan, persetujuan supervisor berwenang/admin, penolakan supervisor tanpa wewenang, override pengganti, notifikasi, pemrosesan ganda, serta pengajuan tanggal bertabrakan ditolak.



| Kasus | Hasil yang benar |
|---|---|
| Sakit tanpa bukti | Ditolak |
| Izin tanpa bukti | Ditolak |
| Cuti tanpa bukti | Diterima (bukan jenis wajib bukti) |
| Disetujui, tanpa pengganti | Override per hari dengan sumber `cuti`; `cakupan_harian` menandai kurang |
| Disetujui dengan pengganti | Override pengganti sumber `pengganti`; cakupan terjaga |
| `saran_pengganti` | Hanya yang `off`, tidak absen, tidak menimbulkan MALAM→PAGI; maksimal 5 |
| Berkas bukan JPEG/PNG/PDF atau > 5 MB | Ditolak |

## 7. Uji rekap (Fase 2)

- `rekap_bulanan(2026, 11)` dan `(2026, 12)` dibandingkan dengan hitungan manual untuk satu orang per grup.
- Total jam = (jumlah pagi + jumlah malam) × 12.
- Shift malam dihitung pada tanggal mulainya.

## 8. Uji manual antarmuka

Dua HP (Android dan iPhone bila ada) dan satu komputer.

- [ ] Login, keluar, ganti sandi pertama
- [ ] Kelola Pengguna: edit, nonaktifkan/aktifkan, reset sandi, guard admin terakhir, saran username kembar
- [x] Tiga tampilan jadwal; pilihan diingat setelah muat ulang
- [ ] Admin/supervisor: ketuk sel Tabel atau nama Harian → dialog "Ubah jadwal"; karyawan biasa tidak bisa membukanya
- [ ] Simpan ubah mengubah sel itu; "Kembalikan ke rotasi" mengembalikannya
- [ ] Karyawan yang jadwalnya diubah menerima pemberitahuan "Jadwal berubah"
- [ ] Kelola → Grup: tambah anggota ke grup → orang muncul di jadwal; keluarkan → hilang (jadwal lampau tetap utuh)
- [ ] Muat ulang pada alamat dalam (mis. `/rekap`) tidak menghasilkan 404
- [ ] Gulir Tabel: kolom tanggal dan baris judul menempel
- [ ] Tidak ada zoom otomatis saat mengetik di iPhone
- [ ] Banner "Shift berikutnya" benar
- [ ] Mode terang dan gelap terbaca; teks terbaca di bawah sinar matahari
- [x] Cetak Tabel hitam-putih tetap terbaca
- [ ] Pemberitahuan masuk tanpa refresh
- [ ] Keadaan kosong dan galat menampilkan kalimat biasa dengan "Coba lagi"
- [ ] Navigasi keyboard: fokus selalu terlihat

## 9. Kapan menjalankan apa

| Setelah langkah | Jalankan |
|---|---|
| Migrasi | Bagian 3 (pemeriksaan RLS), bagian 1 setelah seed |
| Edge Function | Bagian 3 (401/403) |
| Seed grup | Bagian 1 dan 2 |
| Tiap perubahan UI | Bagian 8 yang terkait |
| Perubahan `tanggal.ts` | Bagian 4 |
| Sebelum rilis | Semua bagian untuk fase yang dirilis |
