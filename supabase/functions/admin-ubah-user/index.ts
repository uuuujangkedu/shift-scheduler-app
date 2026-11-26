import { adminSaja, balas, cariProfil, preflight } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung' });
  const hasil = await adminSaja(req);
  if (hasil.galat) return hasil.galat;
  const admin = hasil.admin!;
  const { id, nama, peran, sub_peran = null, ikut_rotasi } = await req.json();
  if (!id || !['admin', 'supervisor', 'karyawan'].includes(peran) || !String(nama ?? '').trim()) {
    return balas(req, 400, { error: 'Data pengguna tidak valid' });
  }
  if (sub_peran !== null && sub_peran !== '' && !['security', 'planner', 'admin'].includes(sub_peran)) {
    return balas(req, 400, { error: 'Sub peran tidak valid' });
  }
  const subPeran = sub_peran || null;
  const profil = await cariProfil(admin, id);
  if (!profil) return balas(req, 404, { error: 'Pengguna tidak ditemukan' });
  if (profil.id === hasil.uid && peran !== 'admin') return balas(req, 400, { error: 'Tidak bisa menurunkan peran sendiri' });
  if (profil.peran === 'admin' && peran !== 'admin') {
    const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('peran', 'admin').eq('aktif', true);
    if ((count ?? 0) < 2) return balas(req, 400, { error: 'Minimal satu admin aktif harus tersisa' });
  }
  const { error } = await admin.from('profiles').update({ nama: String(nama).trim(), peran, sub_peran: subPeran, ikut_rotasi: Boolean(ikut_rotasi) }).eq('id', id);
  if (error) return balas(req, 400, { error: error.message });
  return balas(req, 200, { id, nama: String(nama).trim(), peran, sub_peran: subPeran, ikut_rotasi: Boolean(ikut_rotasi) });
});
