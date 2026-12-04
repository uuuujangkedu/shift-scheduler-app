// Dipakai bersama oleh Edge Function admin-*. Satu-satunya tempat service_role dipakai.
import { createClient } from 'npm:@supabase/supabase-js@2';

/**
 * Origin yang diizinkan dibaca dari env var ALLOWED_ORIGINS (koma-pisah).
 * Jika tidak diset, fallback ke '*' agar tidak langsung break saat deploy baru.
 * Tambahkan di Supabase Edge Function secrets:
 *   ALLOWED_ORIGINS=https://your-app.vercel.app,https://preview-xxx.vercel.app
 */
const _originIzin = (() => {
  const raw = Deno.env.get('ALLOWED_ORIGINS') ?? '';
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
})();

export const corsUntuk = (req: Request) => {
  const asal = req.headers.get('Origin') ?? '';
  const izin =
    _originIzin.length === 0
      ? asal || '*'
      : _originIzin.includes(asal)
        ? asal
        : _originIzin[0];
  return {
    'Access-Control-Allow-Origin': izin,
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

/**
 * Sub peran sah bila terdaftar di tabel `sub_peran_pilihan` (dikelola lewat
 * "Kelola sub peran") atau termasuk nilai bawaan. Tidak peka huruf besar/kecil.
 */
export async function subPeranSah(admin: any, nama: string): Promise<boolean> {
  const { data } = await admin.from('sub_peran_pilihan').select('nama');
  const daftar = new Set<string>(['security', 'planner', 'admin']);
  for (const r of data ?? []) daftar.add(String(r.nama).trim().toLowerCase());
  return daftar.has(nama);
}

/** Cari profil berdasarkan id atau username. */
export async function cariProfil(admin: any, id?: string, username?: string) {
  const q = admin.from('profiles').select('id, username, nama');
  const { data } = id ? await q.eq('id', id).single() : await q.eq('username', username).single();
  return data as { id: string; username: string; nama: string } | null;
}
