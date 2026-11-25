// Dipakai bersama oleh Edge Function admin-*. Satu-satunya tempat service_role dipakai.
import { createClient } from 'npm:@supabase/supabase-js@2';

/** ALLOWED_ORIGIN boleh berisi beberapa alamat, dipisah koma (produksi + preview Vercel). */
const diizinkan = (Deno.env.get('ALLOWED_ORIGIN') ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const corsUntuk = (req: Request) => {
  const asal = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': diizinkan.includes(asal) ? asal : (diizinkan[0] ?? '*'),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    Vary: 'Origin'
  };
};

export const balas = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsUntuk(req), 'Content-Type': 'application/json' }
  });

export const preflight = (req: Request) => new Response('ok', { headers: corsUntuk(req) });

/** Klien admin (service_role). Hanya boleh dipakai di Edge Function. */
const klien = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

/** Pemanggil harus admin aktif. Mengembalikan Response galat bila tidak. */
export async function adminSaja(req: Request) {
  const admin = klien();

  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const {
    data: { user }
  } = await admin.auth.getUser(token);
  if (!user) return { galat: balas(req, 401, { error: 'Belum masuk' }) };

  const { data: pemanggil } = await admin
    .from('profiles')
    .select('peran, aktif')
    .eq('id', user.id)
    .single();

  if (!pemanggil?.aktif || pemanggil.peran !== 'admin') {
    return { galat: balas(req, 403, { error: 'Khusus admin' }) };
  }

  return { admin, uid: user.id };
}

/** Cari profil berdasarkan id atau username. */
export async function cariProfil(admin: any, id?: string, username?: string) {
  const q = admin.from('profiles').select('id, username, nama');
  const { data } = id ? await q.eq('id', id).single() : await q.eq('username', username).single();
  return data as { id: string; username: string; nama: string } | null;
}
