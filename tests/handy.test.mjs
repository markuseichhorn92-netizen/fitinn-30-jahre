// Test der Telefon-Prüfung: node --test tests/handy.test.mjs (A-0444, A-0477: freiwillig, Festnetz erlaubt)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handyPruefen, HANDY_FORMAT } from '../src/lib/handy.ts';

const mobil = (roh, nummer) => { const r = handyPruefen(roh); assert.equal(r.ok, true, roh); assert.equal(r.mobil, true, roh); assert.equal(r.nummer, nummer, roh); };
const fest = (roh, nummer) => { const r = handyPruefen(roh); assert.equal(r.ok, true, roh); assert.equal(r.mobil, false, roh); assert.equal(r.nummer, nummer, roh); };
const nein = (roh) => { const r = handyPruefen(roh); assert.equal(r.ok, false, roh); assert.equal(r.fehler, HANDY_FORMAT, roh); };

test('leer ist erlaubt (A-0477: Telefon freiwillig)', () => {
  for (const roh of ['', '   ', undefined, null]) { const r = handyPruefen(roh); assert.equal(r.ok, true); assert.equal(r.leer, true); assert.equal(r.mobil, false); assert.equal(r.nummer, ''); }
});

test('deutsche Handynummern in allen üblichen Schreibweisen', () => {
  mobil('0151 23456789', '015123456789');
  mobil('01512345678', '01512345678');
  mobil('0176-12345678', '017612345678');
  mobil('+49 171 1234567', '01711234567');
  mobil('+49 (0) 160 1234567', '01601234567');
  mobil('0049 152 23456789', '015223456789');
  mobil('171 1234567', '01711234567');
});

test('Festnetz wird angenommen und als nicht mobil markiert', () => {
  fest('0651 308524', '0651308524');
  fest('+49 651 308524', '0651308524');
  fest('030 12345678', '03012345678');
  fest('06502/1234', '065021234');
  fest('+352 26 12 34', '+352261234');
});

test('Ausland: Luxemburg, Frankreich, Belgien, Niederlande nach Mobil-Vorwahl, Rest nach Länge', () => {
  mobil('+352 621 123 456', '+352621123456');
  mobil('00352 691123456', '+352691123456');
  mobil('+33 6 12 34 56 78', '+33612345678');
  mobil('+32 470 12 34 56', '+32470123456');
  mobil('+31 6 12345678', '+31612345678');
  mobil('+41 79 123 45 67', '+41791234567');
});

test('Unsinn wird freundlich abgelehnt', () => {
  nein('0151 123');
  nein('0151 1234567890123');
  nein('keine');
  nein('12345');
  nein('0651 12');
  nein('+352 12');
});
