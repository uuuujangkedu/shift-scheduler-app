import type { Status } from './jadwal';
import { supabase } from './supabase';
import { tambahHari } from './tanggal';

export type Grup = { id: number; nama: string };
export type Pola = { id: number; nama: string; urutan: Status[] };
export type Orang = { id: string; nama: string };

export type Periode = {
  id: number;
  grup_id: number;
  pola_id: number;
  tanggal_acuan: string;
  offset_hari: number;
  berlaku_dari: string;
  berlaku_sampai: string | null;
};

export type Anggota = {
  id: number;
  profile_id: string;
  grup_id: number;
  berlaku_dari: string;
  berlaku_sampai: string | null;
  nama: string;
};

export type Aturan = { kunci: string; nilai: string | null; keterangan: string | null };

export type DataKelola = {
  grup: Grup[];
  pola: Pola[];
  periode: Periode[];
  anggota: Anggota[];
  aturan: Aturan[];
  orang: Orang[];
};

type BarisAnggota = Omit<Anggota, 'nama'> & { profiles: { nama: string } | null };

export async function muatKelola(): Promise<DataKelola> {
  const [grup, pola, periode, anggota, aturan, orang] = await Promise.all([
    supabase.from('grup_rotasi').select('id, nama').order('id'),
    supabase.from('pola_rotasi').select('id, nama, urutan').order('id'),
    supabase
      .from('grup_periode')
      .select('id, grup_id, pola_id, tanggal_acuan, offset_hari, berlaku_dari, berlaku_sampai')
      .order('berlaku_dari'),
    supabase
      .from('anggota_grup')
      .select('id, profile_id, grup_id, berlaku_dari, berlaku_sampai, profiles ( nama )')
      .order('berlaku_dari'),
    supabase.from('aturan').select('kunci, nilai, keterangan').order('kunci'),
    supabase.from('profiles').select('id, nama').eq('aktif', true).order('nama')
  ]);

  const galat =
    grup.error ?? pola.error ?? periode.error ?? anggota.error ?? aturan.error ?? orang.error;
  if (galat) throw new Error(galat.message);

  return {
    grup: (grup.data ?? []) as Grup[],
    pola: (pola.data ?? []) as Pola[],
    periode: (periode.data ?? []) as Periode[],
    anggota: ((anggota.data ?? []) as unknown as BarisAnggota[]).map((a) => ({
      id: a.id,
      profile_id: a.profile_id,
      grup_id: a.grup_id,
      berlaku_dari: a.berlaku_dari,
      berlaku_sampai: a.berlaku_sampai,
      nama: a.profiles?.nama ?? '(tanpa nama)'
    })),
    aturan: (aturan.data ?? []) as Aturan[],
    orang: (orang.data ?? []) as Orang[]
  };
}

/** Nilai kosong disimpan sebagai null (`maks_shift_berturut` memakai null). */
export async function simpanAturan(nilai: { kunci: string; nilai: string }[]): Promise<void> {
  const baris = nilai.map((n) => ({ kunci: n.kunci, nilai: n.nilai.trim() || null }));
  const { error } = await supabase.from('aturan').upsert(baris, { onConflict: 'kunci' });
  if (error) throw new Error(error.message);
}

export async function ubahNamaGrup(id: number, nama: string): Promise<void> {
  const { error } = await supabase.from('grup_rotasi').update({ nama: nama.trim() }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function tambahPola(nama: string, urutan: Status[]): Promise<void> {
  const { error } = await supabase.from('pola_rotasi').insert({ nama: nama.trim(), urutan });
  if (error) throw new Error(error.message);
}

/** Buat grup sekaligus periodenya, agar anggota baru langsung punya jadwal. */
export async function tambahGrup(
  nama: string,
  polaId: number,
  offset: number,
  acuan: string,
  hari: string
): Promise<void> {
  const { data, error } = await supabase
    .from('grup_rotasi')
    .insert({ nama: nama.trim() })
    .select('id')
    .single();
  if (error) throw new Error(error.message);

  const { error: galatPeriode } = await supabase.from('grup_periode').insert({
    grup_id: (data as { id: number }).id,
    pola_id: polaId,
    tanggal_acuan: acuan,
    offset_hari: offset,
    berlaku_dari: hari
  });
  if (galatPeriode) throw new Error(galatPeriode.message);
}

/** Ubah pola/offset/acuan pada periode terbuka sebuah grup. */
export async function simpanPeriode(
  id: number,
  polaId: number,
  offset: number,
  acuan: string
): Promise<void> {
  const { error } = await supabase
    .from('grup_periode')
    .update({ pola_id: polaId, offset_hari: offset, tanggal_acuan: acuan })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

/**
 * Tempatkan orang di grup mulai `hari`. Riwayat dipertahankan: keanggotaan lama
 * ditutup sehari sebelumnya, keanggotaan yang belum berlaku dibuang. `grupId`
 * null berarti mengeluarkan orang dari rotasi.
 */
export async function tempatkanAnggota(
  profileId: string,
  grupId: number | null,
  hari: string
): Promise<void> {
  const kemarin = tambahHari(hari, -1);

  const tutup = await supabase
    .from('anggota_grup')
    .update({ berlaku_sampai: kemarin })
    .eq('profile_id', profileId)
    .is('berlaku_sampai', null)
    .lt('berlaku_dari', hari);
  if (tutup.error) throw new Error(tutup.error.message);

  const buang = await supabase
    .from('anggota_grup')
    .delete()
    .eq('profile_id', profileId)
    .is('berlaku_sampai', null)
    .gte('berlaku_dari', hari);
  if (buang.error) throw new Error(buang.error.message);

  if (grupId === null) return;

  const { error } = await supabase
    .from('anggota_grup')
    .insert({ profile_id: profileId, grup_id: grupId, berlaku_dari: hari });
  if (error) throw new Error(error.message);
}
