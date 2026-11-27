const PALET_USER = [
  '#2563EB',
  '#059669',
  '#D97706',
  '#DB2777',
  '#7C3AED',
  '#0D9488',
  '#EA580C',
  '#4F46E5',
  '#0891B2',
  '#65A30D',
  '#E11D48',
  '#0284C7'
];

/** Menghasilkan warna aksen yang konsisten berdasarkan ID pengguna. */
export function warnaUser(id: string): string {
  if (!id) return PALET_USER[0];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return PALET_USER[Math.abs(hash) % PALET_USER.length];
}
