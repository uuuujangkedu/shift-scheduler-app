import { supabase } from './supabase';

export type ProfilSaya = {
  id: string;
  username: string;
  nama: string;
  peran: string;
  sub_peran: string | null;
  ikut_rotasi: boolean;
};

export async function muatProfilSaya(): Promise<ProfilSaya> {
  const { data: userRes, error: eUser } = await supabase.auth.getUser();
  if (eUser || !userRes.user) throw new Error('Sesi tidak ditemukan.');

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, nama, peran, sub_peran, ikut_rotasi')
    .eq('id', userRes.user.id)
    .single();

  if (error || !data) throw new Error('Gagal memuat profil.');
  return data as ProfilSaya;
}

export async function simpanProfilSaya(
  namaBaru: string,
  usernameBaru: string,
  usernameLama: string
): Promise<{ nama: string; username: string }> {
  const nama = namaBaru.trim();
  const username = usernameBaru.trim().toLowerCase();

  if (username !== usernameLama) {
    const { data, error } = await supabase.functions.invoke('ubah-profil', {
      body: { username }
    });
    if (error) throw new Error(await bacaGalatFungsi(error));
    const hasil = data as { error?: string } | null;
    if (hasil?.error) throw new Error(hasil.error);
  }

  const { data, error } = await supabase.rpc('perbarui_profil', {
    p_nama: nama,
    p_username: username
  });
  if (error) throw new Error(error.message);

  const baris = Array.isArray(data) ? data[0] : data;
  return {
    nama: (baris?.nama as string) ?? nama,
    username: (baris?.username as string) ?? username
  };
}

export async function ubahSandiSaya(sandiBaru: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: sandiBaru });
  if (error) throw new Error('Gagal menyimpan sandi. Coba lagi.');

  await supabase.rpc('selesai_ganti_sandi');
  const { error: eCatat } = await supabase.rpc('catat_ubah_sandi');
  if (eCatat) throw new Error(eCatat.message);
}

async function bacaGalatFungsi(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const badan = (await ctx.json()) as { error?: string; message?: string };
      if (badan?.error) return badan.error;
      if (badan?.message) return badan.message;
    } catch {
      // Abaikan bila bukan JSON.
    }
  }
  const pesan = (error as { message?: string })?.message ?? '';
  if (/fetch|network|load failed/i.test(pesan)) {
    return 'Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.';
  }
  return 'Gagal memperbarui username. Coba lagi.';
}
