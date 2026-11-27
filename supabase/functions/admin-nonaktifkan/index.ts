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
  if (profil.peran === 'admin' && profil.aktif) {
    const { count, error: hitungError } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('peran', 'admin')
      .eq('aktif', true);
    if (hitungError) return balas(req, 400, { error: 'Gagal memeriksa jumlah admin. Coba lagi.' });
    if ((count ?? 0) < 2) return balas(req, 400, { error: 'Minimal satu admin aktif harus tersisa' });
  }

  // Akun tidak dihapus agar riwayat tetap utuh.
  const { error } = await admin.from('profiles').update({ aktif: false }).eq('id', profil.id);
  if (error) return balas(req, 400, { error: 'Gagal menonaktifkan pengguna. Coba lagi.' });

  return balas(req, 200, { id: profil.id, username: profil.username, aktif: false });
});
