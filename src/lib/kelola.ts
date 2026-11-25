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

export type PenggunaBaru = {
  username: string;
  nama: string;
  sandi: string;
  peran: Peran;
  ikut_rotasi: boolean;
};

/** Membuat akun lewat Edge Function admin-buat-user (butuh service_role). */
export async function buatPengguna(baru: PenggunaBaru): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-buat-user', { body: baru });

  if (error) {
    const pesan = await bacaGalat(error);
    throw new Error(pesan);
  }

  const hasil = data as { error?: string } | null;
  if (hasil?.error) throw new Error(hasil.error);
}

/** Ambil { error } dari badan balasan Edge Function bila ada. */
async function bacaGalat(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const badan = (await ctx.json()) as { error?: string };
      if (badan?.error) return badan.error;
    } catch {
      // Badan bukan JSON; jatuh ke pesan umum.
    }
  }
  return 'Gagal membuat akun. Coba lagi.';
}
