import { test } from 'node:test';
import assert from 'node:assert/strict';
import { akhirBulan, hariIni, labelTanggal, tambahHari, tampilTanggal } from './tanggal.ts';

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

test('tampilTanggal memakai DD-MM-YYYY tanpa mengubah teks tersimpan', () => {
  assert.equal(tampilTanggal('2026-11-12'), '12-11-2026');
  assert.equal(tampilTanggal('2026-01-05'), '05-01-2026');
});

test('hariIni memakai tanggal Jakarta, bukan UTC', () => {
  // 00:30 WIB tanggal 13 November = 17:30 UTC tanggal 12 November
  assert.equal(hariIni(new Date('2026-11-12T17:30:00Z')), '2026-11-13');
  assert.equal(hariIni(new Date('2026-11-12T16:59:00Z')), '2026-11-12');
});
