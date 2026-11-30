import type { JadwalBulan, Kolom, Status } from './jadwal';
import { tambahHari } from './tanggal.ts';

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

export type Saringan = { cari: string; status: Status | 'semua'; hanyaSaya: boolean };

/** Cari nama, saring status pada satu tanggal, dan "Hanya saya". */
export function saringKolom(
  jadwal: Pick<JadwalBulan, 'sel'>,
  kolom: Kolom[],
  saringan: Saringan,
  tanggal: string,
  saya: string
): Kolom[] {
  const cari = saringan.cari.trim().toLowerCase();

  return kolom.filter((k) => {
    if (saringan.hanyaSaya && k.id !== saya) return false;
    if (cari && !k.nama.toLowerCase().includes(cari)) return false;
    if (saringan.status !== 'semua') {
      if (jadwal.sel.get(`${tanggal}|${k.id}`)?.status !== saringan.status) return false;
    }
    return true;
  });
}

export type ShiftTerdekat = {
  status: 'pagi' | 'malam';
  tanggal: string;
  mulai: string;
  selesai: string;
  sedang: boolean;
};

const MULAI: Record<'pagi' | 'malam', number> = { pagi: 8 * 60, malam: 20 * 60 };
const PANJANG = 12 * 60;

function jam(menit: number): string {
  const m = ((menit % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * Shift yang sedang berjalan atau berikutnya, dalam menit sejak tengah malam `sekarang.tanggal`.
 * `batas` = tanggal terakhir yang datanya tersedia (akhir bulan yang dimuat).
 * Malam dihitung 20:00 sampai 08:00 hari berikutnya, jadi melewati tengah malam.
 */
export function shiftBerikutnya(
  statusPada: (tanggal: string) => Status | undefined,
  sekarang: { tanggal: string; jam: number; menit: number },
  batas: string
): ShiftTerdekat | undefined {
  const kini = sekarang.jam * 60 + sekarang.menit;
  let sedang: { awal: number; hasil: ShiftTerdekat } | undefined;
  let berikut: { awal: number; hasil: ShiftTerdekat } | undefined;

  for (let offset = -1; offset <= 62; offset++) {
    const tanggal = tambahHari(sekarang.tanggal, offset);
    if (tanggal > batas) break;

    const status = statusPada(tanggal);
    if (status !== 'pagi' && status !== 'malam') continue;

    const awal = offset * 1440 + MULAI[status];
    const akhir = awal + PANJANG;
    const hasil: ShiftTerdekat = {
      status,
      tanggal,
      mulai: jam(MULAI[status]),
      selesai: jam(MULAI[status] + PANJANG),
      sedang: false
    };

    if (awal <= kini && kini < akhir) {
      if (!sedang || awal > sedang.awal) sedang = { awal, hasil: { ...hasil, sedang: true } };
    } else if (awal > kini) {
      if (!berikut || awal < berikut.awal) berikut = { awal, hasil };
    }
  }

  return sedang?.hasil ?? berikut?.hasil;
}

/**
 * Persen shift yang sedang berjalan (0–100), atau null bila tidak ada shift berjalan.
 * `b` adalah hasil `shiftBerikutnya`, sehingga bagian malam setelah tengah malam
 * (00:00–08:00) tetap terhitung sebagai shift yang sama.
 */
export function progresShift(
  b: ShiftTerdekat | undefined,
  sekarang: { tanggal: string; jam: number; menit: number }
): number | null {
  if (!b || !b.sedang) return null;
  const awalHari = b.tanggal === sekarang.tanggal ? 0 : -1440;
  const awal = awalHari + MULAI[b.status];
  const kini = sekarang.jam * 60 + sekarang.menit;
  return Math.min(100, Math.max(0, Math.round(((kini - awal) / PANJANG) * 100)));
}

const KERJA: ReadonlySet<Status> = new Set(['pagi', 'malam']);

/**
 * Hitung berapa shift kerja berturut-turut yang akan terjadi jika `statusBaru`
 * diterapkan pada `tanggal` untuk `profileId`. Status selain pagi/malam
 * dianggap istirahat (memutus rangkaian).
 */
export function hitungBerturut(
  jadwal: Pick<JadwalBulan, 'sel'>,
  tanggal: string,
  profileId: string,
  statusBaru: Status
): number {
  if (!KERJA.has(statusBaru)) return 0;

  let sebelum = 0;
  let t = tanggal;
  for (let i = 0; i < 30; i++) {
    t = tambahHari(t, -1);
    const s = jadwal.sel.get(`${t}|${profileId}`)?.status;
    if (!s || !KERJA.has(s)) break;
    sebelum++;
  }

  let sesudah = 0;
  t = tanggal;
  for (let i = 0; i < 30; i++) {
    t = tambahHari(t, 1);
    const s = jadwal.sel.get(`${t}|${profileId}`)?.status;
    if (!s || !KERJA.has(s)) break;
    sesudah++;
  }

  return sebelum + 1 + sesudah;
}