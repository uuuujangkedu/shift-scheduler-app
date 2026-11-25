-- Membuat 11 akun tim sekaligus. Menyimpang dari panduan (yang memakai Edge Function
-- admin-buat-user) karena hanya dijalankan sekali untuk menyiapkan tim. Lihat DECISIONS.md.
-- Sandi sementara sama untuk semua akun; aplikasi mewajibkan ganti saat masuk pertama.
-- Jalankan SETELAH migrasi. Aman dijalankan sekali; email unik mencegah pengulangan.

with daftar (id, username, nama, peran, ikut_rotasi) as (
  select gen_random_uuid(), v.username, v.nama, v.peran::peran, v.ikut_rotasi
  from (values
    ('gultom',   'Gultom',   'supervisor', false),
    ('budi',     'Budi',     'supervisor', false),
    ('aziz',     'Aziz',     'supervisor', false),
    ('ade',      'Ade',      'supervisor', false),
    ('setiawan', 'Setiawan', 'supervisor', false),
    ('al',       'AL',       'karyawan',   true),
    ('rizki',    'Rizki',    'karyawan',   true),
    ('hartoyo',  'Hartoyo',  'karyawan',   true),
    ('ridho',    'Ridho',    'karyawan',   true),
    ('mamad',    'Mamad',    'karyawan',   true),
    ('luqman',   'Luqman',   'karyawan',   true)
  ) as v (username, nama, peran, ikut_rotasi)
),
akun as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    -- GoTrue menolak login bila kolom ini NULL ("Database error querying schema").
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  )
  select
    '00000000-0000-0000-0000-000000000000',
    d.id,
    'authenticated',
    'authenticated',
    d.username || '@shift-scheduler-app-kjtq.vercel.app',
    extensions.crypt('SandiShift2026', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', d.username),
    now(),
    now(),
    '', '', '', '', '', '', '', ''
  from daftar d
  returning id, email
),
identitas as (
  insert into auth.identities (
    provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  )
  select a.email, a.id,
         jsonb_build_object('sub', a.id::text, 'email', a.email),
         'email', now(), now(), now()
  from akun a
  returning user_id
)
insert into profiles (id, username, nama, peran, ikut_rotasi)
select a.id, split_part(a.email, '@', 1), d.nama, d.peran, d.ikut_rotasi
from akun a
join daftar d on a.id = d.id;
