import { supabase } from './supabase';
import type { Pengguna, SubPeran } from './kelola-types';
import { saranUsername } from './kelola-util';

export type Peran = string;
export type { Pengguna, SubPeran } from './kelola-types';
export { saranUsername } from './kelola-util';

/** Peran sistem yang tidak bisa dihapus dari UI */
export const PERAN_SISTEM = ['admin', 'supervisor', 'karyawan'];

const KOLOM = 'id, username, nama, peran, sub_peran, ikut_rotasi, aktif';

export async function daftarPengguna(): Promise<Pengguna[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select(KOLOM)
    .order('peran', { ascending: true })
    .order('nama', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Pengguna[];
}

/** Daftar pilihan peran dari DB */
export async function daftarPeran(): Promise<string[]> {
  const { data, error } = await supabase
    .from('peran_pilihan')
    .select('nama')
    .order('nama');
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.nama as string);
}

/** Tambah nilai peran baru (lewat fungsi DB) */
export async function tambahPeran(nama: string): Promise<void> {
  const { error } = await supabase.rpc('tambah_peran', { p_nama: nama });
  if (error) throw new Error(error.message);
}

/** Hapus nilai peran (lewat fungsi DB) */
export async function hapusPeran(nama: string): Promise<void> {
  const { error } = await supabase.rpc('hapus_peran', { p_nama: nama });
  if (error) throw new Error(error.message);
}

/** Daftar pilihan sub peran dari DB */
export async function daftarSubPeran(): Promise<string[]> {
  const { data, error } = await supabase
    .from('sub_peran_pilihan')
    .select('nama')
    .order('nama');
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.nama as string);
}

/** Tambah nilai sub peran baru (lewat fungsi DB) */
export async function tambahSubPeran(nama: string): Promise<void> {
  const { error } = await supabase.rpc('tambah_sub_peran', { p_nama: nama });
  if (error) throw new Error(error.message);
}

/** Hapus nilai sub peran (lewat fungsi DB) */
export async function hapusSubPeran(nama: string): Promise<void> {
  const { error } = await supabase.rpc('hapus_sub_peran', { p_nama: nama });
  if (error) throw new Error(error.message);
}

export type PenggunaBaru = {
  username: string;
  nama: string;
  sandi: string;
  peran: string;
  sub_peran: string | null;
  ikut_rotasi: boolean;
};

/** Memperbarui profil dan username login lewat Edge Function admin-ubah-user. */
export async function ubahPengguna(p: Pick<Pengguna, 'id' | 'username' | 'nama' | 'peran' | 'sub_peran' | 'ikut_rotasi'>): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-ubah-user', { body: p });
  if (error) throw new Error(await pesanGalat(error));
  if ((data as { error?: string } | null)?.error) throw new Error((data as { error: string }).error);
}

/** Menghapus akun secara permanen lewat Edge Function admin-hapus-user. */
export async function hapusPengguna(id: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-hapus-user', { body: { id } });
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
  return 'Operasi gagal. Coba lagi.';
}
