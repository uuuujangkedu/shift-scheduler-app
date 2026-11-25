import { supabase } from './supabase';

export type Supervisor = { id: string; nama: string; username: string };
export type Wewenang = { supervisor_id: string; grup_id: number };

export async function muatWewenang(): Promise<{
  supervisor: Supervisor[];
  grup: { id: number; nama: string }[];
  wewenang: Wewenang[];
}> {
  const [supervisor, grup, wewenang] = await Promise.all([
    supabase.from('profiles').select('id, nama, username').eq('peran', 'supervisor').eq('aktif', true).order('nama'),
    supabase.from('grup_rotasi').select('id, nama').order('nama'),
    supabase.from('wewenang_supervisor').select('supervisor_id, grup_id')
  ]);
  const error = supervisor.error ?? grup.error ?? wewenang.error;
  if (error) throw new Error(error.message);
  return {
    supervisor: (supervisor.data ?? []) as Supervisor[],
    grup: (grup.data ?? []) as { id: number; nama: string }[],
    wewenang: (wewenang.data ?? []) as Wewenang[]
  };
}

export async function tetapkanWewenang(supervisorId: string, grupId: number, aktif: boolean) {
  if (aktif) {
    const { error } = await supabase.from('wewenang_supervisor').upsert({
      supervisor_id: supervisorId,
      grup_id: grupId
    });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase
    .from('wewenang_supervisor')
    .delete()
    .eq('supervisor_id', supervisorId)
    .eq('grup_id', grupId);
  if (error) throw new Error(error.message);
}
