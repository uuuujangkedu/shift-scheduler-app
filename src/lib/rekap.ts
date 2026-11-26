import { supabase } from './supabase';

export type BarisRekap = {
  profile_id: string;
  nama: string;
  jml_pagi: number;
  jml_malam: number;
  jml_off: number;
  jml_cuti: number;
  jml_izin: number;
  jml_sakit: number;
  total_jam: number;
};

export async function muatRekap(tahun: number, bulan: number): Promise<BarisRekap[]> {
  const { data, error } = await supabase.rpc('rekap_bulanan', {
    p_tahun: tahun,
    p_bulan: bulan
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as BarisRekap[];
}

export function geserBulan(
  tahun: number,
  bulan: number,
  selisih: number
): { tahun: number; bulan: number } {
  const total = tahun * 12 + (bulan - 1) + selisih;
  return {
    tahun: Math.floor(total / 12),
    bulan: (total % 12) + 1
  };
}
