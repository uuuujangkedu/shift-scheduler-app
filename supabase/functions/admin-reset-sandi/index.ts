import { adminSaja, balas, cariProfil, preflight } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return balas(405, { error: 'Metode tidak didukung' });

  const hasil = await adminSaja(req);
  if (hasil.galat) return hasil.galat;
  const admin = hasil.admin!;

  const { id, username, sandi } = await req.json();
  if ((sandi ?? '').length < 8) return balas(400, { error: 'Sandi minimal 8 karakter' });

  const profil = await cariProfil(admin, id, username);
  if (!profil) return balas(404, { error: 'Pengguna tidak ditemukan' });

  const { error: e1 } = await admin.auth.admin.updateUserById(profil.id, { password: sandi });
  if (e1) return balas(400, { error: e1.message });

  // Sandi pemberian admin: wajib diganti saat masuk berikutnya.
  const { error: e2 } = await admin
    .from('profiles')
    .update({ wajib_ganti_sandi: true })
    .eq('id', profil.id);
  if (e2) return balas(400, { error: e2.message });

  return balas(200, { id: profil.id, username: profil.username });
});
