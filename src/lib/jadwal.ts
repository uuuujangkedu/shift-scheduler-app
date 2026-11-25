import { akhirBulan } from './tanggal';
import { supabase } from './supabase';

export type Status = 'pagi' | 'malam' | 'off' | 'cuti' | 'izin' | 'sakit';

export type Sel = { status: Status; sumber: string };

export type Kolom = { id: string; nama: string; grup: string | null };

export type JadwalBulan = { kolom: Kolom[]; sel: Map<string, Sel> };

type BarisProfil = { id: string; nama: string; ikut_rotasi: boolean };
type BarisAnggota = { profile_id: string; grup_rotasi: { nama: string } | null };
type BarisJadwal = { tanggal: string; profile_id: string; status: Status; sumber: string };

/**
 * Mengambil satu bulan sekaligus. Batas bawaan API 1000 baris; ±20 orang ≈ 620 baris.
 * Urutan kolom: per grup, lalu nama; orang tanpa grup ditaruh di akhir.
 */
export async function muatBulan(tahun: number, bulan: number): Promise<JadwalBulan> {
  const awal = `${tahun}-${String(bulan).padStart(2, '0')}-01`;
  const akhir = akhirBulan(tahun, bulan);

  const [jadwal, profil, anggota] = await Promise.all([
    supabase.rpc('jadwal_rentang', { p_dari: awal, p_sampai: akhir }),
    supabase.from('profiles').select('id, nama, ikut_rotasi').eq('aktif', true),
    supabase.from('anggota_grup').select('profile_id, grup_rotasi ( nama )')
  ]);

  const galat = jadwal.error ?? profil.error ?? anggota.error;
  if (galat) throw new Error(galat.message);

  const sel = new Map<string, Sel>();
  const adaPenyimpangan = new Set<string>();
  for (const j of (jadwal.data ?? []) as BarisJadwal[]) {
    sel.set(`${j.tanggal}|${j.profile_id}`, { status: j.status, sumber: j.sumber });
    adaPenyimpangan.add(j.profile_id);
  }

  const grupPer = new Map<string, string>();
  for (const a of (anggota.data ?? []) as unknown as BarisAnggota[]) {
    if (a.grup_rotasi) grupPer.set(a.profile_id, a.grup_rotasi.nama);
  }

  // Yang ikut rotasi selalu muncul; yang tidak ikut hanya bila ada penyimpangan bulan ini.
  const kolom: Kolom[] = ((profil.data ?? []) as BarisProfil[])
    .filter((o) => o.ikut_rotasi || adaPenyimpangan.has(o.id))
    .map((o) => ({ id: o.id, nama: o.nama, grup: grupPer.get(o.id) ?? null }))
    .sort(urutKolom);

  return { kolom, sel };
}

export function selDari(jadwal: JadwalBulan, tanggal: string, profileId: string): Sel | undefined {
  return jadwal.sel.get(`${tanggal}|${profileId}`);
}

function urutKolom(a: Kolom, b: Kolom): number {
  if (a.grup !== b.grup) {
    if (a.grup === null) return 1;
    if (b.grup === null) return -1;
    return a.grup.localeCompare(b.grup, 'id');
  }
  return a.nama.localeCompare(b.nama, 'id');
}
