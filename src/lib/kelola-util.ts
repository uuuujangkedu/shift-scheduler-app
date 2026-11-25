import type { Pengguna } from './kelola-types';

export function saranUsername(username: string, pengguna: Pick<Pengguna, 'username'>[]): string[] {
  const dasar = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const ada = new Set(pengguna.map((p) => p.username));
  if (!dasar || !ada.has(dasar)) return dasar ? [dasar] : [];
  return [1, 2, 3].map((angka) => `${dasar}${angka}`).filter((nama) => !ada.has(nama));
}
