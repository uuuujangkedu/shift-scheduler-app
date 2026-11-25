-- Migrasi 1: skema. Sumber: docs/panduan-pembuatan-jadwal-shift.md bagian 5.2.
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
