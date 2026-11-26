import assert from 'node:assert/strict';
import { test } from 'node:test';
import { saranUsername } from './kelola-util.ts';
import type { Pengguna } from './kelola-types.ts';

const pengguna = (username: string): Pengguna => ({
  id: username,
  username,
  nama: username,
  peran: 'karyawan',
  sub_peran: null,
  ikut_rotasi: true,
  aktif: true
});

test('saranUsername memberi akhiran angka saat username kembar', () => {
  assert.deepEqual(saranUsername('budi', [pengguna('budi')]), ['budi1', 'budi2', 'budi3']);
  assert.deepEqual(saranUsername('budi', [pengguna('budi'), pengguna('budi1')]), ['budi2', 'budi3']);
});

test('saranUsername membersihkan huruf besar dan spasi', () => {
  assert.deepEqual(saranUsername(' Budi ', []), ['budi']);
});
