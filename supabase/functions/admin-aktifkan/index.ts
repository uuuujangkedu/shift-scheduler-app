import { adminSaja, balas, cariProfil, preflight } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung' });
  const hasil = await adminSaja(req);
  if (hasil.galat) return hasil.galat;
  const profil = await cariProfil(hasil.admin!, (await req.json()).id);
  if (!profil) return balas(req, 404, { error: 'Pengguna tidak ditemukan' });
  const { error } = await hasil.admin!.from('profiles').update({ aktif: true }).eq('id', profil.id);
  if (error) return balas(req, 400, { error: 'Gagal mengaktifkan pengguna. Coba lagi.' });
  return balas(req, 200, { id: profil.id, aktif: true });
});
