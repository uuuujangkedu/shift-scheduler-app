export type Tema = 'terang' | 'gelap';

const KUNCI_TEMA = 'tema-jadwal';

export function temaTersimpan(): Tema | null {
  try {
    const nilai = localStorage.getItem(KUNCI_TEMA);
    if (nilai === 'terang' || nilai === 'gelap') return nilai;
  } catch {
    // localStorage bisa diblokir; gunakan preferensi sistem.
  }
  return null;
}

export function temaAktif(): Tema {
  const tersimpan = temaTersimpan();
  if (tersimpan) return tersimpan;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'gelap';
  }
  return 'terang';
}

export function terapkanTema(tema: Tema): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.tema = tema;
  }
  try {
    localStorage.setItem(KUNCI_TEMA, tema);
  } catch {
    // Abaikan jika penyimpanan lokal diblokir.
  }
}
