# DATABASE

Ringkasan model data, fungsi, dan keamanan. **SQL lengkap ada di `panduan-pembuatan-jadwal-shift.md` bagian 5.2**; salin dari sana ke berkas migrasi. Berkas ini menjelaskan maksudnya dan memuat **perubahan yang harus diterapkan di atas SQL panduan**.

> SQL panduan ditulis dengan teliti dan rumus rotasinya sudah dicocokkan dengan data Sheets, tetapi **belum dijalankan di Postgres sungguhan**. Jalankan di proyek percobaan, lalu pastikan uji di `TESTING.md` lolos.

## 1. Perubahan atas panduan (wajib diterapkan)

Jawaban pemilik proyek setelah panduan ditulis. Bagian ini menang bila bertentangan dengan SQL panduan.

| # | Perubahan | Dampak |
|---|---|---|
| 1 | `aturan.bukti_wajib_untuk` bawaan menjadi `'sakit,izin'` (panduan: `'sakit'`) | Ubah baris seed di migrasi 4 |
| 2 | Tabel baru `wewenang_supervisor` (supervisor ↔ grup) | Migrasi 0007 (0006 dipakai untuk format tanggal pemberitahuan) |
| 3 | `proses_tukar` dan `proses_absen` hanya boleh dijalankan supervisor yang berwenang atas grup pemohon, atau admin | Ganti pengecekan `adalah_pengelola()` |
| 4 | Admin mengatur wewenang lewat halaman Kelola | UI Fase 2 |
| 5 | Username kembar dibedakan angka (`budi1`, `budi2`) | Tidak ada perubahan skema; regex username sudah mengizinkan |
| 6 | **Hak tabel harus diberikan eksplisit.** Proyek Supabase baru tidak lagi memberi hak bawaan ke `authenticated`/`service_role`; RLS saja tidak cukup dan semua akses ditolak "permission denied for table" | Migrasi 0005 (`grant`) |
| 7 | **Kolom token `auth.users` harus `''`, bukan `NULL`.** Akun yang dibuat lewat `insert into auth.users` gagal login ("Database error querying schema") bila `confirmation_token`, `recovery_token`, `email_change`, `email_change_token_new`, `email_change_token_current`, `phone_change`, `phone_change_token`, `reauthentication_token` bernilai NULL | `supabase/buat-akun.sql` mengisinya `''` |
| 8 | Isi pemberitahuan `notif_override` memakai `DD/MM/YYYY` (panduan: `DD-MM-YYYY`), seragam dengan `tampilTanggal()` | Migrasi 0006 |

Migrasi 0008 (`supabase/migrations/0008_wewenang_supervisor.sql`) menerapkan tabel, RLS, trigger riwayat, fungsi `berwenang_atas`, dan hak tabel. Migrasi 0007 dipakai untuk hak fungsi jadwal.

Draf migrasi 0008 (**sudah dibuat; belum diuji di produksi saat task ini dimulai**):

```sql
create table wewenang_supervisor (
  supervisor_id uuid not null references profiles (id) on delete cascade,
  grup_id smallint not null references grup_rotasi (id) on delete cascade,
  primary key (supervisor_id, grup_id)
);

alter table wewenang_supervisor enable row level security;
create policy baca on wewenang_supervisor for select to authenticated
  using (peran_saya() is not null);
create policy tulis on wewenang_supervisor for all to authenticated
  using (adalah_admin()) with check (adalah_admin());

create trigger riwayat_wewenang_supervisor
  after insert or update or delete on wewenang_supervisor
  for each row execute function catat_riwayat();

-- Admin selalu berwenang; supervisor berwenang bila memegang grup si karyawan hari ini.
create function berwenang_atas(p_karyawan uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(adalah_admin(), false) or exists (
    select 1
    from anggota_grup a
    join wewenang_supervisor w on w.grup_id = a.grup_id
    where a.profile_id = p_karyawan
      and w.supervisor_id = auth.uid()
      and peran_saya() = 'supervisor'
      and a.berlaku_dari <= hari_ini()
      and (a.berlaku_sampai is null or a.berlaku_sampai >= hari_ini())
  )
$$;

revoke execute on function berwenang_atas(uuid) from public, anon;
grant execute on function berwenang_atas(uuid) to authenticated;
```

Pada `proses_tukar`, ganti `if not adalah_pengelola() then raise exception 'Tidak berwenang'; end if;` dengan pengecekan `berwenang_atas(r.pemohon_id)` setelah baris pengajuan dibaca. Terapkan pola yang sama di `proses_absen` dengan `berwenang_atas(profile_id pengajuan)`.

Perubahan jadwal langsung (`shift_override` dengan sumber `manual`) tetap boleh oleh semua admin dan supervisor sesuai jawaban "keduanya". Lihat `DECISIONS.md` bila ingin membatasinya per grup.

## 2. Tipe enum

| Tipe | Nilai |
|---|---|
| `peran` | `admin`, `supervisor`, `karyawan` |
| `status_hari` | `pagi`, `malam`, `off`, `cuti`, `izin`, `sakit` |
| `status_pengajuan` | `menunggu`, `disetujui`, `ditolak`, `dibatalkan` |
| `jenis_absen` | `cuti`, `izin`, `sakit` |

## 3. Tabel

| Tabel | Fungsi | Catatan |
|---|---|---|
| `profiles` | Pengguna: username, nama, peran, `ikut_rotasi`, `aktif`, `wajib_ganti_sandi` | `id` = `auth.users.id`. Supervisor dan admin: `ikut_rotasi = false` |
| `pola_rotasi` | Urutan status berulang | Isi `urutan` hanya `pagi/malam/off`, panjang ≥ 2. Awal: "Standar 2-2-2" |
| `grup_rotasi` | Daftar grup | Awal: Grup A, B, C |
| `grup_periode` | Pola, tanggal acuan, offset, dan masa berlaku tiap grup | Satu grup boleh punya beberapa periode berurutan |
| `anggota_grup` | Siapa di grup mana, dengan masa berlaku | Pindah grup = tutup baris lama, buka baris baru |
| `shift_override` | **Hanya** penyimpangan dari rotasi | PK `(tanggal, profile_id)`. `sumber`: `manual`, `tukar`, `cuti`, `pengganti` |
| `aturan` | Pengaturan kunci–nilai | Lihat bagian 6 |
| `tukar_shift` | Pengajuan tukar | `disetujui_rekan` + `status` |
| `pengajuan_absen` | Cuti/izin/sakit | `bukti_path` di Storage; rentang aktif tidak boleh tumpang tindih per karyawan |
| `notifikasi` | Pemberitahuan dalam aplikasi | Pengguna hanya mengubah `dibaca_pada` |
| `riwayat_perubahan` | Log otomatis lewat trigger | Hanya dibaca pengelola |
| `wewenang_supervisor` | Supervisor ↔ grup (Fase 2) | Hanya admin yang menulis |

## 4. Data awal

Jalankan setelah pengguna dibuat (`seed-tim.sql`, panduan bagian 5.5):

| Grup | Anggota (username) | Offset | Status 12 Nov 2026 |
|---|---|---|---|
| Grup A | `al`, `rizki` | 0 | MALAM |
| Grup B | `hartoyo`, `ridho` | 4 | PAGI |
| Grup C | `mamad`, `luqman` | 2 | OFF |

Tanggal acuan semua grup: `2026-11-12`. Tabel `shift_override` mulai **kosong**; tidak ada penyimpangan manual di data Sheets.

Supervisor awal: `gultom`, `budi`, `aziz`, `ade`, `setiawan` (peran `supervisor`, `ikut_rotasi = false`). Akun dibuat lewat halaman Kelola → Pengguna. Admin pertama dibuat manual.

## 5. Fungsi

| Fungsi | Tujuan |
|---|---|
| `hari_ini()` | Tanggal Jakarta (server berjalan di UTC) |
| `peran_saya()`, `adalah_admin()`, `adalah_pengelola()` | Pembantu hak akses (`security definer`) |
| `jadwal_rentang(dari, sampai)` | Jadwal efektif per orang per hari: rotasi ditimpa override |
| `cakupan_harian(dari, sampai)` | Jumlah pagi/malam per hari dan penanda `kurang` |
| `rekap_bulanan(tahun, bulan)` | Hitungan per orang; shift malam dihitung pada tanggal mulainya |
| `catat_riwayat()` | Trigger riwayat di 8 tabel (tambahkan `wewenang_supervisor`) |
| `notif_override()` | Pemberitahuan ke orang yang jadwalnya berubah |
| `selesai_ganti_sandi()` | Menandai sandi pertama sudah diganti |
| `berwenang_atas(uuid)` | Wewenang supervisor atas seorang karyawan (Fase 2) |
| `ajukan_tukar`, `jawab_tukar`, `proses_tukar` | Alur tukar shift (Fase 2) |
| `ajukan_absen`, `proses_absen`, `saran_pengganti` | Alur absen (Fase 2) |

### Rumus rotasi

```
indeks = ((tanggal − tanggal_acuan + offset) mod n) + 1      -- n = panjang urutan pola
status = urutan[indeks]
```

Untuk pola standar (n = 6): indeks 0–1 malam, 2–3 off, 4–5 pagi. Modulus ganda `((x % n) + n) % n` dipakai agar hasil tidak negatif untuk tanggal sebelum acuan.

Akibat offset 0/4/2: setiap hari tepat satu grup berstatus tiap shift, sehingga selalu 2 orang MALAM dan 2 orang PAGI.

### Tukar shift (Fase 2)

- Satu pengajuan = pertukaran **status** dua orang pada `tanggal_1` dan opsional `tanggal_2`.
- Alur: pemohon → rekan menerima (`disetujui_rekan`) → supervisor berwenang menyetujui. Supervisor hanya melihat pengajuan yang sudah diterima rekan.
- Ditolak bila: status keduanya sama; salah satu sedang cuti/izin/sakit; tanggal sudah lewat; salah satu tidak punya jadwal pada tanggal itu.
- Karena hanya menukar status, jumlah orang per shift tidak berubah.
- Aturan lunak `malam_ke_pagi`: MALAM tanggal d lalu PAGI tanggal d+1 (jeda 0 jam). Nilai: `izinkan`, `peringatan`, `blokir`; bawaan `peringatan`.
- Pengajuan diproses sekali; proses ulang ditolak.

### Absen (Fase 2)

- Unggah bukti lebih dulu ke bucket `bukti` dengan nama `{profile_id}/{uuid}.{ext}` (JPEG, PNG, PDF; maks 5 MB).
- Bukti **wajib** untuk jenis di `aturan.bukti_wajib_untuk` (bawaan `sakit,izin`).
- Jika disetujui: buat `shift_override` per hari (status = jenis absen, sumber `cuti`). Jika ada pengganti: override untuk pengganti dengan status shift yang ditinggalkan (sumber `pengganti`).
- `saran_pengganti(tanggal, status)`: kandidat = orang `off` pada tanggal itu, tidak sedang absen, tidak menimbulkan MALAM→PAGI berurutan; urut dari paling sedikit shift kerja 30 hari terakhir, lalu yang paling lama tidak bekerja; tampilkan 5 teratas. Admin boleh memilih orang lain secara manual.

## 6. Aturan awal (`aturan`)

| Kunci | Nilai awal | Keterangan |
|---|---|---|
| `min_per_shift` | `2` | Minimal orang per shift |
| `durasi_shift_jam` | `12` | Untuk total jam di rekap |
| `jam_pagi_mulai` | `08:00` | |
| `jam_malam_mulai` | `20:00` | |
| `malam_ke_pagi` | `peringatan` | `izinkan` / `peringatan` / `blokir` |
| `maks_shift_berturut` | kosong | Kosong = tidak dibatasi |
| `bukti_wajib_untuk` | `sakit,izin` | Diubah dari panduan |

## 7. Keamanan (RLS)

- **Semua tabel** `enable row level security`.
- Baca: semua pengguna aktif, untuk `profiles`, `pola_rotasi`, `grup_rotasi`, `grup_periode`, `anggota_grup`, `shift_override`, `aturan`, `wewenang_supervisor`.
- Tulis: pengelola (admin + supervisor) untuk pola, grup, periode, anggota, override, aturan. Admin saja untuk `profiles` dan `wewenang_supervisor`.
- `tukar_shift`, `pengajuan_absen`: hanya dibaca langsung (pemilik, rekan, atau pengelola); penulisan lewat rpc.
- `riwayat_perubahan`: dibaca pengelola.
- `notifikasi`: milik sendiri; `revoke update` lalu `grant update (dibaca_pada)`.
- `anon`: tidak boleh apa pun (`revoke all` pada tabel dan fungsi).
- Bucket `bukti`: privat; baca oleh pemilik (folder = `auth.uid()`) dan pengelola; unggah hanya ke folder sendiri.

Aturan untuk tabel atau fungsi baru: RLS dan `revoke/grant` **sebelum** dipakai.

**Hak tabel wajib, bukan hanya RLS.** RLS menentukan baris; `grant` menentukan boleh atau tidak sama sekali. Proyek Supabase baru hanya memberi `TRUNCATE/REFERENCES/TRIGGER/MAINTAIN` secara bawaan, sehingga tanpa `grant` semua muncul sebagai "permission denied for table". Migrasi 0005 mengatur:

- `authenticated`: `select` semua tabel; `insert, update, delete` hanya `profiles`, `pola_rotasi`, `grup_rotasi`, `grup_periode`, `anggota_grup`, `shift_override`, `aturan`; `notifikasi` hanya kolom `dibaca_pada`; `usage, select` semua sequence.
- `service_role` (Edge Function saja): penuh.
- `anon`: tidak ada.
- `alter default privileges` mengikuti pola yang sama untuk tabel baru.

Pemeriksaan tabel tanpa RLS (harus 0 baris):

```sql
select relname
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
```

## 8. Data sensitif

Surat dokter adalah **data kesehatan**. Bucket privat, akses hanya pemilik dan pengelola. Kebijakan lama simpan belum ditentukan (`DECISIONS.md`); tetapkan sebelum dipakai sungguhan.

## 9. Perubahan lanjutan

- **Migrasi `0015_sub_peran.sql`:** Menambahkan kolom `profiles.sub_peran` (`text`, boleh `null`).
- **Migrasi `0016_perbaiki_proses_absen_dan_realtime.sql`:** Perbaikan cast enum di `proses_absen` serta mengaktifkan Realtime untuk `shift_override`, `anggota_grup`, `grup_periode`, `tukar_shift`, `pengajuan_absen`.
- **Migrasi `0017_lengkapi_notifikasi.sql`:** Melengkapi notifikasi alur tukar shift dan pengajuan absen.
- **Migrasi `0018_peran_sub_peran_dinamis.sql`:** Menambahkan tabel `peran_pilihan` dan `sub_peran_pilihan` beserta RPC `tambah_peran`, `hapus_peran`, `tambah_sub_peran`, `hapus_sub_peran` (khusus admin).
- **Migrasi `0019_sinkron_absen_dan_override.sql` & `0020_detail_aktor_absen_dan_tukar.sql`:** Sinkronisasi otomatis `pengajuan_absen` dan tugas pengganti apabila `shift_override` diubah manual atau dikembalikan ke rotasi, serta pencatatan aktor pemroses.
- **Migrasi `0021_notif_tautan_jadwal.sql`:** Mengisi kolom `notifikasi.tautan` dengan `/jadwal?t=YYYY-MM&d=YYYY-MM-DD` saat `shift_override` berubah.
- **Migrasi `0022_perbaiki_ganti_sandi.sql`:** Memperketat `selesai_ganti_sandi()` agar hanya mengubah baris yang memang memiliki `wajib_ganti_sandi = true`.
- **Migrasi `0023_profil_pengguna.sql`:** Menambahkan RPC `perbarui_profil(p_nama, p_username)` dan `catat_ubah_sandi()` untuk edit profil mandiri semua peran dengan pencatatan ke `riwayat_perubahan` dan notifikasi detail perubahan ke semua admin aktif (`/riwayat?tabel=profiles`).
- **Migrasi `0026_hapus_kelola_peran.sql`:** Menghapus tabel `peran_pilihan` dan RPC `tambah_peran`/`hapus_peran`. Dialog Kelola peran dihapus karena peran tambahan tidak pernah bisa dipakai (`profiles.peran` tetap enum tiga nilai). Pilihan peran di UI memakai daftar tetap `PERAN`; `sub_peran_pilihan` tidak berubah.
- **Migrasi `0027_tukar_sub_peran_sama.sql`:** `ajukan_tukar` kini menolak rekan yang `sub_peran`-nya berbeda (`is distinct from`), sehingga sub peran kosong hanya bertukar dengan yang kosong. Daftar rekan di halaman Tukar menyaring dengan aturan yang sama.
