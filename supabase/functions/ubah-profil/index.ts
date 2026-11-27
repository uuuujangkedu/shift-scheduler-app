import { createClient } from 'npm:@supabase/supabase-js@2';
import { balas, preflight } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung' });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const {
    data: { user }
  } = await admin.auth.getUser(token);
  if (!user) return balas(req, 401, { error: 'Belum masuk' });

  const { data: pemanggil } = await admin
    .from('profiles')
    .select('id, username, aktif')
    .eq('id', user.id)
    .maybeSingle();

  if (!pemanggil?.aktif) {
    return balas(req, 403, { error: 'Akun tidak aktif' });
  }

  const { username } = await req.json();
  const usernameBaru = String(username ?? '').trim().toLowerCase();

  if (!/^[a-z0-9._-]{2,32}$/.test(usernameBaru)) {
    return balas(req, 400, {
      error: 'Username tidak valid (huruf kecil, angka, titik, strip, 2–32 karakter)'
    });
  }

  if (usernameBaru === pemanggil.username) {
    return balas(req, 200, { username: usernameBaru });
  }

  const { data: duplikat } = await admin
    .from('profiles')
    .select('id')
    .eq('username', usernameBaru)
    .neq('id', user.id)
    .maybeSingle();

  if (duplikat) {
    return balas(req, 400, { error: 'Username sudah dipakai pengguna lain' });
  }

  const emailDomain = Deno.env.get('EMAIL_DOMAIN');
  if (emailDomain) {
    const { error: eAuth } = await admin.auth.admin.updateUserById(user.id, {
      email: `${usernameBaru}@${emailDomain}`,
      email_confirm: true
    });
    if (eAuth) return balas(req, 400, { error: eAuth.message });
  }

  return balas(req, 200, { username: usernameBaru });
});
