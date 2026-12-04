import { adminSaja, balas, preflight, subPeranSah } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung' });

  const hasil = await adminSaja(req);
  if (hasil.galat) return hasil.galat;
  const admin = hasil.admin!;

  const {
    username,
    nama,
    sandi,
    peran = 'karyawan',
    sub_peran = null,
    ikut_rotasi = true
  } = await req.json();

  if (!/^[a-z0-9._-]{2,32}$/.test(username ?? '')) {
    return balas(req, 400, {
      error: 'Username tidak valid (huruf kecil, angka, titik, strip, 2–32 karakter)'
    });
  }
  if (!nama || (sandi ?? '').length < 8) {
    return balas(req, 400, { error: 'Nama wajib diisi, sandi minimal 8 karakter' });
  }
  if (!['admin', 'supervisor', 'karyawan'].includes(peran)) {
    return balas(req, 400, { error: 'Peran tidak valid' });
  }
  const subPeran = sub_peran ? String(sub_peran).trim().toLowerCase() : null;
  if (subPeran && !(await subPeranSah(admin, subPeran))) {
    return balas(req, 400, { error: 'Sub peran tidak valid' });
  }

  const email = `${username}@${Deno.env.get('EMAIL_DOMAIN')}`;
  const { data: baru, error: e1 } = await admin.auth.admin.createUser({
    email,
    password: sandi,
    email_confirm: true
  });
  if (e1 || !baru.user) return balas(req, 400, { error: e1?.message ?? 'Gagal membuat akun' });

  const { error: e2 } = await admin.from('profiles').insert({
    id: baru.user.id,
    username,
    nama,
    peran,
    sub_peran: subPeran,
    ikut_rotasi
  });
  if (e2) {
    await admin.auth.admin.deleteUser(baru.user.id);
    return balas(req, 400, { error: 'Gagal menyimpan profil. Coba lagi.' });
  }

  return balas(req, 201, { id: baru.user.id, username });
});
