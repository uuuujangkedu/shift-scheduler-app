-- Migrasi 0012: pemohon dapat membatalkan pengajuan tukar yang masih menunggu.
create or replace function batalkan_tukar(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  update tukar_shift
  set status = 'dibatalkan'::status_pengajuan,
      diproses_oleh = auth.uid(),
      diproses_pada = now(),
      catatan_proses = 'Dibatalkan oleh pemohon'
  where id = p_id
    and pemohon_id = auth.uid()
    and status = 'menunggu';
  if not found then raise exception 'Pengajuan tidak dapat dibatalkan'; end if;
end $$;
revoke execute on function batalkan_tukar(bigint) from public, anon;
grant execute on function batalkan_tukar(bigint) to authenticated;
