import { supabase } from './supabase';

export type RekanTersedia = {
  id: string;
  nama: string;
  shiftSaya: string;
  shiftRekan: string;
};

/**
 * Cari karyawan yang bisa diajak tukar pada tanggal tertentu.
 * Aturan: shift pemohon dan rekan harus berlawanan (pagi ↔ malam).
 */
export async function cariRekanTersedia(tanggal: string): Promise<RekanTersedia[]> {
  const { data: user } = await supabase.auth.getUser();
  const saya = user.user?.id;
  if (!saya || !tanggal) return [];

  // Ambil jadwal semua karyawan aktif pada tanggal ini sekaligus
  const { data: baris, error } = await supabase.rpc('jadwal_rentang', {
    p_dari: tanggal,
    p_sampai: tanggal
  });
  if (error) throw new Error(error.message);

  type Baris = { profile_id: string; status: string };
  const rows = (baris ?? []) as Baris[];

  // Shift saya pada tanggal ini
  const barisAku = rows.find((r) => r.profile_id === saya);
  const shiftSaya = barisAku?.status ?? '';

  // Shift yang dicari pada rekan: berlawanan
  const shiftTarget =
    shiftSaya === 'pagi' ? 'malam' : shiftSaya === 'malam' ? 'pagi' : '';

  // Jika saya tidak punya jadwal pagi/malam, tidak bisa tukar
  if (!shiftTarget) return [];

  // ID karyawan yang eligible
  const idRekan = rows
    .filter((r) => r.profile_id !== saya && r.status === shiftTarget)
    .map((r) => r.profile_id);

  if (idRekan.length === 0) return [];

  // Ambil nama karyawan tersebut
  const { data: profil } = await supabase
    .from('profiles')
    .select('id, nama, peran, aktif')
    .in('id', idRekan)
    .eq('aktif', true)
    .eq('peran', 'karyawan');

  return (profil ?? []).map((p) => ({
    id: p.id,
    nama: p.nama,
    shiftSaya,
    shiftRekan: shiftTarget
  }));
}

export type Tukar = {
  id: number;
  pemohon_id: string;
  rekan_id: string;
  tanggal_1: string;
  tanggal_2: string | null;
  alasan: string | null;
  disetujui_rekan: boolean;
  status: string;
  diproses_oleh: string | null;
  catatan_proses: string | null;
  dibuat_pada: string;
};

export async function muatTukar(): Promise<Tukar[]> {
  const { data, error } = await supabase
    .from('tukar_shift')
    .select(
      'id,pemohon_id,rekan_id,tanggal_1,tanggal_2,alasan,disetujui_rekan,status,diproses_oleh,catatan_proses,dibuat_pada'
    )
    .order('dibuat_pada', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Tukar[];
}

export async function ajukanTukar(rekan: string, t1: string, t2: string | null, alasan: string) {
  const { error } = await supabase.rpc('ajukan_tukar', {
    p_rekan_id: rekan,
    p_tanggal_1: t1,
    p_tanggal_2: t2 || null,
    p_alasan: alasan || null
  });
  if (error) throw new Error(error.message);
}

export async function jawabTukar(id: number, setuju: boolean) {
  const { error } = await supabase.rpc('jawab_tukar', { p_id: id, p_setuju: setuju });
  if (error) throw new Error(error.message);
}

export async function batalkanTukar(id: number) {
  const { error } = await supabase.rpc('batalkan_tukar', { p_id: id });
  if (error) throw new Error(error.message);
}

export async function prosesTukar(id: number, setuju: boolean, catatan: string) {
  const { error } = await supabase.rpc('proses_tukar', {
    p_id: id,
    p_setuju: setuju,
    p_catatan: catatan || null
  });
  if (error) throw new Error(error.message);
}
