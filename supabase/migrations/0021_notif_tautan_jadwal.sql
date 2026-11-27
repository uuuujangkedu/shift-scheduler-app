-- Migrasi 0021: isi kolom tautan pada notifikasi jadwal
-- agar tombol "Lihat Jadwal" di pemberitahuan langsung mengarah ke bulan + tanggal yang berubah.

create or replace function notif_override() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  aktor       text;
  sumber_teks text;
  catatan_teks text;
  tgl_param   text;
begin
  if tg_op = 'DELETE' then
    -- Jadwal dikembalikan ke rotasi: tautan ke bulan tanggal ybs.
    tgl_param := to_char(old.tanggal, 'YYYY-MM');
    insert into notifikasi (penerima_id, jenis, judul, isi, tautan)
    values (
      old.profile_id,
      'jadwal',
      'Jadwal kembali ke rotasi',
      format('Tanggal %s kembali mengikuti pola rotasi.', to_char(old.tanggal, 'DD/MM/YYYY')),
      format('/jadwal?t=%s&d=%s', tgl_param, old.tanggal)
    );
    return old;
  end if;

  select nama into aktor from profiles where id = new.dibuat_oleh;
  sumber_teks := case new.sumber
    when 'manual'    then 'perubahan manual'
    when 'tukar'     then 'tukar shift'
    when 'cuti'      then 'absen disetujui'
    when 'pengganti' then 'tugas pengganti'
    else new.sumber
  end;
  catatan_teks := case
    when nullif(trim(coalesce(new.catatan, '')), '') is not null
      then ' Catatan: ' || trim(new.catatan) || '.'
    else ''
  end;

  tgl_param := to_char(new.tanggal, 'YYYY-MM');
  insert into notifikasi (penerima_id, jenis, judul, isi, tautan)
  values (
    new.profile_id,
    'jadwal',
    'Jadwal berubah',
    format(
      'Tanggal %s menjadi %s (%s%s).%s',
      to_char(new.tanggal, 'DD/MM/YYYY'),
      upper(new.status::text),
      sumber_teks,
      case when aktor is not null then ' oleh ' || aktor else '' end,
      catatan_teks
    ),
    format('/jadwal?t=%s&d=%s', tgl_param, new.tanggal)
  );
  return new;
end $$;
