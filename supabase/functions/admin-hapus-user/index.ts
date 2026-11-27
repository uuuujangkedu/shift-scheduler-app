import { adminSaja, balas, preflight } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung' });

  const hasil = await adminSaja(req);
  if (hasil.galat) return hasil.galat;
  const admin = hasil.admin!;

  const { id } = await req.json();
  if (!id) return balas(req, 400, { error: 'ID pengguna tidak valid' });
  if (id === hasil.uid) {
    return balas(req, 400, { error: 'Tidak bisa menghapus akun sendiri' });
  }

  const { data: profil } = await admin
    .from('profiles')
    .select('id, username, peran, aktif')
    .eq('id', id)
    .maybeSingle();

  if (!profil) return balas(req, 404, { error: 'Pengguna tidak ditemukan' });

  if (profil.peran === 'admin' && profil.aktif) {
    const { count } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('peran', 'admin')
      .eq('aktif', true);
    if ((count ?? 0) < 2) {
      return balas(req, 400, { error: 'Minimal satu admin aktif harus tersisa' });
    }
  }

  // Bersihkan relasi FK tanpa ON DELETE CASCADE / SET NULL sebelum menghapus auth.users.
  const langkah = await Promise.all([
    admin.from('anggota_grup').delete().eq('profile_id', id),
    admin.from('shift_override').delete().eq('profile_id', id),
    admin.from('shift_override').update({ dibuat_oleh: null }).eq('dibuat_oleh', id),
    admin.from('pengajuan_absen').delete().eq('profile_id', id),
    admin.from('pengajuan_absen').update({ pengganti_id: null }).eq('pengganti_id', id),
    admin.from('pengajuan_absen').update({ diproses_oleh: null }).eq('diproses_oleh', id),
    admin.from('tukar_shift').delete().or(`pemohon_id.eq.${id},rekan_id.eq.${id}`),
    admin.from('tukar_shift').update({ diproses_oleh: null }).eq('diproses_oleh', id)
  ]);

  const gagalRelasi = langkah.find((r) => r.error);
  if (gagalRelasi?.error) {
    return balas(req, 400, { error: `Gagal membersihkan data pengguna: ${gagalRelasi.error.message}` });
  }

  const { error: eHapus } = await admin.auth.admin.deleteUser(id);
  if (eHapus) return balas(req, 400, { error: eHapus.message });

  return balas(req, 200, { id, username: profil.username });
});
