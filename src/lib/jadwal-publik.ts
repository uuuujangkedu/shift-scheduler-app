import { supabase } from './supabase';

export type JadwalPublik = { tanggal: string; nama: string; status: string };

export async function muatJadwalPublik(geser = 0) {
  const { data, error } =
    geser === 0
      ? await supabase.rpc('jadwal_minggu_publik')
      : await supabase.rpc('jadwal_minggu_publik', { p_geser: geser });
  if (error) throw new Error(error.message);
  return (data ?? []) as JadwalPublik[];
}
