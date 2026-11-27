import { supabase } from './supabase';
import { tampilTanggal } from './tanggal';

export type BarisRiwayat = {
  id: number;
  tabel: string;
  aksi: 'INSERT' | 'UPDATE' | 'DELETE' | string;
  sebelum: Record<string, unknown> | null;
  sesudah: Record<string, unknown> | null;
  oleh: string | null;
  waktu: string;
};

const LABEL_TABEL: Record<string, string> = {
  shift_override: 'Perubahan Jadwal',
  tukar_shift: 'Tukar Shift',
  pengajuan_absen: 'Pengajuan Absen',
  anggota_grup: 'Anggota Grup',
  grup_periode: 'Periode Grup',
  grup_rotasi: 'Grup Rotasi',
  pola_rotasi: 'Pola Rotasi',
  profiles: 'Profil Pengguna',
  aturan: 'Aturan',
  wewenang_supervisor: 'Wewenang Supervisor'
};

const LABEL_AKSI: Record<string, string> = {
  INSERT: 'Tambah',
  UPDATE: 'Ubah',
  DELETE: 'Hapus'
};

const LABEL_KOLOM: Record<string, string> = {
  id: 'ID',
  profile_id: 'Pegawai',
  pemohon_id: 'Pemohon',
  rekan_id: 'Rekan',
  pengganti_id: 'Pengganti',
  dibuat_oleh: 'Dibuat oleh',
  diproses_oleh: 'Diproses oleh',
  supervisor_id: 'Supervisor',
  grup_id: 'Grup',
  pola_id: 'Pola',
  referensi_id: 'Referensi',
  tanggal: 'Tanggal',
  tanggal_1: 'Tanggal 1',
  tanggal_2: 'Tanggal 2',
  tanggal_mulai: 'Tanggal mulai',
  tanggal_selesai: 'Tanggal selesai',
  tanggal_acuan: 'Tanggal acuan',
  berlaku_dari: 'Berlaku dari',
  berlaku_sampai: 'Berlaku sampai',
  offset_hari: 'Offset hari',
  status: 'Status',
  sumber: 'Sumber',
  jenis: 'Jenis',
  alasan: 'Alasan',
  catatan: 'Catatan',
  catatan_proses: 'Catatan proses',
  disetujui_rekan: 'Disetujui rekan',
  bukti_path: 'Berkas bukti',
  nama: 'Nama',
  username: 'Username',
  sandi: 'Sandi',
  peran: 'Peran',
  sub_peran: 'Sub peran',
  ikut_rotasi: 'Ikut rotasi',
  aktif: 'Aktif',
  wajib_ganti_sandi: 'Wajib ganti sandi',
  urutan: 'Urutan',
  kunci: 'Aturan',
  nilai: 'Nilai',
  keterangan: 'Keterangan'
};

const KOLOM_ORANG = new Set([
  'profile_id',
  'pemohon_id',
  'rekan_id',
  'pengganti_id',
  'dibuat_oleh',
  'diproses_oleh',
  'supervisor_id'
]);

export function labelTabel(tabel: string): string {
  return LABEL_TABEL[tabel] ?? tabel.replaceAll('_', ' ');
}

export function labelAksi(aksi: string): string {
  return LABEL_AKSI[aksi] ?? aksi;
}

function labelKolom(kolom: string): string {
  return LABEL_KOLOM[kolom] ?? kolom.replaceAll('_', ' ');
}

export async function muatRiwayat(batas = 100): Promise<BarisRiwayat[]> {
  const { data, error } = await supabase
    .from('riwayat_perubahan')
    .select('id, tabel, aksi, sebelum, sesudah, oleh, waktu')
    .order('waktu', { ascending: false })
    .limit(batas);
  if (error) throw new Error(error.message);
  return (data ?? []) as BarisRiwayat[];
}

function nilaiTeks(
  kolom: string,
  v: unknown,
  profilMap: Record<string, string>
): string {
  if (v === null || v === undefined || v === '') return '–';
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  if (Array.isArray(v)) return v.map((x) => String(x).toUpperCase()).join(' → ');
  if (typeof v === 'object') return JSON.stringify(v);

  const s = String(v);
  if (KOLOM_ORANG.has(kolom) && profilMap[s]) return profilMap[s];
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return tampilTanggal(s);
  if (kolom === 'kunci') return s.replaceAll('_', ' ');
  return s;
}

export function ringkasanPerubahan(
  aksi: string,
  sebelum: Record<string, unknown> | null,
  sesudah: Record<string, unknown> | null,
  profilMap: Record<string, string> = {}
): string {
  const abaikan = new Set(['id', 'dibuat_pada', 'diproses_pada', 'updated_at', 'referensi_id']);
  if (aksi === 'INSERT' && sesudah) {
    return Object.entries(sesudah)
      .filter(([k, v]) => !abaikan.has(k) && v !== null && v !== '')
      .slice(0, 6)
      .map(([k, v]) => `${labelKolom(k)}: ${nilaiTeks(k, v, profilMap)}`)
      .join(' · ');
  }
  if (aksi === 'DELETE' && sebelum) {
    return Object.entries(sebelum)
      .filter(([k, v]) => !abaikan.has(k) && v !== null && v !== '')
      .slice(0, 6)
      .map(([k, v]) => `${labelKolom(k)}: ${nilaiTeks(k, v, profilMap)}`)
      .join(' · ');
  }
  if (aksi === 'UPDATE' && sebelum && sesudah) {
    const beda = Object.keys({ ...sebelum, ...sesudah })
      .filter(
        (k) =>
          !abaikan.has(k) &&
          nilaiTeks(k, sebelum[k], profilMap) !== nilaiTeks(k, sesudah[k], profilMap)
      )
      .map(
        (k) =>
          `${labelKolom(k)}: ${nilaiTeks(k, sebelum[k], profilMap)} → ${nilaiTeks(k, sesudah[k], profilMap)}`
      );
    return beda.length > 0 ? beda.join(' · ') : 'Tidak ada kolom berubah';
  }
  return '–';
}
