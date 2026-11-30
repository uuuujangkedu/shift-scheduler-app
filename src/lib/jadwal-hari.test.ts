import assert from 'node:assert/strict';
import test from 'node:test';
import { cakupanHari, hitungBerturut, kelompokHari, progresShift, saringKolom, shiftBerikutnya } from './jadwal-hari.ts';
import type { ShiftTerdekat } from './jadwal-hari.ts';
import type { Kolom, Sel, Status } from './jadwal';

const kolom = (id: string): Kolom => ({ id, nama: id, grup: 'Grup A' });

const jadwal = {
  kolom: [kolom('a'), kolom('b'), kolom('c'), kolom('d'), kolom('e')],
  sel: new Map<string, Sel>([
    ['2026-11-12|a', { status: 'malam', sumber: 'rotasi' }],
    ['2026-11-12|b', { status: 'malam', sumber: 'rotasi' }],
    ['2026-11-12|c', { status: 'pagi', sumber: 'rotasi' }],
    ['2026-11-12|d', { status: 'off', sumber: 'rotasi' }],
    ['2026-11-12|e', { status: 'sakit', sumber: 'absen' }]
  ]),
  min: 2,
  maks: null
};

test('kelompokHari memisah status dan mengabaikan yang tanpa jadwal', () => {
  const k = kelompokHari(jadwal, '2026-11-12');
  assert.deepEqual(k.malam.map((x) => x.id), ['a', 'b']);
  assert.deepEqual(k.pagi.map((x) => x.id), ['c']);
  assert.deepEqual(k.off.map((x) => x.id), ['d']);
  assert.deepEqual(k.absen.map((x) => x.id), ['e']);
  assert.deepEqual(kelompokHari(jadwal, '2026-11-13').pagi, []);
});

test('cakupanHari menandai pagi di bawah minimum', () => {
  assert.deepEqual(cakupanHari(jadwal, '2026-11-12'), {
    pagi: 1,
    malam: 2,
    kurang: true
  });

  const cukup = { ...jadwal, min: 1 };
  assert.equal(cakupanHari(cukup, '2026-11-12').kurang, false);
});

test('saringKolom: nama, status pada tanggal, dan hanya saya', () => {
  const semua = { cari: '', status: 'semua' as Status | 'semua', hanyaSaya: false };

  assert.deepEqual(
    saringKolom(jadwal, jadwal.kolom, semua, '2026-11-12', 'a').map((k) => k.id),
    ['a', 'b', 'c', 'd', 'e']
  );
  assert.deepEqual(
    saringKolom(jadwal, jadwal.kolom, { ...semua, cari: 'B' }, '2026-11-12', 'a').map((k) => k.id),
    ['b']
  );
  assert.deepEqual(
    saringKolom(jadwal, jadwal.kolom, { ...semua, status: 'malam' }, '2026-11-12', 'a').map(
      (k) => k.id
    ),
    ['a', 'b']
  );
  assert.deepEqual(
    saringKolom(jadwal, jadwal.kolom, { ...semua, hanyaSaya: true }, '2026-11-12', 'c').map(
      (k) => k.id
    ),
    ['c']
  );
});

test('shiftBerikutnya: malam melewati tengah malam', () => {
  const status =
    (peta: Record<string, Status>) =>
    (tanggal: string): Status | undefined =>
      peta[tanggal];

  const hanyaMalam = status({ '2026-11-12': 'malam' });

  // Sore: malam belum mulai.
  assert.deepEqual(shiftBerikutnya(hanyaMalam, { tanggal: '2026-11-12', jam: 15, menit: 0 }, '2026-11-30'), {
    status: 'malam',
    tanggal: '2026-11-12',
    mulai: '20:00',
    selesai: '08:00',
    sedang: false
  });

  // Lewat tengah malam: masih malam yang kemarin.
  const lewat = shiftBerikutnya(hanyaMalam, { tanggal: '2026-11-13', jam: 0, menit: 30 }, '2026-11-30');
  assert.equal(lewat?.sedang, true);
  assert.equal(lewat?.tanggal, '2026-11-12');
  assert.equal(lewat?.selesai, '08:00');

  // 07:59 masih berjalan; 08:00 sudah selesai.
  assert.equal(
    shiftBerikutnya(hanyaMalam, { tanggal: '2026-11-13', jam: 7, menit: 59 }, '2026-11-30')?.sedang,
    true
  );
  assert.equal(
    shiftBerikutnya(hanyaMalam, { tanggal: '2026-11-13', jam: 8, menit: 0 }, '2026-11-30'),
    undefined
  );
});

test('shiftBerikutnya: pagi hari ini atau besok', () => {
  const peta = (tanggal: string): Status | undefined =>
    tanggal === '2026-11-14' ? 'pagi' : 'off';

  // Masih off hari ini: ambil pagi besok.
  const besok = shiftBerikutnya(peta, { tanggal: '2026-11-13', jam: 22, menit: 0 }, '2026-11-30');
  assert.deepEqual(besok, {
    status: 'pagi',
    tanggal: '2026-11-14',
    mulai: '08:00',
    selesai: '20:00',
    sedang: false
  });

  // Pukul 09:00 pagi sedang berjalan.
  const jalan = shiftBerikutnya(peta, { tanggal: '2026-11-14', jam: 9, menit: 0 }, '2026-11-30');
  assert.equal(jalan?.sedang, true);
  assert.equal(jalan?.selesai, '20:00');
});

test('progresShift: malam berlanjut melewati tengah malam', () => {
  const malam: ShiftTerdekat = {
    status: 'malam',
    tanggal: '2026-11-30',
    mulai: '20:00',
    selesai: '08:00',
    sedang: true
  };

  assert.equal(progresShift(malam, { tanggal: '2026-11-30', jam: 20, menit: 0 }), 0);
  assert.equal(progresShift(malam, { tanggal: '2026-11-30', jam: 21, menit: 0 }), 8);
  assert.equal(progresShift(malam, { tanggal: '2026-12-01', jam: 4, menit: 14 }), 69);
  assert.equal(progresShift(malam, { tanggal: '2026-12-01', jam: 8, menit: 0 }), 100);

  assert.equal(progresShift({ ...malam, sedang: false }, { tanggal: '2026-11-30', jam: 15, menit: 0 }), null);
  assert.equal(progresShift(undefined, { tanggal: '2026-11-30', jam: 15, menit: 0 }), null);
});

test('progresShift: pagi dalam hari yang sama', () => {
  const pagi: ShiftTerdekat = {
    status: 'pagi',
    tanggal: '2026-12-01',
    mulai: '08:00',
    selesai: '20:00',
    sedang: true
  };
  assert.equal(progresShift(pagi, { tanggal: '2026-12-01', jam: 14, menit: 0 }), 50);
});

test('hitungBerturut menghitung rangkaian kerja sebelum dan sesudah tanggal', () => {
  const j = {
    kolom: [kolom('a')],
    sel: new Map<string, Sel>([
      ['2026-11-10|a', { status: 'pagi', sumber: 'rotasi' }],
      ['2026-11-11|a', { status: 'malam', sumber: 'rotasi' }],
      ['2026-11-12|a', { status: 'off', sumber: 'rotasi' }],
      ['2026-11-13|a', { status: 'pagi', sumber: 'rotasi' }]
    ]),
    min: 2,
    maks: 3
  };
  assert.equal(hitungBerturut(j, '2026-11-12', 'a', 'pagi'), 4);
  assert.equal(hitungBerturut(j, '2026-11-12', 'a', 'off'), 0);
  assert.equal(hitungBerturut(j, '2026-11-12', 'a', 'cuti'), 0);
});