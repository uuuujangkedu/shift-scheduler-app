import ExcelJS from 'exceljs';
import type { JadwalBulan, Status } from '$lib/jadwal';
import type { BarisRekap } from '$lib/rekap';
import { daftarTanggal, labelBulan, tampilTanggal } from '$lib/tanggal';

const WARNA_STATUS: Record<Status, { fill: string; font: string }> = {
  pagi: { fill: 'FFF7DE94', font: 'FF3B2A00' },
  malam: { fill: 'FF1F2D4D', font: 'FFFFFFFF' },
  off: { fill: 'FFE9E6DE', font: 'FF5A626B' },
  cuti: { fill: 'FFF0D9D5', font: 'FF5C1A12' },
  izin: { fill: 'FFF0D9D5', font: 'FF5C1A12' },
  sakit: { fill: 'FFF0D9D5', font: 'FF5C1A12' }
};

function unduhBlob(blob: Blob, namaBerkas: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas;
  a.click();
  URL.revokeObjectURL(url);
}

export async function eksporJadwalExcel(
  tahun: number,
  bulan: number,
  jadwal: JadwalBulan,
  rekap: BarisRekap[]
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Jadwal Shift';

  // Sheet 1: Jadwal
  const wsJadwal = wb.addWorksheet('Jadwal', {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }]
  });

  const kepalaJadwal = ['Tanggal', ...jadwal.kolom.map((k) => k.nama)];
  const barisKepala = wsJadwal.addRow(kepalaJadwal);
  barisKepala.font = { bold: true };

  for (const tgl of daftarTanggal(tahun, bulan)) {
    const nilaiBaris = [
      tampilTanggal(tgl),
      ...jadwal.kolom.map((k) => {
        const s = jadwal.sel.get(`${tgl}|${k.id}`)?.status;
        return s ? s.toUpperCase() : '-';
      })
    ];
    const row = wsJadwal.addRow(nilaiBaris);
    jadwal.kolom.forEach((k, idx) => {
      const s = jadwal.sel.get(`${tgl}|${k.id}`)?.status;
      if (!s) return;
      const warna = WARNA_STATUS[s];
      const cell = row.getCell(idx + 2);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: warna.fill } };
      cell.font = { color: { argb: warna.font }, bold: s !== 'off' };
      cell.alignment = { horizontal: 'center' };
    });
  }

  wsJadwal.getColumn(1).width = 14;
  for (let i = 2; i <= kepalaJadwal.length; i++) {
    wsJadwal.getColumn(i).width = 12;
  }

  // Sheet 2: Rekap
  const wsRekap = wb.addWorksheet('Rekap', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });
  wsRekap.addRow([`Rekap Bulanan — ${labelBulan(tahun, bulan)}`]).font = { bold: true };
  const kepalaRekap = wsRekap.addRow([
    'Nama',
    'Pagi',
    'Malam',
    'Off',
    'Cuti',
    'Izin',
    'Sakit',
    'Total jam'
  ]);
  kepalaRekap.font = { bold: true };

  for (const r of rekap) {
    wsRekap.addRow([
      r.nama,
      r.jml_pagi,
      r.jml_malam,
      r.jml_off,
      r.jml_cuti,
      r.jml_izin,
      r.jml_sakit,
      r.total_jam
    ]);
  }
  wsRekap.getColumn(1).width = 22;

  const buffer = await wb.xlsx.writeBuffer();
  const namaBerkas = `jadwal-shift-${tahun}-${String(bulan).padStart(2, '0')}.xlsx`;
  unduhBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }),
    namaBerkas
  );
}
