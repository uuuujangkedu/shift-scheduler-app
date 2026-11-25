-- Migrasi 0011: pengajuan dan persetujuan cuti/izin/sakit.
create or replace function ajukan_absen(p_jenis jenis_absen, p_mulai date, p_selesai date, p_alasan text default null, p_bukti_path text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare hasil bigint; wajib text;
begin
  if auth.uid() is null or p_selesai < p_mulai or p_mulai < hari_ini() then raise exception 'Rentang tanggal tidak valid'; end if;
  if (select peran from profiles where id=auth.uid()) <> 'karyawan' then raise exception 'Hanya karyawan yang dapat mengajukan'; end if;
  select nilai into wajib from aturan where kunci='bukti_wajib_untuk';
  if coalesce(wajib, 'sakit,izin') like '%' || p_jenis::text || '%' and nullif(trim(p_bukti_path), '') is null then raise exception 'Bukti wajib untuk jenis absen ini'; end if;
  if p_bukti_path is not null and split_part(p_bukti_path, '/', 1) <> auth.uid()::text then raise exception 'Bukti tidak valid'; end if;
  insert into pengajuan_absen(profile_id,jenis,tanggal_mulai,tanggal_selesai,alasan,bukti_path) values(auth.uid(),p_jenis,p_mulai,p_selesai,nullif(trim(p_alasan),''),nullif(trim(p_bukti_path),'')) returning id into hasil;
  return hasil;
end $$;

create or replace function saran_pengganti(p_tanggal date, p_status status_hari)
returns table(profile_id uuid, nama text) language sql stable security definer set search_path=public as $$
  select p.id,p.nama from profiles p
  where p.aktif and p.ikut_rotasi and p.peran='karyawan'
    and exists(select 1 from jadwal_rentang(p_tanggal,p_tanggal) j where j.profile_id=p.id and j.status='off')
    and not exists(select 1 from pengajuan_absen a where a.profile_id=p.id and a.status='disetujui' and a.tanggal_mulai<=p_tanggal and a.tanggal_selesai>=p_tanggal)
  order by p.nama limit 5
$$;

create or replace function proses_absen(p_id bigint,p_setuju boolean,p_pengganti_id uuid default null,p_catatan text default null)
returns void language plpgsql security definer set search_path=public as $$
declare r pengajuan_absen; d date; asal status_hari;
begin
  select * into r from pengajuan_absen where id=p_id for update;
  if not found or r.status <> 'menunggu' then raise exception 'Pengajuan tidak ditemukan atau sudah diproses'; end if;
  if not adalah_admin() and not berwenang_atas(r.profile_id) then raise exception 'Tidak berwenang atas grup pemohon'; end if;
  if p_setuju then
    d:=r.tanggal_mulai;
    while d<=r.tanggal_selesai loop
      select status into asal from jadwal_rentang(d,d) where profile_id=r.profile_id;
      insert into shift_override(tanggal,profile_id,status,sumber,referensi_id,catatan,dibuat_oleh) values(d,r.profile_id,r.jenis,'cuti',r.id,p_catatan,auth.uid()) on conflict(tanggal,profile_id) do update set status=excluded.status,sumber='cuti',referensi_id=excluded.referensi_id,catatan=excluded.catatan,dibuat_oleh=excluded.dibuat_oleh,dibuat_pada=now();
      if p_pengganti_id is not null and asal in ('pagi','malam') then insert into shift_override(tanggal,profile_id,status,sumber,referensi_id,dibuat_oleh) values(d,p_pengganti_id,asal,'pengganti',r.id,auth.uid()) on conflict(tanggal,profile_id) do update set status=excluded.status,sumber='pengganti',referensi_id=excluded.referensi_id,dibuat_oleh=excluded.dibuat_oleh,dibuat_pada=now(); end if;
      d:=d+1;
    end loop;
  end if;
  update pengajuan_absen set status=case when p_setuju then 'disetujui'::status_pengajuan else 'ditolak'::status_pengajuan end,diproses_oleh=auth.uid(),diproses_pada=now(),catatan_proses=p_catatan,pengganti_id=p_pengganti_id where id=r.id;
  insert into notifikasi(penerima_id,jenis,judul,isi) values(r.profile_id,'absen',case when p_setuju then 'Absen disetujui' else 'Absen ditolak' end,'Pengajuan absen Anda telah diproses.');
end $$;
revoke execute on function ajukan_absen(jenis_absen,date,date,text,text) from public,anon; grant execute on function ajukan_absen(jenis_absen,date,date,text,text) to authenticated;
revoke execute on function saran_pengganti(date,status_hari) from public,anon; grant execute on function saran_pengganti(date,status_hari) to authenticated;
revoke execute on function proses_absen(bigint,boolean,uuid,text) from public,anon; grant execute on function proses_absen(bigint,boolean,uuid,text) to authenticated;
