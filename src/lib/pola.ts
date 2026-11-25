import type { Status } from './jadwal';

const BOLEH: Status[] = ['pagi', 'malam', 'off'];

/** "malam,malam,off" untuk ditampilkan pada kolom `urutan`. */
export function teksPola(urutan: Status[]): string {
  return urutan.join(',');
}

/**
 * Baca teks pola menjadi urutan status. Null bila kurang dari 2 bagian atau ada
 * bagian di luar pagi/malam/off (syarat `check` tabel `pola_rotasi`).
 */
export function uraiPola(teks: string): Status[] | null {
  const bagian = teks
    .split(',')
    .map((b) => b.trim().toLowerCase())
    .filter(Boolean);

  if (bagian.length < 2) return null;
  if (!bagian.every((b) => BOLEH.includes(b as Status))) return null;
  return bagian as Status[];
}
