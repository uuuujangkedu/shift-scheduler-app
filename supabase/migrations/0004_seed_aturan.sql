-- Migrasi 4: aturan awal. Sumber: panduan bagian 5.2.
-- Perubahan atas panduan: bukti_wajib_untuk = 'sakit,izin' (DATABASE.md bagian 1).
insert into pola_rotasi (nama, urutan)
values ('Standar 2-2-2', '{malam,malam,off,off,pagi,pagi}');

insert into aturan (kunci, nilai, keterangan) values
  ('min_per_shift',       '2',          'Minimal orang bertugas di tiap shift'),
  ('durasi_shift_jam',    '12',         'Durasi satu shift (jam), untuk rekap'),
  ('jam_pagi_mulai',      '08:00',      'Awal shift pagi'),
  ('jam_malam_mulai',     '20:00',      'Awal shift malam'),
  ('malam_ke_pagi',       'peringatan', 'Malam lalu pagi keesokan harinya (jeda 0 jam): izinkan | peringatan | blokir'),
  ('maks_shift_berturut', null,         'Batas shift kerja berturut-turut; kosong = tidak dibatasi'),
  ('bukti_wajib_untuk',   'sakit,izin', 'Jenis absen yang wajib bukti (pisahkan dengan koma)');
