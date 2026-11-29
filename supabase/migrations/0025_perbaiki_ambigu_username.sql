-- Migrasi 0025: perbaiki galat "column reference \"username\" is ambiguous" pada perbarui_profil.
--
-- Fungsi mengembalikan table (nama text, username text), sehingga `username` dan
-- `nama` juga menjadi nama parameter keluaran. Di dalam badan fungsi, penulisan
-- `username` tanpa kualifikasi pada klausa WHERE bisa berarti kolom profiles atau
-- parameter keluaran; PostgreSQL (plpgsql.variable_conflict = error) menolaknya.
-- Perbaikan: setiap rujukan kolom diberi alias tabel.

create or replace function perbarui_profil(p_nama text, p_username text)
returns table (nama text, username text)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_lama profiles;
  v_nama text := trim(coalesce(p_nama, ''));
  v_username text := lower(trim(coalesce(p_username, '')));
  v_perubahan text[] := '{}';
  v_ringkasan text;
begin
  if v_uid is null then
    raise exception 'Belum masuk';
  end if;

  select p.* into v_lama from profiles p where p.id = v_uid;
  if not found or not v_lama.aktif then
    raise exception 'Akun tidak aktif';
  end if;

  if length(v_nama) < 2 or length(v_nama) > 80 then
    raise exception 'Nama harus 2 sampai 80 karakter';
  end if;

  if v_username !~ '^[a-z0-9._-]{2,32}$' then
    raise exception 'Username tidak valid (huruf kecil, angka, titik, strip, 2–32 karakter)';
  end if;

  if v_username <> v_lama.username and exists (
    select 1 from profiles p where p.username = v_username and p.id <> v_uid
  ) then
    raise exception 'Username sudah dipakai pengguna lain';
  end if;

  if v_nama = v_lama.nama and v_username = v_lama.username then
    return query select v_lama.nama, v_lama.username;
    return;
  end if;

  update profiles p
  set nama = v_nama,
      username = v_username
  where p.id = v_uid;

  if v_nama <> v_lama.nama then
    v_perubahan := array_append(v_perubahan, format('Nama (%s -> %s)', v_lama.nama, v_nama));
  end if;
  if v_username <> v_lama.username then
    v_perubahan := array_append(v_perubahan, format('Username (%s -> %s)', v_lama.username, v_username));
  end if;

  v_ringkasan := format(
    '%s (%s) memperbarui profil: %s.',
    v_nama,
    initcap(v_lama.peran::text),
    array_to_string(v_perubahan, ', ')
  );

  insert into notifikasi (penerima_id, jenis, judul, isi, tautan)
  select p.id, 'profil', 'Profil pengguna diubah', v_ringkasan, '/riwayat?tabel=profiles'
  from profiles p
  where p.aktif
    and p.peran = 'admin'
    and p.id <> v_uid;

  return query select v_nama, v_username;
end $$;

revoke execute on function perbarui_profil(text, text) from public, anon;
grant execute on function perbarui_profil(text, text) to authenticated;
