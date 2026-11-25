const ZONA = 'Asia/Jakarta';
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

/** Mengubah teks YYYY-MM-DD menjadi Date pada tengah malam UTC (tanpa zona lokal). */
function keTanggal(tanggal: string): Date {
  const [tahun, bulan, hari] = tanggal.split('-').map(Number);
  return new Date(Date.UTC(tahun, bulan - 1, hari));
}

function dariTanggal(tanggal: Date): string {
  const bulan = String(tanggal.getUTCMonth() + 1).padStart(2, '0');
  const hari = String(tanggal.getUTCDate()).padStart(2, '0');
  return `${tanggal.getUTCFullYear()}-${bulan}-${hari}`;
}

/** Teks tanggal hari ini di Asia/Jakarta, bukan tanggal UTC server. */
export function hariIni(sekarang: Date = new Date()): string {
  return waktuJakarta(sekarang).tanggal;
}

/** Tanggal dan jam di Asia/Jakarta. Dipakai banner dan uji tengah malam. */
export function waktuJakarta(sekarang: Date = new Date()): {
  tanggal: string;
  jam: number;
  menit: number;
} {
  const bagian = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(sekarang);

  const ambil = (jenis: string) => Number(bagian.find((b) => b.type === jenis)?.value);

  return {
    tanggal: `${ambil('year')}-${String(ambil('month')).padStart(2, '0')}-${String(ambil('day')).padStart(2, '0')}`,
    jam: ambil('hour') % 24,
    menit: ambil('minute')
  };
}

export function tambahHari(tanggal: string, jumlah: number): string {
  const hasil = keTanggal(tanggal);
  hasil.setUTCDate(hasil.getUTCDate() + jumlah);
  return dariTanggal(hasil);
}

export function akhirBulan(tahun: number, bulan: number): string {
  return dariTanggal(new Date(Date.UTC(tahun, bulan, 0)));
}

export function labelTanggal(tanggal: string): string {
  const hasil = keTanggal(tanggal);
  return `${hasil.getUTCDate()} ${HARI[hasil.getUTCDay()]}`;
}

/** Tampilan untuk pengguna: DD/MM/YYYY. Penyimpanan tetap YYYY-MM-DD. */
export function tampilTanggal(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split('-');
  return `${hari}/${bulan}/${tahun}`;
}

export function labelBulan(tahun: number, bulan: number): string {
  return `${BULAN[bulan - 1]} ${tahun}`;
}

/** Waktu untuk daftar pemberitahuan: "26/11/2026 14:30" menurut Asia/Jakarta. */
export function tampilWaktu(iso: string): string {
  const w = waktuJakarta(new Date(iso));
  return `${tampilTanggal(w.tanggal)} ${String(w.jam).padStart(2, '0')}:${String(w.menit).padStart(2, '0')}`;
}

/** 0 = Minggu, 6 = Sabtu. */
export function hariMinggu(tanggal: string): number {
  return keTanggal(tanggal).getUTCDay();
}

/** "Kamis, 12 November 2026" untuk judul tampilan Harian. */
export function labelPanjang(tanggal: string): string {
  const d = keTanggal(tanggal);
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Semua tanggal dalam satu bulan, urut naik. */
export function daftarTanggal(tahun: number, bulan: number): string[] {
  const jumlah = Number(akhirBulan(tahun, bulan).slice(8));
  const awalan = `${tahun}-${String(bulan).padStart(2, '0')}-`;
  return Array.from({ length: jumlah }, (_, i) => awalan + String(i + 1).padStart(2, '0'));
}
