-- Seed grup dan anggota. Jalankan manual setelah 6 karyawan dibuat (panduan 5.5).
insert into grup_rotasi (nama) values ('Grup A'), ('Grup B'), ('Grup C');

insert into grup_periode (grup_id, pola_id, tanggal_acuan, offset_hari, berlaku_dari)
select g.id, p.id, date '2026-11-12', v.offset_hari, date '2026-11-12'
from (values ('Grup A', 0), ('Grup B', 4), ('Grup C', 2)) as v (grup, offset_hari)
join grup_rotasi g on g.nama = v.grup
join pola_rotasi p on p.nama = 'Standar 2-2-2';

insert into anggota_grup (profile_id, grup_id, berlaku_dari)
select pr.id, g.id, date '2026-11-12'
from (values ('al', 'Grup A'), ('rizki', 'Grup A'),
             ('hartoyo', 'Grup B'), ('ridho', 'Grup B'),
             ('mamad', 'Grup C'), ('luqman', 'Grup C')) as v (username, grup)
join profiles pr on pr.username = v.username
join grup_rotasi g on g.nama = v.grup;
