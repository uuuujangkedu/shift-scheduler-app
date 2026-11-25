import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  akhirBulan,
  daftarTanggal,
  hariIni,
  hariMinggu,
  labelBulan,
  labelPanjang,
  labelTanggal,
  tambahHari,
  tampilTanggal,
  tampilWaktu,
  waktuJakarta
} from './tanggal.ts';

test('tambahHari', () => {
  assert.equal(tambahHari('2026-12-31', 1), '2027-01-01');
  assert.equal(tambahHari('2026-11-30', 1), '2026-12-01');
  assert.equal(tambahHari('2026-11-12', -1), '2026-11-11');
});

test('labelTanggal', () => {
  assert.equal(labelTanggal('2026-11-12'), '12 Kamis');
  assert.equal(labelTanggal('2026-12-01'), '1 Selasa');
});

test('akhirBulan', () => {
  assert.equal(akhirBulan(2026, 11), '2026-11-30');
  assert.equal(akhirBulan(2026, 12), '2026-12-31');
});

test('tampilTanggal memakai DD/MM/YYYY tanpa mengubah teks tersimpan', () => {
  assert.equal(tampilTanggal('2026-11-12'), '12/11/2026');
  assert.equal(tampilTanggal('2026-01-05'), '05/01/2026');
});

test('tampilWaktu menampilkan tanggal dan jam Jakarta', () => {
  // 2026-11-26 07:30 UTC = 14:30 WIB.
  assert.equal(tampilWaktu('2026-11-26T07:30:00Z'), '26/11/2026 14:30');
  // 25 Nov 22:00 UTC = 26 Nov 05:00 WIB (melintasi tanggal).
  assert.equal(tampilWaktu('2026-11-25T22:00:00Z'), '26/11/2026 05:00');
});

test('labelBulan dan daftarTanggal', () => {
  assert.equal(labelBulan(2026, 11), 'November 2026');
  assert.equal(labelBulan(2026, 12), 'Desember 2026');

  const november = daftarTanggal(2026, 11);
  assert.equal(november.length, 30);
  assert.equal(november[0], '2026-11-01');
  assert.equal(november[29], '2026-11-30');

  const desember = daftarTanggal(2026, 12);
  assert.equal(desember.length, 31);
  assert.equal(desember[30], '2026-12-31');

  const februari = daftarTanggal(2028, 2); // tahun kabisat
  assert.equal(februari.length, 29);
});

test('hariMinggu dan labelPanjang', () => {
  assert.equal(hariMinggu('2026-11-12'), 4); // Kamis
  assert.equal(hariMinggu('2026-11-01'), 0); // Minggu
  assert.equal(labelPanjang('2026-11-12'), 'Kamis, 12 November 2026');
  assert.equal(labelPanjang('2026-12-31'), 'Kamis, 31 Desember 2026');
});

test('waktuJakarta melewati tengah malam Jakarta', () => {
  // 2026-11-12T17:30Z = 2026-11-13 00:30 WIB
  const lewat = waktuJakarta(new Date('2026-11-12T17:30:00Z'));
  assert.equal(lewat.tanggal, '2026-11-13');
  assert.equal(lewat.jam, 0);
  assert.equal(lewat.menit, 30);

  // 2026-11-12T16:59Z = 2026-11-12 23:59 WIB
  const hampir = waktuJakarta(new Date('2026-11-12T16:59:00Z'));
  assert.equal(hampir.tanggal, '2026-11-12');
  assert.equal(hampir.jam, 23);
  assert.equal(hampir.menit, 59);
});

test('hariIni memakai tanggal Jakarta, bukan UTC', () => {
  // 00:30 WIB tanggal 13 November = 17:30 UTC tanggal 12 November
  assert.equal(hariIni(new Date('2026-11-12T17:30:00Z')), '2026-11-13');
  assert.equal(hariIni(new Date('2026-11-12T16:59:00Z')), '2026-11-12');
});
