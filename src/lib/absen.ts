import { supabase } from './supabase';

export type Absen = {
  id: number;
  profile_id: string;
  jenis: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  alasan: string | null;
  bukti_path: string | null;
  pengganti_id: string | null;
  status: string;
  diproses_oleh: string | null;
  catatan_proses: string | null;
};

export type Pengganti = {
  profile_id: string;
  nama: string;
};

export async function muatAbsen(): Promise<Absen[]> {
  const { data, error } = await supabase
    .from('pengajuan_absen')
    .select(
      'id,profile_id,jenis,tanggal_mulai,tanggal_selesai,alasan,bukti_path,pengganti_id,status,diproses_oleh,catatan_proses'
    )
    .order('id', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Absen[];
}

export async function saranPengganti(tanggal: string): Promise<Pengganti[]> {
  const { data, error } = await supabase.rpc('saran_pengganti', {
    p_tanggal: tanggal,
    p_status: 'pagi'
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as Pengganti[];
}

export async function buatUrlBukti(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('bukti').createSignedUrl(path, 120);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? 'Gagal membuka bukti.');
  }
  return data.signedUrl;
}

export async function ajukanAbsen(
  jenis: string,
  mulai: string,
  selesai: string,
  alasan: string,
  bukti_path: string | null
): Promise<void> {
  const { error } = await supabase.rpc('ajukan_absen', {
    p_jenis: jenis,
    p_mulai: mulai,
    p_selesai: selesai,
    p_alasan: alasan || null,
    p_bukti_path: bukti_path
  });
  if (error) throw new Error(error.message);
}

export async function prosesAbsen(
  id: number,
  setuju: boolean,
  pengganti_id: string | null,
  catatan: string
): Promise<void> {
  const { error } = await supabase.rpc('proses_absen', {
    p_id: id,
    p_setuju: setuju,
    p_pengganti_id: pengganti_id,
    p_catatan: catatan || null
  });
  if (error) throw new Error(error.message);
}
