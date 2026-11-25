import type { JadwalBulan, Kolom } from './jadwal';

export type Kelompok = { pagi: Kolom[]; malam: Kolom[]; off: Kolom[]; absen: Kolom[] };

/** Orang per status pada satu tanggal. Tanpa jadwal = tidak masuk kelompok mana pun. */
export function kelompokHari(
  jadwal: Pick<JadwalBulan, 'kolom' | 'sel'>,
  tanggal: string
): Kelompok {
  const hasil: Kelompok = { pagi: [], malam: [], off: [], absen: [] };

  for (const k of jadwal.kolom) {
    const sel = jadwal.sel.get(`${tanggal}|${k.id}`);
    if (!sel) continue;
    if (sel.status === 'pagi' || sel.status === 'malam' || sel.status === 'off') {
      hasil[sel.status].push(k);
    } else {
      hasil.absen.push(k);
    }
  }

  return hasil;
}

export function cakupanHari(
  jadwal: Pick<JadwalBulan, 'kolom' | 'sel' | 'min'>,
  tanggal: string
): { pagi: number; malam: number; kurang: boolean } {
  const k = kelompokHari(jadwal, tanggal);
  return {
    pagi: k.pagi.length,
    malam: k.malam.length,
    kurang: k.pagi.length < jadwal.min || k.malam.length < jadwal.min
  };
}