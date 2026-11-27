import { adminSaja, balas, preflight } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung' });

  const hasil = await adminSaja(req);
  if (hasil.galat) return hasil.galat;
  const admin = hasil.admin!;

  const { id, username, nama, peran, sub_peran = null, ikut_rotasi } = await req.json();
  const usernameBaru = String(username ?? '').trim().toLowerCase();
  const namaBaru = String(nama ?? '').trim();

  if (!id || !['admin', 'supervisor', 'karyawan'].includes(peran) || !namaBaru) {
    return balas(req, 400, { error: 'Data pengguna tidak valid' });
  }
  if (!/^[a-z0-9._-]{2,32}$/.test(usernameBaru)) {
    return balas(req, 400, {
      error: 'Username tidak valid (huruf kecil, angka, titik, strip, 2–32 karakter)'
    });
  }

  const subPeran = sub_peran ? String(sub_peran).trim().toLowerCase() : null;
  if (subPeran) {
    const { data: spValid } = await admin
      .from('sub_peran_pilihan')
      .select('nama')
      .eq('nama', subPeran)
      .maybeSingle();
    if (!spValid && !['security', 'planner', 'admin'].includes(subPeran)) {
      return balas(req, 400, { error: 'Sub peran tidak valid' });
    }
  }

  const { data: profil } = await admin
    .from('profiles')
    .select('id, username, nama, peran, aktif')
    .eq('id', id)
    .maybeSingle();

  if (!profil) return balas(req, 404, { error: 'Pengguna tidak ditemukan' });
  if (profil.id === hasil.uid && peran !== 'admin') {
    return balas(req, 400, { error: 'Tidak bisa menurunkan peran sendiri' });
  }
  if (profil.peran === 'admin' && peran !== 'admin') {
    const { count } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('peran', 'admin')
      .eq('aktif', true);
    if ((count ?? 0) < 2) {
      return balas(req, 400, { error: 'Minimal satu admin aktif harus tersisa' });
    }
  }

  const usernameBerubah = usernameBaru !== profil.username;
  const emailDomain = Deno.env.get('EMAIL_DOMAIN');

  if (usernameBerubah) {
    const { data: duplikat } = await admin
      .from('profiles')
      .select('id')
      .eq('username', usernameBaru)
      .neq('id', id)
      .maybeSingle();
    if (duplikat) {
      return balas(req, 400, { error: 'Username sudah dipakai pengguna lain' });
    }

    if (emailDomain) {
      const { error: eAuth } = await admin.auth.admin.updateUserById(id, {
        email: `${usernameBaru}@${emailDomain}`,
        email_confirm: true
      });
      if (eAuth) return balas(req, 400, { error: eAuth.message });
    }
  }

  const { error } = await admin
    .from('profiles')
    .update({
      username: usernameBaru,
      nama: namaBaru,
      peran,
      sub_peran: subPeran,
      ikut_rotasi: Boolean(ikut_rotasi)
    })
    .eq('id', id);

  if (error) {
    if (usernameBerubah && emailDomain) {
      await admin.auth.admin.updateUserById(id, {
        email: `${profil.username}@${emailDomain}`,
        email_confirm: true
      });
    }
    return balas(req, 400, { error: 'Gagal menyimpan perubahan. Coba lagi.' });
  }

  return balas(req, 200, {
    id,
    username: usernameBaru,
    nama: namaBaru,
    peran,
    sub_peran: subPeran,
    ikut_rotasi: Boolean(ikut_rotasi)
  });
});
