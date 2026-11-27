# Jadwal Shift

Aplikasi web jadwal shift untuk tim kerja bergilir. Dibuka lewat browser HP atau komputer, login dengan username, jadwal terlihat langsung tanpa membuka Google Sheets.

## Fitur

**Fase 1 (MVP)**
- Jadwal minggu berjalan publik di halaman utama (`/`) tanpa login
- Login username dan sandi, ganti sandi saat masuk pertama, batas idle 7 hari
- Jadwal dalam tiga tampilan: Tabel, Kalender, Harian (responsif mobile & desktop)
- Pencarian nama, filter status, "Hanya saya", banner "Shift berikutnya"
- Admin dan supervisor dapat mengubah satu sel jadwal (ditandai highlight override) dan mengembalikannya ke rotasi
- Kelola pengguna (buat, edit profil & username, aktif/nonaktif, reset sandi, hapus permanen), grup, anggota, dan aturan (admin)
- Pemberitahuan di dalam aplikasi (Realtime, badge warna per jenis, tautan langsung ke tanggal/halaman terkait)

**Fase 2 & Penyempurnaan**
- Tukar shift (pilih tanggal dulu → tampil rekan dengan shift berlawanan) dengan persetujuan rekan dan supervisor terkait
- Cuti, izin, sakit dengan unggah bukti dan saran pengganti, serta sinkronisasi otomatis bila jadwal diubah manual
- Pengaturan wewenang supervisor per grup, serta peran & sub-peran dinamis
- Halaman **Profil** mandiri untuk semua peran (ubah nama, username login, dan sandi) dengan audit perubahan ke admin
- Rekap bulanan, ekspor Excel dan PDF, riwayat perubahan, cadangan data
- Tombol tema terang/gelap, sapaan di navbar, dialog konfirmasi pada aksi penting

## Tumpukan

SvelteKit (SPA) · TypeScript · CSS biasa · Supabase (Auth, Postgres, Storage, Realtime, Edge Function) · ExcelJS · jsPDF

## Memulai

Prasyarat: Node.js LTS, Git, akun Supabase, repo GitHub privat.

```powershell
git clone <url-repo>
cd jadwal-shift
npm install
copy .env.example .env      # lalu isi nilainya
npm run dev
```

Isi `.env`:

```
PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
PUBLIC_SUPABASE_ANON_KEY=kunci-publik-dari-settings-api
PUBLIC_EMAIL_DOMAIN=jadwal.domainmu.com
```

Jangan pernah memasukkan kunci `service_role` ke `.env` frontend.

Penyiapan Supabase, migrasi, dan Edge Function dijelaskan di `DEPLOYMENT.md` dan `TASKS.md`.

## Dokumen

| Berkas | Isi |
|---|---|
| `AGENTS.md` | Aturan untuk AI agent |
| `PRD.md` | Kebutuhan produk |
| `ARCHITECTURE.md` | Arsitektur dan struktur repo |
| `DATABASE.md` | Skema, fungsi, keamanan |
| `DESIGN.md` | Desain visual |
| `TASKS.md` | Urutan pengerjaan |
| `TESTING.md` | Rencana uji |
| `DEPLOYMENT.md` | Rilis dan operasional |
| `DECISIONS.md` | Keputusan dan pertanyaan terbuka |

## Catatan

Data karyawan dan bukti kesehatan tersimpan di layanan cloud pihak ketiga. Dapatkan persetujuan atasan atau HRD sebelum dipakai sungguhan.
