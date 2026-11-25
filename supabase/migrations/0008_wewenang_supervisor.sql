-- Migrasi 0008: wewenang supervisor per grup.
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

grant select on wewenang_supervisor to authenticated;
grant insert, update, delete on wewenang_supervisor to authenticated;
grant select, insert, update, delete on wewenang_supervisor to service_role;
