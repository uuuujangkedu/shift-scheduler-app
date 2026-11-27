-- Migrasi 0024: dukung navigasi minggu (geser) pada jadwal publik.
drop function if exists jadwal_minggu_publik();

create or replace function jadwal_minggu_publik(p_geser int default 0)
returns table(tanggal date, nama text, status status_hari)
language sql stable security definer set search_path = public as $$
  with batas as (
    select (
      hari_ini()
      - ((extract(isodow from hari_ini())::int) - 1)
      + (coalesce(p_geser, 0) * 7)
    )::date as senin
  )
  select j.tanggal, p.nama, j.status
  from batas b
  cross join lateral jadwal_rentang(b.senin, b.senin + 6) j
  join profiles p on p.id = j.profile_id
  where p.aktif and p.ikut_rotasi
  order by j.tanggal, p.nama
$$;

revoke execute on function jadwal_minggu_publik(int) from public;
grant execute on function jadwal_minggu_publik(int) to anon, authenticated;
