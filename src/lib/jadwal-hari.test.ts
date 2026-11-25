import assert from 'node:assert/strict';
import test from 'node:test';
import { cakupanHari, kelompokHari } from './jadwal-hari.ts';
import type { Kolom, Sel } from './jadwal';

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
  min: 2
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