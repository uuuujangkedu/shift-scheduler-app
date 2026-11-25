-- Migrasi 6: format tanggal pada isi pemberitahuan menjadi DD/MM/YYYY.
-- Sama seperti `tampilTanggal()` di frontend; teks tanggal tersimpan tetap YYYY-MM-DD.
create or replace function notif_override() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into notifikasi (penerima_id, jenis, judul, isi)
    values (old.profile_id, 'jadwal', 'Jadwal kembali ke rotasi',
            format('Tanggal %s kembali mengikuti rotasi.', to_char(old.tanggal, 'DD/MM/YYYY')));
    return old;
  end if;
  insert into notifikasi (penerima_id, jenis, judul, isi)
  values (new.profile_id, 'jadwal', 'Jadwal berubah',
          format('Tanggal %s: %s.', to_char(new.tanggal, 'DD/MM/YYYY'), upper(new.status::text)));
  return new;
end $$;
