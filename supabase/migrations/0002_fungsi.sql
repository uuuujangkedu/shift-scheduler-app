-- Migrasi 2: fungsi. Sumber: docs/panduan-pembuatan-jadwal-shift.md bagian 5.2.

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
