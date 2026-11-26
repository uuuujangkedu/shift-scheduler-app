import ExcelJS from 'exceljs';
import { supabase } from '$lib/supabase';
import { hariIni } from '$lib/tanggal';

const TABEL_CADANGAN = [
  'profiles',
  'pola_rotasi',
  'grup_rotasi',
  'grup_periode',
  'anggota_grup',
  'shift_override',
  'aturan',
  'wewenang_supervisor',
  'tukar_shift',
  'pengajuan_absen',
  'riwayat_perubahan'
] as const;

function selNilai(v: unknown): string | number | boolean {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
  return JSON.stringify(v);
}

export async function eksporCadanganExcel(): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Jadwal Shift';

  const hasil = await Promise.all(
    TABEL_CADANGAN.map(async (nama) => {
      const { data, error } = await supabase.from(nama).select('*');
      if (error) throw new Error(`Gagal membaca tabel ${nama}: ${error.message}`);
      return { nama, baris: (data ?? []) as Record<string, unknown>[] };
    })
  );

  for (const { nama, baris } of hasil) {
    const ws = wb.addWorksheet(nama, {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    if (baris.length === 0) {
      ws.addRow(['(kosong)']);
      continue;
    }
    const kolom = Object.keys(baris[0]);
    const header = ws.addRow(kolom);
    header.font = { bold: true };
    for (const item of baris) {
      ws.addRow(kolom.map((k) => selNilai(item[k])));
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cadangan-jadwal-shift-${hariIni()}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
