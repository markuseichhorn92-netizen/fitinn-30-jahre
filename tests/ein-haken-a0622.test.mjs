// A-0622: Ein Kästchen statt drei im Probetraining-Formular. node --test tests/ein-haken-a0622.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const w = JSON.parse(readFileSync('src/content/11-wizard.json', 'utf8'));
const k = readFileSync('src/components/konfigurator/Konfigurator.tsx', 'utf8');
const page = readFileSync('src/app/konfigurator/page.tsx', 'utf8');
const route = readFileSync('src/app/api/wa-nachfassen/route.ts', 'utf8');

test('Wortlaut: alle drei Zwecke, Magicline, Widerruf; ohne „Lena“ und „die KI“', () => {
  const t = w.einHakenText;
  for (const s of ['Magicline', 'Telefon, E-Mail und WhatsApp', 'Bestätigung', 'Rückfragen', 'Terminerinnerung', 'höchstens zwei Nachrichten', 'Angebote', '„STOPP“', 'Abmeldelink', 'Datenschutzhinweise gelesen']) assert.ok(t.includes(s), s);
  assert.ok(!/Lena|die KI/.test(t));
  assert.equal(w.einHakenVersion, '2026-12-23.4');
});
test('Der Haken ist Pflicht und ersetzt die beiden freiwilligen Kästchen', () => {
  assert.match(page, /einHakenText=\{w\.einHakenText\}/);
  assert.match(k, /\{einHakenText \|\| consentText\}/);                                   // derselbe Pflicht-Haken (f.consent), neuer Text
  assert.match(k, /\{einHakenText \? null : <>\s*\n\s*<label className="kf-check"><input type="checkbox" checked=\{f\.marketing\}/);   // Werbe- und Nachfass-Kästchen nur ohne den neuen Text
  assert.match(k, /if \(!f\.consent\) err\.consent/);                                       // ohne Haken keine Buchung
});
test('Ein Haken gilt für Magicline-Werbe-Kanäle und die Nachfrage (Variante C)', () => {
  assert.match(k, /const werbeJa = !!einHakenText \|\| f\.marketing;/);
  assert.match(k, /privacyConfiguration: \{ email: werbeJa, phone: werbeJa, letter: false, textMessage: werbeJa, mySportsMessage: false \}/);
  assert.match(k, /einHakenText \? true : nachfassVariante === 'B'/);
  assert.match(k, /variante: einHakenText \? 'C' : nachfassVariante/);
  assert.match(route, /b\?\.variante === 'C'/);
});
test('Alte Fassung bleibt als Rückfall: ohne einHakenText verhält sich alles wie vorher', () => {
  assert.match(k, /nachfassVariante === 'B' \? f\.marketing : !!nachfassText && f\.nachfass/);
  assert.ok(w.consentText && w.marketingText && w.nachfassText);
});
