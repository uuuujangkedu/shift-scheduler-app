import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Notifikasi = {
  id: number;
  jenis: string;
  judul: string;
  isi: string | null;
  tautan: string | null;
  dibaca_pada: string | null;
  dibuat_pada: string;
};

const KOLOM = 'id, jenis, judul, isi, tautan, dibaca_pada, dibuat_pada';
/** ponytail: 50 terbaru cukup untuk daftar; naikkan bila perlu riwayat panjang. */
const BATAS = 50;

export async function muatNotifikasi(): Promise<{ daftar: Notifikasi[]; belumDibaca: number }> {
  const [daftar, hitung] = await Promise.all([
    supabase
      .from('notifikasi')
      .select(KOLOM)
      .order('dibuat_pada', { ascending: false })
      .limit(BATAS),
    supabase
      .from('notifikasi')
      .select('id', { count: 'exact', head: true })
      .is('dibaca_pada', null)
  ]);

  const galat = daftar.error ?? hitung.error;
  if (galat) throw new Error(galat.message);

  return {
    daftar: (daftar.data ?? []) as Notifikasi[],
    belumDibaca: hitung.count ?? 0
  };
}

export async function tandaiDibaca(id: number): Promise<void> {
  const { error } = await supabase
    .from('notifikasi')
    .update({ dibaca_pada: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function tandaiSemuaDibaca(): Promise<void> {
  const { error } = await supabase
    .from('notifikasi')
    .update({ dibaca_pada: new Date().toISOString() })
    .is('dibaca_pada', null);
  if (error) throw new Error(error.message);
}

/** Langganan Realtime: panggil `tambah` tiap ada pemberitahuan baru untuk saya. */
export function langgananNotifikasi(
  userId: string,
  tambah: (n: Notifikasi) => void
): RealtimeChannel {
  return supabase
    .channel(`notifikasi-${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifikasi', filter: `penerima_id=eq.${userId}` },
      (muatan) => tambah(muatan.new as Notifikasi)
    )
    .subscribe();
}
