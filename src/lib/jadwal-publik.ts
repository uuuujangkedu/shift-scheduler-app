import { supabase } from './supabase';
export type JadwalPublik = { tanggal: string; nama: string; status: string };
export async function muatJadwalPublik() {
  const { data, error } = await supabase.rpc('jadwal_minggu_publik');
  if (error) throw new Error(error.message);
  return (data ?? []) as JadwalPublik[];
}
