-- ============================================================
-- 0018: Peran & sub-peran dinamis (admin kelola dari UI)
-- ============================================================

-- ----------------------------------------------------------------
-- 1. Tabel daftar pilihan peran
-- ----------------------------------------------------------------
create table if not exists peran_pilihan (
  nama text primary key
    check (length(nama) between 2 and 32)
);

-- Seed nilai bawaan (sama dengan nilai enum lama)
insert into peran_pilihan (nama) values ('admin'), ('supervisor'), ('karyawan')
  on conflict do nothing;

alter table peran_pilihan enable row level security;
revoke all on peran_pilihan from public, anon;
grant select on peran_pilihan to authenticated;

create policy "baca peran_pilihan"
  on peran_pilihan for select to authenticated using (true);

-- ----------------------------------------------------------------
-- 2. Tabel daftar pilihan sub_peran
-- ----------------------------------------------------------------
create table if not exists sub_peran_pilihan (
  nama text primary key
    check (length(nama) between 2 and 32)
);

-- Seed nilai bawaan
insert into sub_peran_pilihan (nama) values ('security'), ('planner'), ('admin')
  on conflict do nothing;

alter table sub_peran_pilihan enable row level security;
revoke all on sub_peran_pilihan from public, anon;
grant select on sub_peran_pilihan to authenticated;

create policy "baca sub_peran_pilihan"
  on sub_peran_pilihan for select to authenticated using (true);

-- ----------------------------------------------------------------
-- 3. Longgarkan CHECK constraint sub_peran di profiles
--    (tidak lagi terbatas 'security'|'planner'|'admin')
-- ----------------------------------------------------------------
alter table profiles
  drop constraint if exists profiles_sub_peran_check;

alter table profiles
  add constraint profiles_sub_peran_panjang
    check (sub_peran is null or (length(sub_peran) between 2 and 32));

-- ----------------------------------------------------------------
-- 4. Fungsi admin: kelola peran_pilihan
-- ----------------------------------------------------------------
create or replace function tambah_peran(p_nama text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not adalah_admin() then
    raise exception 'Tidak berwenang';
  end if;
  if lower(trim(p_nama)) in ('admin', 'supervisor', 'karyawan') then
    raise exception 'Nama peran sistem tidak boleh diubah';
  end if;
  insert into peran_pilihan (nama)
  values (lower(trim(p_nama)))
  on conflict do nothing;
end $$;

create or replace function hapus_peran(p_nama text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not adalah_admin() then
    raise exception 'Tidak berwenang';
  end if;
  if p_nama in ('admin', 'supervisor', 'karyawan') then
    raise exception 'Peran sistem tidak boleh dihapus';
  end if;
  delete from peran_pilihan where nama = p_nama;
end $$;

revoke execute on function tambah_peran(text) from public, anon;
grant  execute on function tambah_peran(text) to authenticated;
revoke execute on function hapus_peran(text)  from public, anon;
grant  execute on function hapus_peran(text)  to authenticated;

-- ----------------------------------------------------------------
-- 5. Fungsi admin: kelola sub_peran_pilihan
-- ----------------------------------------------------------------
create or replace function tambah_sub_peran(p_nama text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not adalah_admin() then
    raise exception 'Tidak berwenang';
  end if;
  insert into sub_peran_pilihan (nama)
  values (lower(trim(p_nama)))
  on conflict do nothing;
end $$;

create or replace function hapus_sub_peran(p_nama text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not adalah_admin() then
    raise exception 'Tidak berwenang';
  end if;
  delete from sub_peran_pilihan where nama = p_nama;
end $$;

revoke execute on function tambah_sub_peran(text) from public, anon;
grant  execute on function tambah_sub_peran(text) to authenticated;
revoke execute on function hapus_sub_peran(text)  from public, anon;
grant  execute on function hapus_sub_peran(text)  to authenticated;
