import { adminSaja, balas, cariProfil, preflight } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung' });

  const hasil = await adminSaja(req);
  if (hasil.galat) return hasil.galat;
  const admin = hasil.admin!;

  const { id, username } = await req.json();

  const profil = await cariProfil(admin, id, username);
  if (!profil) return balas(req, 404, { error: 'Pengguna tidak ditemukan' });
  if (profil.id === hasil.uid) return balas(req, 400, { error: 'Tidak bisa menonaktifkan diri sendiri' });

  // Akun tidak dihapus agar riwayat tetap utuh.
  const { error } = await admin.from('profiles').update({ aktif: false }).eq('id', profil.id);
  if (error) return balas(req, 400, { error: error.message });

  return balas(req, 200, { id: profil.id, username: profil.username, aktif: false });
});
