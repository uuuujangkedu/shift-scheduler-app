import assert from 'node:assert/strict';
import { test } from 'node:test';
import { teksPola, uraiPola } from './pola.ts';

test('uraiPola menerima urutan yang sah (spasi dan huruf besar dimaafkan)', () => {
  assert.deepEqual(uraiPola('malam,malam,off,off,pagi,pagi'), [
    'malam',
    'malam',
    'off',
    'off',
    'pagi',
    'pagi'
  ]);
  assert.deepEqual(uraiPola(' Malam , OFF '), ['malam', 'off']);
});

test('uraiPola menolak pola kosong, terlalu pendek, atau di luar pagi/malam/off', () => {
  assert.equal(uraiPola(''), null);
  assert.equal(uraiPola('pagi'), null);
  assert.equal(uraiPola('pagi,,'), null);
  assert.equal(uraiPola('pagi,cuti'), null);
  assert.equal(uraiPola('pagi, sakit'), null);
});

test('teksPola membalik uraiPola', () => {
  const urutan = uraiPola('pagi,pagi,malam,off');
  assert.ok(urutan);
  assert.equal(teksPola(urutan), 'pagi,pagi,malam,off');
});
