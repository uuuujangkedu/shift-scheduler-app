-- Uji akurasi: bandingkan aplikasi dengan 50 hari di Sheets (panduan 5.5).
-- Kode tiap baris = status AL, Hartoyo, Mamad (M = malam, P = pagi, O = off).
-- Hasil yang benar: 0 baris.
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
