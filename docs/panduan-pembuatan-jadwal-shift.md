# Panduan Pembuatan Aplikasi Jadwal Shift

Panduan langkah demi langkah untuk membangun aplikasi jadwal shift, berdasarkan jawaban pada `jadwal-shift-spesifikasi.md` dan data nyata di Google Sheets (tab **SHIFT**).

**Dokumen ini menggantikan bagian 3–9 pada spesifikasi sebelumnya.** Perubahan yang disengaja:

| Sebelumnya | Sekarang | Alasan |
|---|---|---|
| Tailwind CSS | CSS biasa dengan token warna | Komponen sedikit, kontrol penuh atas tampilan, tidak terlihat seperti template. |
| SheetJS | ExcelJS | Lebih mudah dipasang dan dirawat lewat npm, mendukung warna sel. |
| Offset grup 0, 2, 4 (contoh) | Offset nyata 0, 4, 2 (lihat bagian 1) | Sudah dicocokkan dengan data Sheets. |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY` | SvelteKit hanya membaca variabel berawalan `PUBLIC_` di sisi browser. |
| PWA di MVP | PWA ditunda ke Fase 2 | Prioritasmu: mudah diakses, lancar, mudah dipahami. Web responsif sudah cukup dulu. |

Tanda **✱** berarti asumsi saya yang belum kamu jawab. Daftar lengkapnya ada di bagian 9.

---

## 1. Temuan dari Google Sheets

Sumber: tab **SHIFT** (baris 1–40 berisi data, baris 41–120 kosong). Isi tab lain di file itu tidak dibuka.

**Struktur**
- Dua blok berdampingan: kolom A–G (November) dan I–O (Desember). Tiap blok: kolom `HARI`, lalu 6 nama.
- Label tanggal berbentuk `12 Kamis`, `1 Selasa`. **Tidak ada tahun.** Tahun 2026 saya simpulkan dari nama hari (12 Nov 2026 memang Kamis, 1 Des 2026 memang Selasa).
- Data mencakup **12 November – 31 Desember 2026** (50 hari).
- Isi sel: `MALAM`, `PAGI`, `OFF`.

**Pola (sudah diverifikasi: 50 hari × 3 grup, 0 selisih)**

Siklus 6 hari: `MALAM, MALAM, OFF, OFF, PAGI, PAGI`, lalu mengulang.

| Grup | Anggota | Offset | Status pada 12 Nov 2026 |
|---|---|---|---|
| A | AL, Rizki | 0 | MALAM |
| B | Hartoyo, Ridho | 4 | PAGI |
| C | Mamad, Luqman | 2 | OFF |

Dengan tanggal acuan **12 Nov 2026**, rumusnya:

```
indeks = ((tanggal - tanggal_acuan + offset) mod 6)     -- hasil selalu 0..5
0, 1 → MALAM      2, 3 → OFF      4, 5 → PAGI
```

Akibatnya, setiap hari tepat satu grup di tiap status, jadi **selalu 2 orang MALAM dan 2 orang PAGI**, sesuai syarat minimal 2 per shift.

**Konsekuensi untuk impor:** karena seluruh isi Sheets mengikuti rumus, kita **tidak perlu mengimpor 50 baris**. Cukup menanam aturan (grup, offset, tanggal acuan), lalu **membuktikan** hasilnya identik dengan Sheets lewat uji di bagian 5.5. Tidak ada penyimpangan manual di data ini, jadi tabel `shift_override` mulai kosong.

**Hal yang perlu dikonfirmasi** (juga di bagian 9)
- Baris header memuat nama lain tanpa data jadwal: `Ergin, Danang, Ageng` dan `TRI, Luqman, Nur`. Nama `Luqman` muncul dua kali. Ada juga karakter `c` yang tersasar di salah satu sel.
- Tidak ada data sebelum 12 November 2026.

---

## 2. Keputusan yang Dikunci

| Hal | Keputusan | Sumber |
|---|---|---|
| Pengguna | ±20 orang | Jawaban 1 |
| Login | **Username** + sandi (tidak semua punya email) | Jawaban 3 |
| Peran | `admin` (1 orang), `supervisor`, `karyawan` | Jawaban 2, 4 |
| Visibilitas | Semua orang bisa melihat jadwal semua orang | Jawaban 5 |
| Jam shift | PAGI 08:00–20:00, MALAM 20:00–08:00 (hari berikutnya) | Jawaban 6 |
| Pola | 2 malam, 2 off, 2 pagi; hanya untuk karyawan | Jawaban 7 |
| Ukuran grup | Tidak selalu 2 orang | Jawaban 8 |
| Minimal per shift | 2 orang | Jawaban 9 |
| Hari libur nasional | Tetap bekerja; supervisor yang memutuskan | Jawaban 11 |
| Perubahan pola | Supervisor dan kesepakatan antar karyawan | Jawaban 12 |
| Tukar shift | Diajukan karyawan, **wajib disetujui** | Jawaban 13 |
| Pengganti | Disarankan sistem, bisa dipilih manual oleh admin | Jawaban 16 |
| Bukti (surat dokter) | Perlu diunggah | Jawaban 17 |
| Notifikasi | Di dalam aplikasi saja, untuk semua kejadian | Jawaban 21, 22 |
| Tampilan jadwal | Beberapa pilihan tampilan | Jawaban 23 |
| Ekspor | Excel dan PDF, untuk atasan dan HRD | Jawaban 24 |
| Hosting | Shared hosting untuk frontend, domain sudah ada | Jawaban 26, 27 |
| Backend | Sepenuhnya Supabase | Percakapan |
| Platform | Web responsif dulu | Jawaban 29 |

**Matriks hak akses** (✱ = asumsi)

| Aksi | Karyawan | Supervisor | Admin |
|---|---|---|---|
| Lihat jadwal semua orang | ya | ya | ya |
| Ajukan tukar shift / absen | ya (yang ikut rotasi) | – | – |
| Setujui tukar shift / absen | – | ya | ya ✱ |
| Ubah jadwal langsung | – | ya ✱ | ya |
| Ubah pola, grup, aturan | – | ya | ya |
| Kelola pengguna (buat, reset sandi, nonaktifkan) | – | – | ya |
| Lihat riwayat perubahan | – | ya | ya |
| Lihat bukti sakit/izin | pemilik | ya | ya |

---

## 3. Desain

### 3.1 Arah
Tampilan seperti **papan jadwal cetak di ruang kontrol**: kertas hangat, tinta gelap, satu warna aksen, tabel yang padat dan mudah dipindai. Isi lebih penting dari hiasan. Tujuannya satu: orang membuka tautan, langsung melihat shift-nya, selesai.

### 3.2 Yang sengaja dihindari
- Gradien, efek kaca, bayangan lembut berlapis, sudut sangat membulat.
- Emoji, ilustrasi, ikon di setiap tombol. Teks cukup; ikon hanya bila tanpa ikon justru membingungkan.
- Halaman sambutan, sapaan "Selamat datang kembali", kartu statistik besar tanpa data.
- Kartu di dalam kartu. Pakai garis 1 px dan jarak, bukan bingkai bertumpuk.
- Animasi dekoratif, *skeleton shimmer*. Cukup tulisan "Memuat…".
- Bahasa promosi. Semua teks pendek, lugas, bahasa Indonesia sehari-hari: "Tukar shift", "Ajukan", "Simpan".

Uji cepat tiap elemen: *apakah ini membantu orang membaca atau mengubah jadwal?* Kalau tidak, buang.

### 3.3 Token warna
Semua pasangan teks/latar sudah dihitung rasio kontrasnya (≥ 4,5:1 untuk teks). Garis kontrol input ≥ 3:1.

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

Tombol utama: latar `--accent`, teks putih (terang) atau `--bg` (gelap). Tema mengikuti pengaturan perangkat; tidak perlu tombol ganti tema.

**Warna tidak pernah jadi satu-satunya penanda.** Setiap sel selalu memuat teks (`PAGI`, `MALAM`, `OFF`, `CUTI`, `IZIN`, `SAKIT`), jadi tetap terbaca untuk orang buta warna dan saat dicetak hitam-putih.

### 3.4 Tipografi
- **IBM Plex Sans** (isi, 400 dan 600) dan **IBM Plex Mono** (tanggal, jam, angka, 400). Keduanya gratis (SIL OFL), dipasang lokal lewat `@fontsource` sehingga tidak bergantung pada layanan font eksternal.
- Cadangan: `system-ui, sans-serif`.
- Ukuran dasar **16 px** (di bawah itu, iPhone memperbesar layar saat mengetik di input). Tabel 15 px. Label chip 12 px huruf kapital, tebal 600.
- Angka pakai `font-variant-numeric: tabular-nums` agar kolom tanggal rata.

### 3.5 Tata letak
- Jarak: skala 4 / 8 / 12 / 16 / 24 / 32 px. Sudut maksimal **4 px**. Pemisah: garis 1 px, tanpa bayangan.
- **Bilah atas:** nama aplikasi ("Jadwal Shift") di kiri; nama pengguna dan "Keluar" di kanan.
- **Navigasi:** teks saja. Desktop: tab di bawah bilah atas. HP: bilah bawah dengan teks (Jadwal, Tukar, Absen, Rekap, Lainnya). Item "Riwayat" dan "Kelola" hanya muncul untuk peran yang berhak.
- Area sentuh minimal 44 px tingginya di HP.
- Fokus keyboard: garis 2 px berwarna `--accent`, tidak pernah dihilangkan.
- `<html lang="id">`, `<meta name="theme-color">`, dan gaya cetak (`@media print`) untuk tampilan Tabel.

### 3.6 Layar

**Masuk**: dua kolom isian (Username, Sandi), satu tombol "Masuk". Tanpa logo besar, tanpa tautan "Daftar" (pendaftaran dimatikan).

**Jadwal** (halaman utama)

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
...
Keterangan: PAGI 08:00–20:00 · MALAM 20:00–08:00 · OFF
```

Tiga pilihan tampilan, pilihan terakhir diingat di perangkat:
1. **Tabel**: baris = tanggal, kolom = orang, meniru Sheets yang sudah familiar. Kolom tanggal dan baris judul menempel saat digulir. Kolom milik sendiri diberi garis atas 2 px `--accent`; baris hari ini diberi batang kiri 3 px `--accent`. Di layar sempit, sel memakai singkatan P / M / O.
2. **Kalender**: kisi bulanan; tiap sel menampilkan tanggal, status milik sendiri, dan jumlah orang ("P 2 · M 2"). Sel dengan jumlah di bawah minimum diberi tanda teks "Kurang". Ketuk sel membuka tampilan Harian untuk tanggal itu.
3. **Harian**: satu tanggal; daftar nama dikelompokkan PAGI, MALAM, OFF, lalu ABSEN. **Bawaan di HP.**

Banner "Shift berikutnya" dihitung di sisi browser dari data bulan berjalan. Ini satu-satunya "pengingat sebelum shift" dan hanya terlihat saat aplikasi dibuka (tidak ada notifikasi dorong).

**Mode ubah** (admin/supervisor): ketuk sel → dialog "Ubah jadwal AL, 12 November": pilihan status, catatan, tombol **Simpan** dan **Kembalikan ke rotasi**.

**Tukar**: formulir (tanggal saya, dengan siapa, tanggal dia, alasan), daftar pengajuan beserta statusnya, dan antrean persetujuan untuk supervisor.

**Absen**: formulir cuti/izin/sakit dengan unggah bukti; antrean persetujuan; saran pengganti.

**Rekap**: tabel per orang per bulan (PAGI, MALAM, OFF, CUTI, IZIN, SAKIT, total jam) dengan tombol Excel dan PDF.

**Riwayat**: tabel perubahan (waktu, siapa, apa, sebelum → sesudah).

**Kelola** (admin): pengguna, grup dan anggota, pola, aturan.

**Notifikasi**: tulisan "Pemberitahuan (3)" di bilah atas; membuka daftar. Tanpa ikon lonceng.

**Keadaan kosong dan galat**: satu kalimat biasa, misalnya "Belum ada pengajuan." atau "Gagal memuat jadwal. Coba lagi." dengan tombol "Coba lagi".

---

## 4. Arsitektur dan Struktur Repo

```
Browser / HP
   │ HTTPS
   ▼
Shared hosting ── file statis (SvelteKit, mode SPA)
   │ supabase-js (kunci publik + token login)
   ▼
Supabase (region Singapore)
 ├─ Auth             login username → email sintetis, peran di tabel profiles
 ├─ Postgres + RLS   data, aturan akses
 ├─ Fungsi + trigger jadwal, validasi, rekap, riwayat, notifikasi
 ├─ Storage          bucket privat "bukti"
 ├─ Realtime         notifikasi masuk tanpa refresh
 └─ Edge Function    admin-buat-user (satu-satunya yang memakai service_role)
```

```
jadwal-shift/
  supabase/
    migrations/         0001 skema, 0002 fungsi, 0003 keamanan, 0004 seed aturan
    functions/admin-buat-user/index.ts
    seed-tim.sql        grup & anggota (dijalankan manual)
    uji-akurasi.sql     pencocokan dengan Sheets
  src/
    app.html            (lang="id")
    app.css             token warna, tipografi, gaya dasar
    lib/
      supabase.ts
      tanggal.ts        semua hitung tanggal (zona Asia/Jakarta)
      jadwal.ts         ambil dan susun data jadwal
      komponen/         Chip.svelte, TabelJadwal.svelte, KalenderJadwal.svelte, HarianJadwal.svelte, DialogUbah.svelte
      ekspor/           excel.ts, pdf.ts
    routes/
      +layout.ts        ssr = false
      masuk/+page.svelte
      (app)/+layout.svelte      penjaga login, bilah atas, navigasi
      (app)/+page.svelte        Jadwal
      (app)/tukar/  absen/  rekap/  riwayat/  kelola/
  static/.htaccess
  .env.example
```

---

## 5. Langkah Pembuatan (Fase 1 / MVP)

Perintah ditulis untuk Windows PowerShell. Supabase CLI dijalankan lewat `npx` (tidak perlu instal global). Menjalankan Supabase **lokal** butuh Docker Desktop; tidak wajib. Alur di bawah memakai proyek Supabase di cloud.

### 5.1 Persiapan
1. Buat akun Supabase, lalu proyek baru dengan region **Southeast Asia (Singapore)**. Catat *Project URL*, kunci publik (anon/publishable) dari Settings → API, dan *project ref*.
2. Buat repo GitHub **privat**.
3. Pasang Node.js versi LTS dan Git.
4. Di Authentication → Settings:
   - Matikan **Allow new users to sign up** (wajib).
   - Matikan **Confirm email**.
   - Naikkan panjang sandi minimal menjadi 8.
   - Isi *Site URL* dengan alamat aplikasi.
5. Putuskan satu domain sintetis untuk email login, misalnya `jadwal.domainmu.com`. Tidak ada email yang pernah dikirim ke alamat ini. Uji dengan **satu** pengguna dulu; jika Supabase menolak formatnya, ganti domain.

```powershell
npx sv create jadwal-shift          # SvelteKit minimal, TypeScript, tanpa Tailwind
cd jadwal-shift
npm i @supabase/supabase-js @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono
npm i -D @sveltejs/adapter-static
npx supabase init
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
```

Buat berkas migrasi dengan `npx supabase migration new skema` (dan `fungsi`, `keamanan`, `seed_aturan`) lalu isi dengan SQL di bawah. Terapkan dengan `npx supabase db push`.

> **Catatan jujur:** SQL di bawah ditulis dengan teliti dan rumus rotasinya sudah dicocokkan dengan data Sheets, tetapi **belum dijalankan di Postgres sungguhan**. Jalankan di proyek percobaan dulu dan pastikan uji di bagian 5.5 lolos sebelum dipakai tim.

### 5.2 Database

**Migrasi 1, skema**

```sql
create type peran as enum ('admin', 'supervisor', 'karyawan');
create type status_hari as enum ('pagi', 'malam', 'off', 'cuti', 'izin', 'sakit');
create type status_pengajuan as enum ('menunggu', 'disetujui', 'ditolak', 'dibatalkan');
create type jenis_absen as enum ('cuti', 'izin', 'sakit');

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._-]{2,32}$'),
  nama text not null,
  peran peran not null default 'karyawan',
  ikut_rotasi boolean not null default true,
  aktif boolean not null default true,
  wajib_ganti_sandi boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

create table pola_rotasi (
  id smallint generated always as identity primary key,
  nama text not null unique,
  urutan status_hari[] not null
    check (cardinality(urutan) >= 2
           and urutan <@ array['pagi', 'malam', 'off']::status_hari[])
);

create table grup_rotasi (
  id smallint generated always as identity primary key,
  nama text not null unique
);

-- Satu grup bisa punya beberapa periode (mis. pola atau offset berganti di tengah jalan).
create table grup_periode (
  id int generated always as identity primary key,
  grup_id smallint not null references grup_rotasi (id),
  pola_id smallint not null references pola_rotasi (id),
  tanggal_acuan date not null,
  offset_hari smallint not null default 0,
  berlaku_dari date not null,
  berlaku_sampai date,
  check (berlaku_sampai is null or berlaku_sampai >= berlaku_dari),
  unique (grup_id, berlaku_dari)
);

create table anggota_grup (
  id int generated always as identity primary key,
  profile_id uuid not null references profiles (id),
  grup_id smallint not null references grup_rotasi (id),
  berlaku_dari date not null,
  berlaku_sampai date,
  check (berlaku_sampai is null or berlaku_sampai >= berlaku_dari)
);
create index on anggota_grup (profile_id, berlaku_dari);
create index on anggota_grup (grup_id);

-- Hanya penyimpangan dari rotasi. Satu baris per orang per tanggal.
create table shift_override (
  tanggal date not null,
  profile_id uuid not null references profiles (id),
  status status_hari not null,
  sumber text not null check (sumber in ('manual', 'tukar', 'cuti', 'pengganti')),
  referensi_id bigint,
  catatan text,
  dibuat_oleh uuid references profiles (id),
  dibuat_pada timestamptz not null default now(),
  primary key (tanggal, profile_id)
);
create index on shift_override (profile_id, tanggal);

create table aturan (
  kunci text primary key,
  nilai text,
  keterangan text
);

create table tukar_shift (
  id bigint generated always as identity primary key,
  pemohon_id uuid not null references profiles (id),
  rekan_id uuid not null references profiles (id),
  tanggal_1 date not null,
  tanggal_2 date,
  alasan text,
  disetujui_rekan boolean not null default false,
  status status_pengajuan not null default 'menunggu',
  diproses_oleh uuid references profiles (id),
  diproses_pada timestamptz,
  catatan_proses text,
  dibuat_pada timestamptz not null default now(),
  check (pemohon_id <> rekan_id),
  check (tanggal_2 is null or tanggal_2 <> tanggal_1)
);

create table pengajuan_absen (
  id bigint generated always as identity primary key,
  profile_id uuid not null references profiles (id),
  jenis jenis_absen not null,
  tanggal_mulai date not null,
  tanggal_selesai date not null,
  alasan text,
  bukti_path text,                              -- path di Storage: {profile_id}/{berkas}
  pengganti_id uuid references profiles (id),
  status status_pengajuan not null default 'menunggu',
  diproses_oleh uuid references profiles (id),
  diproses_pada timestamptz,
  catatan_proses text,
  dibuat_pada timestamptz not null default now(),
  check (tanggal_selesai >= tanggal_mulai)
);

create table notifikasi (
  id bigint generated always as identity primary key,
  penerima_id uuid not null references profiles (id) on delete cascade,
  jenis text not null,
  judul text not null,
  isi text,
  tautan text,
  dibaca_pada timestamptz,
  dibuat_pada timestamptz not null default now()
);
create index on notifikasi (penerima_id, dibuat_pada desc);

create table riwayat_perubahan (
  id bigint generated always as identity primary key,
  tabel text not null,
  aksi text not null,
  sebelum jsonb,
  sesudah jsonb,
  oleh uuid default auth.uid(),
  waktu timestamptz not null default now()
);
create index on riwayat_perubahan (waktu desc);
```

**Migrasi 2, fungsi**

```sql
-- Tanggal hari ini menurut Jakarta (server Supabase memakai UTC).
create function hari_ini() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Jakarta')::date
$$;

-- Pembantu hak akses
create function peran_saya() returns peran
language sql stable security definer set search_path = public as $$
  select peran from profiles where id = auth.uid() and aktif
$$;

create function adalah_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(peran_saya() = 'admin', false)
$$;

create function adalah_pengelola() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(peran_saya() in ('admin', 'supervisor'), false)
$$;

-- Jadwal efektif per orang per hari = rotasi, ditimpa override bila ada.
create function jadwal_rentang(p_dari date, p_sampai date)
returns table (tanggal date, profile_id uuid, status status_hari, sumber text)
language sql stable set search_path = public as $$
  with hari as (
    select g::date as tanggal
    from generate_series(p_dari::timestamp, p_sampai::timestamp, interval '1 day') g
  ),
  dasar as (
    select h.tanggal,
           a.profile_id,
           p.urutan[
             (((h.tanggal - gp.tanggal_acuan + gp.offset_hari) % cardinality(p.urutan))
               + cardinality(p.urutan)) % cardinality(p.urutan) + 1
           ] as status
    from hari h
    join anggota_grup a
      on h.tanggal >= a.berlaku_dari
     and (a.berlaku_sampai is null or h.tanggal <= a.berlaku_sampai)
    join profiles pr
      on pr.id = a.profile_id and pr.aktif and pr.ikut_rotasi
    join lateral (
      select g2.*
      from grup_periode g2
      where g2.grup_id = a.grup_id
        and h.tanggal >= g2.berlaku_dari
        and (g2.berlaku_sampai is null or h.tanggal <= g2.berlaku_sampai)
      order by g2.berlaku_dari desc
      limit 1
    ) gp on true
    join pola_rotasi p on p.id = gp.pola_id
  )
  select coalesce(o.tanggal, d.tanggal),
         coalesce(o.profile_id, d.profile_id),
         coalesce(o.status, d.status),
         case when o.status is not null then o.sumber else 'rotasi' end
  from dasar d
  full join (select * from shift_override where tanggal between p_dari and p_sampai) o
    on o.tanggal = d.tanggal and o.profile_id = d.profile_id
$$;

-- Jumlah orang per shift per hari; "kurang" = di bawah minimum.
create function cakupan_harian(p_dari date, p_sampai date)
returns table (tanggal date, jml_pagi int, jml_malam int, kurang boolean)
language sql stable set search_path = public as $$
  with m as (
    select coalesce((select nilai::int from aturan where kunci = 'min_per_shift'), 2) as n
  ),
  hari as (
    select g::date as d
    from generate_series(p_dari::timestamp, p_sampai::timestamp, interval '1 day') g
  ),
  j as (select * from jadwal_rentang(p_dari, p_sampai))
  select h.d,
         (count(*) filter (where j.status = 'pagi'))::int,
         (count(*) filter (where j.status = 'malam'))::int,
         (count(*) filter (where j.status = 'pagi') < (select n from m)
          or count(*) filter (where j.status = 'malam') < (select n from m))
  from hari h
  left join j on j.tanggal = h.d
  group by h.d
  order by h.d
$$;

-- Rekap bulanan. Shift malam dihitung pada tanggal mulainya.
create function rekap_bulanan(p_tahun int, p_bulan int)
returns table (profile_id uuid, nama text,
               jml_pagi int, jml_malam int, jml_off int,
               jml_cuti int, jml_izin int, jml_sakit int, total_jam int)
language sql stable set search_path = public as $$
  with r as (
    select make_date(p_tahun, p_bulan, 1) as awal,
           (make_date(p_tahun, p_bulan, 1) + interval '1 month')::date - 1 as akhir
  ),
  durasi as (
    select coalesce((select nilai::int from aturan where kunci = 'durasi_shift_jam'), 12) as jam
  )
  select p.id, p.nama,
         (count(*) filter (where j.status = 'pagi'))::int,
         (count(*) filter (where j.status = 'malam'))::int,
         (count(*) filter (where j.status = 'off'))::int,
         (count(*) filter (where j.status = 'cuti'))::int,
         (count(*) filter (where j.status = 'izin'))::int,
         (count(*) filter (where j.status = 'sakit'))::int,
         (count(*) filter (where j.status in ('pagi', 'malam')) * (select jam from durasi))::int
  from r
  cross join lateral jadwal_rentang(r.awal, r.akhir) j
  join profiles p on p.id = j.profile_id
  group by p.id, p.nama
  order by p.nama
$$;

-- Riwayat perubahan otomatis
create function catat_riwayat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into riwayat_perubahan (tabel, aksi, sebelum, sesudah)
  values (tg_table_name, tg_op,
          case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['shift_override', 'grup_periode', 'anggota_grup', 'profiles',
                           'pola_rotasi', 'aturan', 'tukar_shift', 'pengajuan_absen']
  loop
    execute format(
      'create trigger riwayat_%1$s after insert or update or delete on %1$I
         for each row execute function catat_riwayat()', t);
  end loop;
end $$;

-- Pemberitahuan "jadwal berubah" untuk orang yang bersangkutan
create function notif_override() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into notifikasi (penerima_id, jenis, judul, isi)
    values (old.profile_id, 'jadwal', 'Jadwal kembali ke rotasi',
            format('Tanggal %s kembali mengikuti rotasi.', to_char(old.tanggal, 'DD-MM-YYYY')));
    return old;
  end if;
  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (new.profile_id, 'jadwal', 'Jadwal berubah',
          format('Tanggal %s: %s.', to_char(new.tanggal, 'DD-MM-YYYY'), upper(new.status::text)));
  return new;
end $$;

create trigger notif_override
  after insert or update or delete on shift_override
  for each row execute function notif_override();

-- Dipanggil pengguna setelah berhasil mengganti sandi pertamanya
create function selesai_ganti_sandi() returns void
language sql security definer set search_path = public as $$
  update profiles set wajib_ganti_sandi = false where id = auth.uid()
$$;
```

**Migrasi 3, keamanan (RLS dan hak akses)**

```sql
-- 1. Semua tabel: RLS aktif. Baca: semua pengguna aktif.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'pola_rotasi', 'grup_rotasi', 'grup_periode',
                           'anggota_grup', 'shift_override', 'aturan']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy baca on %I for select to authenticated
                    using (peran_saya() is not null)', t);
  end loop;

  -- Tulis: pengelola (admin + supervisor)
  foreach t in array array['pola_rotasi', 'grup_rotasi', 'grup_periode',
                           'anggota_grup', 'shift_override', 'aturan']
  loop
    execute format('create policy tulis on %I for all to authenticated
                    using (adalah_pengelola()) with check (adalah_pengelola())', t);
  end loop;
end $$;

-- Pengguna: hanya admin yang boleh menulis langsung
create policy tulis on profiles for all to authenticated
  using (adalah_admin()) with check (adalah_admin());

-- 2. Tukar shift, absen, riwayat: hanya baca; menulis lewat fungsi rpc
alter table tukar_shift enable row level security;
create policy baca on tukar_shift for select to authenticated
  using (pemohon_id = auth.uid() or rekan_id = auth.uid() or adalah_pengelola());

alter table pengajuan_absen enable row level security;
create policy baca on pengajuan_absen for select to authenticated
  using (profile_id = auth.uid() or adalah_pengelola());

alter table riwayat_perubahan enable row level security;
create policy baca on riwayat_perubahan for select to authenticated
  using (adalah_pengelola());

-- 3. Notifikasi: milik sendiri; hanya kolom dibaca_pada yang boleh diubah
alter table notifikasi enable row level security;
create policy baca on notifikasi for select to authenticated
  using (penerima_id = auth.uid());
create policy tandai_dibaca on notifikasi for update to authenticated
  using (penerima_id = auth.uid()) with check (penerima_id = auth.uid());
revoke update on notifikasi from authenticated;
grant update (dibaca_pada) on notifikasi to authenticated;
alter publication supabase_realtime add table notifikasi;

-- 4. Anon tidak boleh apa-apa
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- 5. Bukti sakit/izin: bucket privat; pemilik dan pengelola yang boleh membaca
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bukti', 'bukti', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf']);

create policy bukti_baca on storage.objects for select to authenticated
  using (bucket_id = 'bukti'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.adalah_pengelola()));
create policy bukti_unggah on storage.objects for insert to authenticated
  with check (bucket_id = 'bukti' and (storage.foldername(name))[1] = auth.uid()::text);
```

Jika pembuatan kebijakan di `storage.objects` ditolak karena kepemilikan tabel, buat kedua kebijakan itu lewat dashboard (Storage → Policies) dengan isi yang sama.

Setiap fungsi baru yang dapat dipanggil dari browser harus diakhiri dengan:

```sql
revoke execute on function nama_fungsi(...) from public, anon;
grant execute on function nama_fungsi(...) to authenticated;
```

**Migrasi 4, aturan awal**

```sql
insert into pola_rotasi (nama, urutan)
values ('Standar 2-2-2', '{malam,malam,off,off,pagi,pagi}');

insert into aturan (kunci, nilai, keterangan) values
  ('min_per_shift',       '2',          'Minimal orang bertugas di tiap shift'),
  ('durasi_shift_jam',    '12',         'Durasi satu shift (jam), untuk rekap'),
  ('jam_pagi_mulai',      '08:00',      'Awal shift pagi'),
  ('jam_malam_mulai',     '20:00',      'Awal shift malam'),
  ('malam_ke_pagi',       'peringatan', 'Malam lalu pagi keesokan harinya (jeda 0 jam): izinkan | peringatan | blokir'),
  ('maks_shift_berturut', null,         'Batas shift kerja berturut-turut; kosong = tidak dibatasi'),
  ('bukti_wajib_untuk',   'sakit',      'Jenis absen yang wajib bukti (usulan, pisahkan dengan koma)');
```

### 5.3 Pengguna dan login

**Cara kerja login username.** Supabase Auth hanya mengenal email/telepon. Karena itu:
- Akun dibuat dengan email sintetis `username@jadwal.domainmu.com`.
- Formulir masuk menerima username, lalu menyusun email itu sendiri.
- Karena tidak ada email asli, **tidak ada fitur "lupa sandi" lewat email**. Admin yang mengatur ulang sandi.
- Pembuatan akun butuh kunci `service_role`, jadi dilakukan lewat Edge Function, bukan dari browser.

**Admin pertama** (sekali saja, manual): Dashboard → Authentication → Users → *Add user*, email `admin@jadwal.domainmu.com`, centang *Auto confirm*. Lalu di SQL Editor:

```sql
insert into profiles (id, username, nama, peran, ikut_rotasi)
select id, 'admin', 'Admin', 'admin', false
from auth.users where email = 'admin@jadwal.domainmu.com';
```

**Edge Function `admin-buat-user`**

```ts
// supabase/functions/admin-buat-user/index.ts
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const balas = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return balas(405, { error: 'Metode tidak didukung' })

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // 1. Siapa pemanggil, dan apakah admin aktif?
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
  const { data: { user } } = await admin.auth.getUser(token)
  if (!user) return balas(401, { error: 'Belum masuk' })
  const { data: pemanggil } = await admin
    .from('profiles').select('peran, aktif').eq('id', user.id).single()
  if (!pemanggil?.aktif || pemanggil.peran !== 'admin') {
    return balas(403, { error: 'Khusus admin' })
  }

  // 2. Validasi masukan
  const { username, nama, sandi, peran = 'karyawan', ikut_rotasi = true } = await req.json()
  if (!/^[a-z0-9._-]{2,32}$/.test(username ?? '')) {
    return balas(400, { error: 'Username tidak valid (huruf kecil, angka, titik, strip, 2–32 karakter)' })
  }
  if (!nama || (sandi ?? '').length < 8) {
    return balas(400, { error: 'Nama wajib diisi, sandi minimal 8 karakter' })
  }
  if (!['admin', 'supervisor', 'karyawan'].includes(peran)) {
    return balas(400, { error: 'Peran tidak valid' })
  }

  // 3. Buat akun lalu profil; batalkan akun bila profil gagal
  const email = `${username}@${Deno.env.get('EMAIL_DOMAIN')}`
  const { data: baru, error: e1 } = await admin.auth.admin.createUser({
    email, password: sandi, email_confirm: true,
  })
  if (e1 || !baru.user) return balas(400, { error: e1?.message ?? 'Gagal membuat akun' })

  const { error: e2 } = await admin.from('profiles').insert({
    id: baru.user.id, username, nama, peran, ikut_rotasi,
  })
  if (e2) {
    await admin.auth.admin.deleteUser(baru.user.id)
    return balas(400, { error: e2.message })
  }
  return balas(201, { id: baru.user.id, username })
})
```

```powershell
npx supabase secrets set EMAIL_DOMAIN=jadwal.domainmu.com ALLOWED_ORIGIN=https://jadwal.domainmu.com
npx supabase functions deploy admin-buat-user
```

Dua fungsi serupa dibuat dengan pola yang sama: `admin-reset-sandi` (ganti sandi pengguna, set `wajib_ganti_sandi = true`) dan `admin-nonaktifkan` (set `profiles.aktif = false`, jangan hapus akun agar riwayat tetap utuh).

**Sandi awal:** admin memberi sandi sementara; saat masuk pertama, aplikasi meminta sandi baru (`supabase.auth.updateUser({ password })`) lalu memanggil `rpc('selesai_ganti_sandi')`.

### 5.4 Frontend: kerangka

`svelte.config.js`

```js
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  kit: { adapter: adapter({ fallback: 'index.html' }) }   // mode SPA
};
```

`src/routes/+layout.ts`

```ts
export const ssr = false;
```

`.env.example` (salin menjadi `.env`, jangan di-commit)

```
PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
PUBLIC_SUPABASE_ANON_KEY=kunci-publik-dari-settings-api
PUBLIC_EMAIL_DOMAIN=jadwal.domainmu.com
```

`src/lib/supabase.ts`

```ts
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';

export const supabase = createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY);
```

`src/lib/tanggal.ts`, **satu-satunya tempat menghitung tanggal.** Tanggal selalu berupa teks `YYYY-MM-DD`, tidak pernah objek `Date` yang diubah zona waktunya (sumber galat paling umum: jadwal geser satu hari).

```ts
const JAKARTA = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' });
export const hariIni = (): string => JAKARTA.format(new Date());          // "2026-11-20"

export function tambahHari(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

const NAMA_HARI = new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'UTC' });
export function labelTanggal(iso: string): string {                         // "12 Kamis"
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${NAMA_HARI.format(new Date(Date.UTC(y, m - 1, d)))}`;
}

export const awalBulan = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}-01`;
export const akhirBulan = (y: number, m: number) => tambahHari(awalBulan(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1), -1);
```

Login (`src/routes/masuk/+page.svelte`, intinya):

```ts
import { PUBLIC_EMAIL_DOMAIN } from '$env/static/public';
const email = `${username.trim().toLowerCase()}@${PUBLIC_EMAIL_DOMAIN}`;
const { error } = await supabase.auth.signInWithPassword({ email, password: sandi });
// pesan galat: "Username atau sandi salah." (jangan bedakan keduanya)
```

Mengambil jadwal satu bulan (selalu per bulan: batas bawaan API 1000 baris, sedangkan 1 bulan × 20 orang ≈ 620 baris):

```ts
const [{ data: baris }, { data: orang }, { data: cakupan }] = await Promise.all([
  supabase.rpc('jadwal_rentang', { p_dari: awal, p_sampai: akhir }),
  supabase.from('profiles').select('id, nama, username, peran, ikut_rotasi').eq('aktif', true),
  supabase.rpc('cakupan_harian', { p_dari: awal, p_sampai: akhir }),
]);
// peta: `${tanggal}|${profile_id}` → { status, sumber }
```

Urutan kolom: per grup (dari `anggota_grup`), lalu nama. Orang tanpa grup yang punya override pada bulan itu ditaruh di akhir.

Gaya dasar (`src/app.css`) memuat token warna bagian 3.3, `@import` font lokal:

```ts
// src/routes/+layout.svelte
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '../app.css';
```

Komponen `Chip.svelte` menerima `status` dan menampilkan teks + warna dari token (`--pagi-bg`, dst.), `border-radius: 3px`, `padding: 2px 6px`, huruf kapital 12 px tebal 600. Singkatan P/M/O/C/I/S dipakai di layar < 480 px.

**Urutan pengerjaan Fase 1** (tiap langkah dapat diuji sendiri):

1. Login + penjaga rute + bilah atas + keluar.
2. Halaman **Kelola → Pengguna** (formulir memanggil `admin-buat-user`) dan buat ±6 pengguna awal.
3. Seed grup (5.5), lalu jalankan **uji akurasi**.
4. Tampilan **Tabel**, navigasi bulan, penanda hari ini dan kolom sendiri.
5. Tampilan **Harian** dan **Kalender**, pilihan tampilan tersimpan di `localStorage` (bungkus `try/catch`).
6. Pencarian nama, filter status, "Hanya saya", banner "Shift berikutnya".
7. Mode ubah (dialog) untuk admin/supervisor, termasuk "Kembalikan ke rotasi".
8. Kelola **Grup & anggota** dan **Aturan** (formulir sederhana).
9. Pemberitahuan di dalam aplikasi (daftar + penanda dibaca + langganan Realtime).

### 5.5 Seed tim dan uji akurasi

Jalankan di SQL Editor **setelah** pengguna dibuat. Sesuaikan username dengan yang kamu buat (asumsi ✱: huruf kecil dari nama).

`supabase/seed-tim.sql`

```sql
insert into grup_rotasi (nama) values ('Grup A'), ('Grup B'), ('Grup C');

insert into grup_periode (grup_id, pola_id, tanggal_acuan, offset_hari, berlaku_dari)
select g.id, p.id, date '2026-11-12', v.offset_hari, date '2026-11-12'
from (values ('Grup A', 0), ('Grup B', 4), ('Grup C', 2)) as v (grup, offset_hari)
join grup_rotasi g on g.nama = v.grup
join pola_rotasi p on p.nama = 'Standar 2-2-2';

insert into anggota_grup (profile_id, grup_id, berlaku_dari)
select pr.id, g.id, date '2026-11-12'
from (values ('al', 'Grup A'), ('rizki', 'Grup A'),
             ('hartoyo', 'Grup B'), ('ridho', 'Grup B'),
             ('mamad', 'Grup C'), ('luqman', 'Grup C')) as v (username, grup)
join profiles pr on pr.username = v.username
join grup_rotasi g on g.nama = v.grup;
```

`supabase/uji-akurasi.sql`. Membandingkan hasil aplikasi dengan **seluruh 50 hari** di Sheets. Kode tiap baris = status AL, Hartoyo, Mamad (M = malam, P = pagi, O = off). **Hasil yang benar: 0 baris.**

```sql
with sheet (tanggal, kode) as (values
  ('2026-11-12', 'MPO'),
  ('2026-11-13', 'MPO'),
  ('2026-11-14', 'OMP'),
  ('2026-11-15', 'OMP'),
  ('2026-11-16', 'POM'),
  ('2026-11-17', 'POM'),
  ('2026-11-18', 'MPO'),
  ('2026-11-19', 'MPO'),
  ('2026-11-20', 'OMP'),
  ('2026-11-21', 'OMP'),
  ('2026-11-22', 'POM'),
  ('2026-11-23', 'POM'),
  ('2026-11-24', 'MPO'),
  ('2026-11-25', 'MPO'),
  ('2026-11-26', 'OMP'),
  ('2026-11-27', 'OMP'),
  ('2026-11-28', 'POM'),
  ('2026-11-29', 'POM'),
  ('2026-11-30', 'MPO'),
  ('2026-12-01', 'MPO'),
  ('2026-12-02', 'OMP'),
  ('2026-12-03', 'OMP'),
  ('2026-12-04', 'POM'),
  ('2026-12-05', 'POM'),
  ('2026-12-06', 'MPO'),
  ('2026-12-07', 'MPO'),
  ('2026-12-08', 'OMP'),
  ('2026-12-09', 'OMP'),
  ('2026-12-10', 'POM'),
  ('2026-12-11', 'POM'),
  ('2026-12-12', 'MPO'),
  ('2026-12-13', 'MPO'),
  ('2026-12-14', 'OMP'),
  ('2026-12-15', 'OMP'),
  ('2026-12-16', 'POM'),
  ('2026-12-17', 'POM'),
  ('2026-12-18', 'MPO'),
  ('2026-12-19', 'MPO'),
  ('2026-12-20', 'OMP'),
  ('2026-12-21', 'OMP'),
  ('2026-12-22', 'POM'),
  ('2026-12-23', 'POM'),
  ('2026-12-24', 'MPO'),
  ('2026-12-25', 'MPO'),
  ('2026-12-26', 'OMP'),
  ('2026-12-27', 'OMP'),
  ('2026-12-28', 'POM'),
  ('2026-12-29', 'POM'),
  ('2026-12-30', 'MPO'),
  ('2026-12-31', 'MPO')
),
aplikasi as (
  select j.tanggal,
         max(case when p.username = 'al'      then upper(left(j.status::text, 1)) end) ||
         max(case when p.username = 'hartoyo' then upper(left(j.status::text, 1)) end) ||
         max(case when p.username = 'mamad'   then upper(left(j.status::text, 1)) end) as kode
  from jadwal_rentang('2026-11-12', '2026-12-31') j
  join profiles p on p.id = j.profile_id
  group by j.tanggal
)
select s.tanggal, s.kode as sheet, a.kode as aplikasi
from sheet s
left join aplikasi a on a.tanggal = s.tanggal::date
where a.kode is distinct from s.kode;
```

Tambahan uji yang perlu dijalankan sekali:
- `select * from cakupan_harian('2026-11-12', '2026-12-31') where kurang;` → **0 baris** (selalu 2 orang tiap shift).
- Tambahkan satu override (mis. AL → `sakit` pada 20 Nov), cek `jadwal_rentang` untuk tanggal itu berubah dan `cakupan_harian` menandai `kurang = true`, lalu hapus override-nya dan pastikan kembali normal.
- Masuk sebagai karyawan biasa: coba `insert` ke `shift_override` lewat konsol browser → harus ditolak.
- Panggil `rpc('jadwal_rentang')` tanpa login → harus ditolak.

### 5.6 Deploy ke shared hosting

```powershell
npm run build            # hasil: folder build/
```

1. Unggah **isi** folder `build/` ke folder web domain (mis. `public_html` atau subfolder subdomain) lewat cPanel File Manager atau FTP.
2. Pastikan `.htaccess` ikut terunggah. Simpan sumbernya di `static/.htaccess` agar otomatis masuk ke `build/`.

```apache
RewriteEngine On

# Paksa HTTPS
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# SPA: semua rute yang bukan berkas diarahkan ke index.html
RewriteRule ^index\.html$ - [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]

# Halaman utama jangan di-cache agar versi baru langsung terpakai
<IfModule mod_headers.c>
  <FilesMatch "\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
```

3. Di Supabase → Authentication → URL Configuration, pastikan *Site URL* sama dengan alamat aplikasi.
4. Uji di dua HP (Android dan iPhone bila ada) dan satu komputer. Uji juga muat ulang pada alamat dalam (mis. `/rekap`), karena itulah yang diperiksa aturan SPA di atas.

---

## 6. Fase 2

**Tukar shift.** Satu pengajuan = pertukaran *status* dua orang pada satu atau dua tanggal (`tanggal_1`, dan opsional `tanggal_2`).
- Contoh: AL kerja MALAM pada tanggal X dan Hartoyo OFF → setelah ditukar, Hartoyo MALAM dan AL OFF pada X. Jika ada `tanggal_2`, hal yang sama berlaku pada tanggal itu (saling menggantikan).
- Alur ✱: pemohon → **rekan menerima** → **supervisor menyetujui**. Supervisor hanya melihat pengajuan yang sudah diterima rekan.
- Aturan keras (ditolak): status keduanya harus berbeda; tidak ada yang sedang cuti/izin/sakit; tanggal tidak boleh sudah lewat (`hari_ini()`); keduanya punya jadwal pada tanggal itu.
- Sifat penting: karena hanya menukar status dua orang, **jumlah orang per shift tidak pernah berubah**, jadi syarat minimum 2 tetap terjaga.
- Aturan lunak: **MALAM tanggal d lalu PAGI tanggal d+1** berarti jeda 0 jam (malam selesai 08:00, pagi mulai 08:00). Rotasi normal tidak pernah menghasilkannya; hanya tukar shift yang bisa. Perilakunya diatur oleh `aturan.malam_ke_pagi` (`izinkan`, `peringatan`, `blokir`; bawaan `peringatan`).
- Fungsi rpc: `ajukan_tukar`, `jawab_tukar` (rekan), `proses_tukar` (supervisor). Draf inti `proses_tukar`, **wajib diuji sebelum dipakai**:

```sql
create function proses_tukar(p_id bigint, p_setuju boolean, p_catatan text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  r tukar_shift;
  t date;
  sa status_hari;
  sb status_hari;
begin
  if not adalah_pengelola() then raise exception 'Tidak berwenang'; end if;

  select * into r from tukar_shift where id = p_id for update;
  if not found or r.status <> 'menunggu' then
    raise exception 'Pengajuan tidak ditemukan atau sudah diproses';
  end if;
  if p_setuju and not r.disetujui_rekan then
    raise exception 'Rekan belum menyetujui';
  end if;

  if p_setuju then
    foreach t in array (array[r.tanggal_1]
                        || case when r.tanggal_2 is null then '{}'::date[] else array[r.tanggal_2] end)
    loop
      if t < hari_ini() then raise exception 'Tanggal % sudah lewat', t; end if;

      select status into sa from jadwal_rentang(t, t) where profile_id = r.pemohon_id;
      select status into sb from jadwal_rentang(t, t) where profile_id = r.rekan_id;

      if sa is null or sb is null or sa = sb
         or sa in ('cuti', 'izin', 'sakit') or sb in ('cuti', 'izin', 'sakit') then
        raise exception 'Tukar tidak valid untuk tanggal %', t;
      end if;

      insert into shift_override (tanggal, profile_id, status, sumber, referensi_id, dibuat_oleh)
      values (t, r.pemohon_id, sb, 'tukar', r.id, auth.uid()),
             (t, r.rekan_id,   sa, 'tukar', r.id, auth.uid())
      on conflict (tanggal, profile_id) do update
        set status = excluded.status, sumber = excluded.sumber,
            referensi_id = excluded.referensi_id,
            dibuat_oleh = excluded.dibuat_oleh, dibuat_pada = now();
    end loop;
  end if;

  update tukar_shift
     set status = (case when p_setuju then 'disetujui' else 'ditolak' end)::status_pengajuan,
         diproses_oleh = auth.uid(), diproses_pada = now(), catatan_proses = p_catatan
   where id = r.id;
end $$;

revoke execute on function proses_tukar(bigint, boolean, text) from public, anon;
grant execute on function proses_tukar(bigint, boolean, text) to authenticated;
```

Uji minimal: tukar sah; tukar status sama (ditolak); salah satu sedang sakit (ditolak); tanggal lewat (ditolak); dijalankan dua kali (kedua ditolak); dijalankan oleh karyawan (ditolak); `cakupan_harian` sebelum dan sesudah identik.

**Cuti / izin / sakit.**
- `ajukan_absen(jenis, mulai, selesai, alasan, bukti_path)`; unggah bukti lebih dulu ke bucket `bukti` dengan nama `{profile_id}/{uuid}.{ext}`.
- Bukti wajib untuk jenis di `aturan.bukti_wajib_untuk` (bawaan `sakit` ✱). Surat dokter adalah **data kesehatan**: bucket privat, hanya pemilik dan pengelola yang bisa membuka, dan sebaiknya ada kebijakan lama simpan sebelum dipakai sungguhan.
- `proses_absen` (supervisor): jika disetujui, buat `shift_override` per hari dengan status = jenis absen dan `sumber = 'cuti'`; jika ada pengganti, buat override untuk pengganti dengan status shift yang ditinggalkan dan `sumber = 'pengganti'`.
- `saran_pengganti(tanggal, status)`: kandidat = orang `off` pada tanggal itu, tidak sedang absen, tidak menimbulkan MALAM→PAGI berurutan; urut berdasar paling sedikit shift kerja 30 hari terakhir, lalu yang paling lama tidak bekerja; tampilkan 5 teratas. Admin tetap bisa memilih orang lain secara manual.

**Rekap.** `rekap_bulanan(tahun, bulan)` sudah ada di migrasi 2. Lembur belum dihitung (belum ditentukan).

**Ekspor**, semua di browser:
- **Excel (ExcelJS):** sheet "Jadwal" dengan tata letak sama seperti Sheets (baris = tanggal, kolom = orang), sel diwarnai sesuai token, baris judul dibekukan; sheet "Rekap" dari `rekap_bulanan`.
- **PDF (jsPDF + jspdf-autotable):** A4 lanskap; judul "Jadwal Shift — November 2026"; tabel berwarna dengan teks status tetap tercetak; kaki halaman berisi tanggal cetak.
- Tombol "Cadangkan data" (admin): mengekspor semua tabel ke satu berkas Excel. Ini cadangan sederhana tanpa Docker.

**PWA (opsional):** manifest + service worker agar bisa dipasang ke layar HP dan menampilkan jadwal terakhir saat sinyal buruk.

**Notifikasi dalam aplikasi** untuk semua kejadian pilihanmu:

| Kejadian | Penerima | Cara |
|---|---|---|
| Jadwal berubah | Orang yang bersangkutan | Trigger `notif_override` (sudah ada) |
| Permintaan tukar | Rekan, lalu supervisor | Di dalam fungsi `ajukan_tukar` / `jawab_tukar` |
| Persetujuan / penolakan | Pemohon (dan rekan) | Di dalam `proses_tukar` / `proses_absen` |
| Pengingat sebelum shift | Diri sendiri | Banner di sisi browser (hanya terlihat saat aplikasi dibuka) |

Keterbatasan yang perlu disepakati tim: tanpa Telegram/WhatsApp/email, pemberitahuan **hanya terlihat saat aplikasi dibuka**.

---

## 7. Keamanan dan Rilis

**Daftar periksa sebelum dipakai tim**
- [ ] Pendaftaran publik dimatikan; konfirmasi email dimatikan; sandi minimal 8 karakter.
- [ ] RLS aktif di semua tabel. Pemeriksaan: `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;` → harus **0 baris**.
- [ ] Kunci `service_role` tidak ada di repo, `.env`, maupun hasil build. Pemeriksaan: cari teks `service_role` di folder `build/`.
- [ ] `.env` masuk `.gitignore`; repo GitHub privat.
- [ ] Uji akurasi (5.5) menghasilkan 0 baris.
- [ ] Panggilan rpc tanpa login ditolak; karyawan biasa tidak bisa menulis ke tabel mana pun.
- [ ] Bucket `bukti` privat; hanya pemilik dan pengelola yang dapat membuka berkas.
- [ ] HTTPS aktif; aturan `.htaccess` berfungsi pada muat ulang halaman dalam.
- [ ] Jadwal dilihat di dua HP dan satu komputer; kontras terbaca di bawah sinar matahari.
- [ ] Cadangan data pertama sudah diambil dan disimpan di tempat privat.

**Risiko dan batasan**
- Tier gratis Supabase: proyek dapat dijeda bila lama tidak aktif, dan tidak ada jaminan cadangan harian. Cek kebijakan dan kuota terbaru di dashboard; ambil cadangan berkala.
- Logika di SQL lebih sulit di-debug. Simpan semua perubahan skema sebagai migrasi di Git dan tambahkan uji untuk setiap fungsi baru.
- Kunci publik terlihat di browser; **satu-satunya pengaman data adalah RLS**. Setiap tabel baru wajib diberi RLS sebelum dipakai.
- Satu pemilik proyek adalah titik tunggal. Tulis catatan kecil (cara deploy, akun mana memegang apa) di repo.
- Data karyawan dan bukti kesehatan tersimpan di layanan cloud pihak ketiga. Ini perlu persetujuan atasan/HRD sebelum dipakai sungguhan (jawaban 30 masih "belum ditentukan").

**Tidak dibangun sekarang:** Telegram/WhatsApp/email, fitur AI/ML, perhitungan lembur dan jatah cuti, banyak tim/perusahaan, PWA penuh.

---

## 8. Definisi Selesai

**Fase 1 selesai jika:**
1. Semua karyawan bisa masuk dengan username dan melihat jadwal di HP tanpa bantuan.
2. Uji akurasi 0 baris, dan `cakupan_harian` tidak menandai kekurangan pada 12 Nov – 31 Des 2026.
3. Admin/supervisor bisa mengubah satu sel dan mengembalikannya ke rotasi; karyawan yang bersangkutan melihat pemberitahuan.
4. Tiga pilihan tampilan berfungsi dan pilihan diingat.
5. Daftar periksa rilis (bagian 7) terpenuhi.

**Fase 2 selesai jika:** tukar shift dan absen berjalan sampai persetujuan, rekap cocok dengan hitungan manual untuk satu bulan, dan ekspor Excel/PDF dapat dibuka dan dicetak oleh atasan/HRD.

---

## 9. Pertanyaan Lanjutan

Muncul dari jawabanmu dan dari data Sheets. Isi seperlunya.

1. **"Ada supervisor 5"** (jawaban 4): maksudnya ada 5 supervisor? Siapa saja, dan apakah masing-masing punya jadwal sendiri di luar rotasi?
   - Jawaban: gultom, budi, aziz, ade, setiawan. saat ini 5 itu dulu, bisa ditambahkan jikan nati bertambah
2. Di baris header Sheets ada nama **Ergin, Danang, Ageng** dan **TRI, Luqman, Nur** tanpa data jadwal; **Luqman** muncul dua kali. Siapa mereka (supervisor, tim lain, sisa draf)? Apakah ada dua orang bernama Luqman?
   - Jawaban: tim lain, nanti saya setup sendiri melalui dashboard admin
3. Aturan username: apakah huruf kecil dari nama panggilan (`al`, `rizki`, …) cukup? Adakah nama kembar yang perlu dibedakan?
   - Jawaban: jika ada nama kembar pakai angka saja 1,2,3 dan str
4. **Siapa yang boleh mengubah jadwal langsung** (tanpa pengajuan): hanya admin, atau supervisor juga? (Saya asumsikan keduanya ✱.)
   - Jawaban: keduanya
5. **Alur tukar shift:** apakah rekan harus menerima dulu sebelum ke supervisor ✱? Apakah *semua* supervisor bisa menyetujui, atau tiap grup punya supervisor tertentu?
   - Jawaban: iya, rekan harus sama sama tau. hanya supervisor terkait. tambahkan fitur pengaturan memberi wewenang supervisor di admin
6. **MALAM lalu PAGI keesokan harinya** (jeda 0 jam) saat tukar shift: diizinkan, diberi peringatan ✱, atau diblokir?
   - Jawaban: tidak tau konteksnya saya
7. **Bukti wajib untuk jenis apa** saja: hanya sakit ✱, atau izin juga?
   - Jawaban: sakit dan izin
8. Untuk 20 orang: bagaimana pembagian grup dan jumlah anggotanya? Apakah tetap 3 grup, atau lebih (pastikan tiap hari minimal 2 orang di tiap shift)?
   - Jawaban: untuk saat ini 3 grup dulu, nanti ke depannya bisa diatur melalui admin 
9. Tahun data di Sheets tidak tertulis; saya simpulkan **2026** dari nama hari. Benar?
   - Jawaban: iya benar
10. Batas lama simpan data (riwayat perubahan, bukti sakit) dan siapa yang memutuskan?
    - Jawaban: tidak tau konteksnya 
11. Pemberitahuan hanya terlihat saat aplikasi dibuka. Apakah itu cukup untuk tim di lapangan, atau perlu ditinjau lagi (misalnya Telegram) setelah uji coba?
    - Jawaban: belum dipikirkan, nanti saja
