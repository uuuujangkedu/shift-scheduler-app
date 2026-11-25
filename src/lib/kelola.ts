import { supabase } from './supabase';

export type Peran = 'admin' | 'supervisor' | 'karyawan';

export type Pengguna = {
  id: string;
  username: string;
  nama: string;
  peran: Peran;
  ikut_rotasi: boolean;
  aktif: boolean;
};

export const PERAN: { id: Peran; teks: string }[] = [
  { id: 'karyawan', teks: 'Karyawan' },
  { id: 'supervisor', teks: 'Supervisor' },
  { id: 'admin', teks: 'Admin' }
];

const KOLOM = 'id, username, nama, peran, ikut_rotasi, aktif';

export async function daftarPengguna(): Promise<Pengguna[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select(KOLOM)
    .order('peran', { ascending: true })
    .order('nama', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Pengguna[];
}

export function saranUsername(username: string, pengguna: Pengguna[]): string[] {
  const dasar = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const ada = new Set(pengguna.map((p) => p.username));
  if (!dasar || !ada.has(dasar)) return dasar ? [dasar] : [];
  return [1, 2, 3].map((angka) => `${dasar}${angka}`).filter((nama) => !ada.has(nama));
}

export type PenggunaBaru = {
  username: string;
  nama: string;
  sandi: string;
  peran: Peran;
  ikut_rotasi: boolean;
};

/** Membuat akun lewat Edge Function admin-buat-user (butuh service_role). */
export async function ubahPengguna(p: Pick<Pengguna, 'id' | 'nama' | 'peran' | 'ikut_rotasi'>): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-ubah-user', { body: p });
  if (error) throw new Error(await pesanGalat(error));
  if ((data as { error?: string } | null)?.error) throw new Error((data as { error: string }).error);
}

export async function ubahAktif(id: string, aktif: boolean): Promise<void> {
  const nama = aktif ? 'admin-aktifkan' : 'admin-nonaktifkan';
  const { data, error } = await supabase.functions.invoke(nama, { body: { id } });
  if (error) throw new Error(await pesanGalat(error));
  if ((data as { error?: string } | null)?.error) throw new Error((data as { error: string }).error);
}

export async function resetSandi(id: string, sandi: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-reset-sandi', { body: { id, sandi } });
  if (error) throw new Error(await pesanGalat(error));
  if ((data as { error?: string } | null)?.error) throw new Error((data as { error: string }).error);
}

export async function buatPengguna(baru: PenggunaBaru): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-buat-user', { body: baru });

  if (error) throw new Error(await pesanGalat(error));

  const hasil = data as { error?: string } | null;
  if (hasil?.error) throw new Error(hasil.error);
}

/** Terjemahkan galat Edge Function/platform menjadi satu kalimat untuk pengguna. */
async function pesanGalat(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const badan = (await ctx.json()) as { error?: string; message?: string };
      if (badan?.error) return badan.error;
      if (badan?.message) return badan.message;
    } catch {
      // Badan bukan JSON; lanjut ke pesan berikutnya.
    }
  }

  const pesan = (error as { message?: string })?.message ?? '';
  if (/fetch|network|load failed/i.test(pesan)) {
    return 'Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.';
  }
  return 'Gagal membuat akun. Coba lagi.';
}
