import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { JadwalBulan, Status } from '$lib/jadwal';
import type { BarisRekap } from '$lib/rekap';
import { daftarTanggal, hariIni, labelBulan, tampilTanggal } from '$lib/tanggal';

const WARNA_PDF: Record<Status, { fill: [number, number, number]; text: [number, number, number] }> =
  {
    pagi: { fill: [247, 222, 148], text: [59, 42, 0] },
    malam: { fill: [31, 45, 77], text: [255, 255, 255] },
    off: { fill: [233, 230, 222], text: [90, 98, 107] },
    cuti: { fill: [240, 217, 213], text: [92, 26, 18] },
    izin: { fill: [240, 217, 213], text: [92, 26, 18] },
    sakit: { fill: [240, 217, 213], text: [92, 26, 18] }
  };

export function eksporJadwalPdf(
  tahun: number,
  bulan: number,
  jadwal: JadwalBulan,
  rekap: BarisRekap[]
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const judul = `Jadwal Shift — ${labelBulan(tahun, bulan)}`;
  const tanggalCetak = `Dicetak pada ${tampilTanggal(hariIni())}`;

  doc.setFontSize(13);
  doc.text(judul, 14, 14);

  const head = [['Tanggal', ...jadwal.kolom.map((k) => k.nama)]];
  const body = daftarTanggal(tahun, bulan).map((tgl) => [
    tampilTanggal(tgl),
    ...jadwal.kolom.map((k) => {
      const s = jadwal.sel.get(`${tgl}|${k.id}`)?.status;
      return s ? s.toUpperCase() : '-';
    })
  ]);

  autoTable(doc, {
    head,
    body,
    startY: 18,
    styles: { fontSize: 7, cellPadding: 1.5, halign: 'center' },
    headStyles: { fillColor: [10, 90, 140], textColor: [255, 255, 255] },
    columnStyles: { 0: { halign: 'left', cellWidth: 22 } },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index > 0) {
        const teks = String(data.cell.raw ?? '').toLowerCase() as Status;
        const warna = WARNA_PDF[teks];
        if (warna) {
          data.cell.styles.fillColor = warna.fill;
          data.cell.styles.textColor = warna.text;
        }
      }
    }
  });

  if (rekap.length > 0) {
    doc.addPage();
    doc.setFontSize(13);
    doc.text(`Rekap Bulanan — ${labelBulan(tahun, bulan)}`, 14, 14);
    autoTable(doc, {
      head: [['Nama', 'Pagi', 'Malam', 'Off', 'Cuti', 'Izin', 'Sakit', 'Total jam']],
      body: rekap.map((r) => [
        r.nama,
        r.jml_pagi,
        r.jml_malam,
        r.jml_off,
        r.jml_cuti,
        r.jml_izin,
        r.jml_sakit,
        r.total_jam
      ]),
      startY: 18,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [10, 90, 140], textColor: [255, 255, 255] }
    });
  }

  const jumlahHalaman = doc.getNumberOfPages();
  for (let i = 1; i <= jumlahHalaman; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(90);
    doc.text(tanggalCetak, 14, doc.internal.pageSize.getHeight() - 8);
  }

  doc.save(`jadwal-shift-${tahun}-${String(bulan).padStart(2, '0')}.pdf`);
}
