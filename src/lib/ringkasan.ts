import { supabase } from './supabase';

export type RingkasanDashboard = {
  pendingTukar: number;
  totalPeran: Record<string, number>;
  tukarTerakhir: { status: string; disetujui_rekan: boolean } | null;
};

export async function muatRingkasanDashboard(
  peran: string,
  saya: string
): Promise<RingkasanDashboard> {
  const hasil: RingkasanDashboard = {
    pendingTukar: 0,
    totalPeran: {},
    tukarTerakhir: null
  };

  if (peran === 'admin') {
    const [tukar, profil] = await Promise.all([
      supabase
        .from('tukar_shift')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'menunggu')
        .eq('disetujui_rekan', true),
      supabase.from('profiles').select('peran').eq('aktif', true)
    ]);

    hasil.pendingTukar = tukar.count ?? 0;
    for (const p of (profil.data ?? []) as { peran: string }[]) {
      hasil.totalPeran[p.peran] = (hasil.totalPeran[p.peran] ?? 0) + 1;
    }
  } else if (peran === 'supervisor') {
    const { count } = await supabase
      .from('tukar_shift')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'menunggu')
      .eq('disetujui_rekan', true);
    hasil.pendingTukar = count ?? 0;
  } else if (peran === 'karyawan' && saya) {
    const { data } = await supabase
      .from('tukar_shift')
      .select('status, disetujui_rekan')
      .or(`pemohon_id.eq.${saya},rekan_id.eq.${saya}`)
      .order('dibuat_pada', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      hasil.tukarTerakhir = {
        status: data.status,
        disetujui_rekan: Boolean(data.disetujui_rekan)
      };
    }
  }

  return hasil;
}
