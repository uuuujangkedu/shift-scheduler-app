import { akhirBulan, tambahHari } from './tanggal';
import { supabase } from './supabase';

export type Status = 'pagi' | 'malam' | 'off' | 'cuti' | 'izin' | 'sakit';

export type Sel = { status: Status; sumber: string };

export type Kolom = { id: string; nama: string; grup: string | null };

export type JadwalBulan = { kolom: Kolom[]; sel: Map<string, Sel>; min: number; maks: number | null };

export type Tampilan = 'tabel' | 'kalender' | 'harian';

export const DAFTAR_STATUS: { id: Status; teks: string }[] = [
  { id: 'pagi', teks: 'Pagi' },
  { id: 'malam', teks: 'Malam' },
  { id: 'off', teks: 'Off' },
  { id: 'cuti', teks: 'Cuti' },
  { id: 'izin', teks: 'Izin' },
  { id: 'sakit', teks: 'Sakit' }
];

export const PILIHAN_TAMPILAN: { id: Tampilan; teks: string }[] = [
  { id: 'tabel', teks: 'Tabel' },
  { id: 'kalender', teks: 'Kalender' },
  { id: 'harian', teks: 'Harian' }
];

const KUNCI_TAMPILAN = 'tampilan-jadwal';

function kunciTampilan(peran?: string): string {
  return peran ? `${KUNCI_TAMPILAN}-${peran}` : KUNCI_TAMPILAN;
}

/** Pilihan terakhir di perangkat; bawaan selalu Tabel untuk semua peran. */
export function tampilanAwal(peran?: string): Tampilan {
  try {
    const simpan = localStorage.getItem(kunciTampilan(peran));
    if (simpan === 'tabel' || simpan === 'kalender' || simpan === 'harian') return simpan;
  } catch {
    // localStorage bisa diblokir; jatuh ke bawaan.
  }
  return 'tabel';
}

export function simpanTampilan(tampilan: Tampilan, peran?: string): void {
  try {
    localStorage.setItem(kunciTampilan(peran), tampilan);
  } catch {
    // Diblokir: pilihan hanya berlaku sampai halaman dimuat ulang.
  }
}

type BarisProfil = { id: string; nama: string };
type BarisAnggota = { profile_id: string; grup_rotasi: { nama: string } | null };
type BarisJadwal = { tanggal: string; profile_id: string; status: Status; sumber: string };

/**
 * Mengambil satu bulan sekaligus. Batas bawaan API 1000 baris; ±20 orang ≈ 620 baris.
 * Urutan kolom: per grup, lalu nama; orang tanpa grup ditaruh di akhir.
 */
export async function muatBulan(tahun: number, bulan: number): Promise<JadwalBulan> {
  const awal = `${tahun}-${String(bulan).padStart(2, '0')}-01`;
  const akhir = akhirBulan(tahun, bulan);
  // Sertakan sehari sebelum dan sesudah bulan: shift malam melewati tengah malam,
  // dan shift malam tanggal terakhir bulan sebelumnya masih berjalan pada tanggal 1.
  const awalRentang = tambahHari(awal, -1);
  const akhirRentang = tambahHari(akhir, 1);

  const [jadwal, profil, anggota, aturan] = await Promise.all([
    supabase.rpc('jadwal_rentang', { p_dari: awalRentang, p_sampai: akhirRentang }),
    supabase.from('profiles').select('id, nama').eq('aktif', true),
    supabase.from('anggota_grup').select('profile_id, grup_rotasi ( nama )'),
    supabase.from('aturan').select('kunci, nilai').in('kunci', ['min_per_shift', 'maks_shift_berturut'])
  ]);

  const galat = jadwal.error ?? profil.error ?? anggota.error ?? aturan.error;
  if (galat) throw new Error(galat.message);

  const sel = new Map<string, Sel>();
  const adaBaris = new Set<string>();
  for (const j of (jadwal.data ?? []) as BarisJadwal[]) {
    sel.set(`${j.tanggal}|${j.profile_id}`, { status: j.status, sumber: j.sumber });
    if (j.tanggal >= awal && j.tanggal <= akhir) adaBaris.add(j.profile_id);
  }

  const grupPer = new Map<string, string>();
  for (const a of (anggota.data ?? []) as unknown as BarisAnggota[]) {
    if (a.grup_rotasi) grupPer.set(a.profile_id, a.grup_rotasi.nama);
  }

  // Muncul bila anggota grup rotasi (walau bulan ini tanpa data), atau punya baris
  // bulan ini (mis. supervisor dengan penyimpangan). Orang ikut_rotasi tanpa grup
  // tidak ditampilkan sebagai kolom kosong.
  const kolom: Kolom[] = ((profil.data ?? []) as BarisProfil[])
    .filter((o) => grupPer.has(o.id) || adaBaris.has(o.id))
    .map((o) => ({ id: o.id, nama: o.nama, grup: grupPer.get(o.id) ?? null }))
    .sort(urutKolom);

  type BarisAturan = { kunci: string; nilai: string | null };
  const aturanMap = new Map<string, string | null>(
    ((aturan.data ?? []) as BarisAturan[]).map((a) => [a.kunci, a.nilai])
  );
  const min = Number(aturanMap.get('min_per_shift') ?? 2) || 2;
  const maks = aturanMap.has('maks_shift_berturut') && aturanMap.get('maks_shift_berturut')
    ? Number(aturanMap.get('maks_shift_berturut'))
    : null;

  return { kolom, sel, min, maks };
}

export function selDari(jadwal: JadwalBulan, tanggal: string, profileId: string): Sel | undefined {
  return jadwal.sel.get(`${tanggal}|${profileId}`);
}

export type Ubah = {
  tanggal: string;
  profileId: string;
  status: Status;
  catatan?: string;
};

/** Tulis penyimpangan manual. RLS menolak siapa pun selain admin/supervisor. */
export async function simpanOverride(u: Ubah, oleh: string): Promise<void> {
  const { error } = await supabase.from('shift_override').upsert({
    tanggal: u.tanggal,
    profile_id: u.profileId,
    status: u.status,
    sumber: 'manual',
    referensi_id: null,
    catatan: u.catatan?.trim() || null,
    dibuat_oleh: oleh
  });
  if (error) throw new Error(error.message);
}

/** Hapus penyimpangan: tanggal itu kembali mengikuti rotasi. */
export async function hapusOverride(tanggal: string, profileId: string): Promise<void> {
  const { error } = await supabase
    .from('shift_override')
    .delete()
    .eq('tanggal', tanggal)
    .eq('profile_id', profileId);
  if (error) throw new Error(error.message);
}

function urutKolom(a: Kolom, b: Kolom): number {
  if (a.grup !== b.grup) {
    if (a.grup === null) return 1;
    if (b.grup === null) return -1;
    return a.grup.localeCompare(b.grup, 'id');
  }
  return a.nama.localeCompare(b.nama, 'id');
}