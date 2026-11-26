const KUNCI_AKTIVITAS = 'aktivitas-terakhir';

/** Batas tidak aktif 7 hari sebelum pengguna diminta masuk ulang. */
export const BATAS_IDLE_MS = 7 * 24 * 60 * 60 * 1000;

export function sudahKedaluwarsa(sekarang = Date.now()): boolean {
  try {
    const nilai = localStorage.getItem(KUNCI_AKTIVITAS);
    if (!nilai) return false;
    const terakhir = Number(nilai);
    if (!Number.isFinite(terakhir) || terakhir <= 0) return false;
    return sekarang - terakhir > BATAS_IDLE_MS;
  } catch {
    return false;
  }
}

export function catatAktivitas(sekarang = Date.now()): void {
  try {
    localStorage.setItem(KUNCI_AKTIVITAS, String(sekarang));
  } catch {
    // Abaikan bila localStorage diblokir.
  }
}

export function hapusAktivitas(): void {
  try {
    localStorage.removeItem(KUNCI_AKTIVITAS);
  } catch {
    // Abaikan bila localStorage diblokir.
  }
}
