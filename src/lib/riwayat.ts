import { supabase } from './supabase';

export type BarisRiwayat = {
  id: number;
  tabel: string;
  aksi: 'INSERT' | 'UPDATE' | 'DELETE' | string;
  sebelum: Record<string, unknown> | null;
  sesudah: Record<string, unknown> | null;
  oleh: string | null;
  waktu: string;
};

export async function muatRiwayat(batas = 100): Promise<BarisRiwayat[]> {
  const { data, error } = await supabase
    .from('riwayat_perubahan')
    .select('id, tabel, aksi, sebelum, sesudah, oleh, waktu')
    .order('waktu', { ascending: false })
    .limit(batas);
  if (error) throw new Error(error.message);
  return (data ?? []) as BarisRiwayat[];
}

function nilaiTeks(v: unknown): string {
  if (v === null || v === undefined) return '–';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export function ringkasanPerubahan(
  aksi: string,
  sebelum: Record<string, unknown> | null,
  sesudah: Record<string, unknown> | null
): string {
  const abaikan = new Set(['dibuat_pada', 'diproses_pada', 'updated_at']);
  if (aksi === 'INSERT' && sesudah) {
    return Object.entries(sesudah)
      .filter(([k]) => !abaikan.has(k))
      .slice(0, 5)
      .map(([k, v]) => `${k}: ${nilaiTeks(v)}`)
      .join(' · ');
  }
  if (aksi === 'DELETE' && sebelum) {
    return Object.entries(sebelum)
      .filter(([k]) => !abaikan.has(k))
      .slice(0, 5)
      .map(([k, v]) => `${k}: ${nilaiTeks(v)}`)
      .join(' · ');
  }
  if (aksi === 'UPDATE' && sebelum && sesudah) {
    const beda = Object.keys({ ...sebelum, ...sesudah })
      .filter((k) => !abaikan.has(k) && nilaiTeks(sebelum[k]) !== nilaiTeks(sesudah[k]))
      .map((k) => `${k}: ${nilaiTeks(sebelum[k])} → ${nilaiTeks(sesudah[k])}`);
    return beda.length > 0 ? beda.join(' · ') : 'Tidak ada kolom berubah';
  }
  return '–';
}
