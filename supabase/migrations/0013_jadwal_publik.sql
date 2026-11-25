-- Migrasi 0013: jadwal tujuh hari berjalan untuk tampilan publik.
create or replace function jadwal_minggu_publik()
returns table(tanggal date, nama text, status status_hari)
language sql stable security definer set search_path = public as $$
  with batas as (
    select (hari_ini() - ((extract(isodow from hari_ini())::int) - 1))::date as senin
  )
  select j.tanggal, p.nama, j.status
  from batas b
  cross join lateral jadwal_rentang(b.senin, b.senin + 6) j
  join profiles p on p.id = j.profile_id
  where p.aktif and p.ikut_rotasi
  order by j.tanggal, p.nama
$$;
revoke execute on function jadwal_minggu_publik() from public;
grant execute on function jadwal_minggu_publik() to anon, authenticated;
