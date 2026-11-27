-- ============================================================
-- 0020: Catat detail aktor (nama & peran) saat jadwal absen
--       dibatalkan karena perubahan manual oleh admin/supervisor
-- ============================================================

create or replace function sinkron_absen_dari_override() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  aktor_id uuid;
  aktor_nama text;
  aktor_peran text;
  aktor_label text;
  pesan_batal text;
begin
  if old.sumber = 'cuti' and old.referensi_id is not null and (
    tg_op = 'DELETE'
    or (tg_op = 'UPDATE' and (new.sumber <> 'cuti' or new.status <> old.status))
  ) then
    delete from shift_override
    where tanggal = old.tanggal
      and sumber = 'pengganti'
      and referensi_id = old.referensi_id;

    if not exists (
      select 1 from shift_override
      where referensi_id = old.referensi_id
        and sumber = 'cuti'
    ) then
      aktor_id := case
        when tg_op = 'UPDATE' then coalesce(auth.uid(), new.dibuat_oleh)
        else auth.uid()
      end;

      if aktor_id is not null then
        select nama, initcap(peran::text)
        into aktor_nama, aktor_peran
        from profiles
        where id = aktor_id;
      end if;

      aktor_label := case
        when aktor_nama is not null and aktor_peran is not null
          then aktor_nama || ' (' || aktor_peran || ')'
        when aktor_nama is not null
          then aktor_nama
        else 'Admin/Supervisor'
      end;

      pesan_batal := 'Dibatalkan karena jadwal diubah manual oleh ' || aktor_label || '.';

      update pengajuan_absen
      set status = 'dibatalkan'::status_pengajuan,
          diproses_oleh = coalesce(aktor_id, diproses_oleh),
          diproses_pada = now(),
          catatan_proses = case
            when coalesce(trim(catatan_proses), '') = ''
              then pesan_batal
            when catatan_proses like '%Dibatalkan karena jadwal diubah manual%'
              then catatan_proses
            else trim(catatan_proses) || ' · ' || pesan_batal
          end
      where id = old.referensi_id
        and status = 'disetujui'::status_pengajuan;
    end if;
  end if;
  return null;
end $$;
