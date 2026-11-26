-- Migrasi 0015: tambah kolom sub_peran pada profiles.
alter table profiles
  add column if not exists sub_peran text
  check (sub_peran is null or sub_peran in ('security', 'planner', 'admin'));
