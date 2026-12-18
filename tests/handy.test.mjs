// Test der Handynummer-Prüfung: node --test tests/handy.test.mjs (A-0444)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handyPruefen, HANDY_LEER, HANDY_FESTNETZ, HANDY_FORMAT } from '../src/lib/handy.ts';

const ok = (roh, nummer) => { const r = handyPruefen(roh); assert.equal(r.ok, true, roh); assert.equal(r.nummer, nummer, roh); };
const nein = (roh, fehler) => { const r = handyPruefen(roh); assert.equal(r.ok, false, roh); assert.equal(r.fehler, fehler, roh); };

test('deutsche Handynummern in allen üblichen Schreibweisen', () => {
  ok('0151 23456789', '015123456789');
  ok('01512345678', '01512345678');
  ok('0176-12345678', '017612345678');
  ok('+49 171 1234567', '01711234567');
  ok('+49 (0) 160 1234567', '01601234567');
  ok('0049 152 23456789', '015223456789');
  ok('171 1234567', '01711234567');
});

test('Ausland: Luxemburg, Frankreich, Belgien, Niederlande nur mobil, Rest nach Länge', () => {
  ok('+352 621 123 456', '+352621123456');
  ok('00352 691123456', '+352691123456');
  ok('+33 6 12 34 56 78', '+33612345678');
  ok('+32 470 12 34 56', '+32470123456');
  ok('+31 6 12345678', '+31612345678');
  ok('+41 79 123 45 67', '+41791234567');
  nein('+352 26 12 34', HANDY_FESTNETZ);
});

test('Festnetz und Unsinn werden freundlich abgelehnt', () => {
  nein('', HANDY_LEER);
  nein('   ', HANDY_LEER);
  nein('0651 308524', HANDY_FESTNETZ);
  nein('+49 651 308524', HANDY_FESTNETZ);
  nein('030 12345678', HANDY_FESTNETZ);
  nein('0151 123', HANDY_FORMAT);
  nein('0151 1234567890123', HANDY_FORMAT);
  nein('keine', HANDY_FORMAT);
  nein('12345', HANDY_FORMAT);
});
