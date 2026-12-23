// A-0628: Feste Weiter-Leiste im Probetraining-Formular (Handy). node --test tests/sticky-leiste-a0628.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const k = readFileSync('src/components/konfigurator/Konfigurator.tsx', 'utf8');
const css = readFileSync('src/components/konfigurator/konfigurator.css', 'utf8');

test('alle drei Haupt-Knöpfe (Weiter zum Termin, Weiter, Buchen) sitzen in der Leiste', () => {
  assert.equal((k.match(/leiste\(<button/g) || []).length, 3);
  assert.match(k, /leiste\(<button type="submit" className="kf-cta">Weiter zum Termin/);
  assert.match(k, /leiste\(<button type="button" className="kf-cta kf-book" disabled=\{sending\} onClick=\{submit\}>/);
  assert.match(k, /leiste\(<button type="button" className="kf-cta" disabled=\{!slot\} onClick=\{next\}>/);
});
test('Prüfung und Buchung unverändert: Pflichtfelder, Haken, Magicline-Aufruf', () => {
  for (const s of ["err.consent = 'Bitte bestätige den Datenschutzhinweis", "if (!formValid || !slot || !dobIso || !handy.ok)", '/trialsession/book', "privacyConfiguration: { email: werbeJa"]) assert.ok(k.includes(s), s);
});
test('Chat: Widget-Host mit Shadow-Root suchen (id „lena-chat“ gibt es doppelt), Blase nur bei Leiste aus, Fallback Kontaktseite', () => {
  assert.match(k, /querySelectorAll<HTMLElement>\('\[id="lena-chat"\]'\)\)\.find\(\(e\) => !!e\.shadowRoot\)/);
  assert.match(k, /\.knopf,\.gruss\{display:none!important\}/);
  assert.match(k, /fit-inn-trier\.de\/kontakt/);
  assert.match(k, /st\.disabled = !leisteAktiv/);
});
test('Tastatur: Leiste wandert über visualViewport und verschwindet nur, wenn sie das Feld verdeckt', () => {
  assert.match(k, /visualViewport/); assert.match(k, /--kf-kb/); assert.match(k, /verdeckt = r\.bottom \+ 8 > barTop/);
});
test('CSS: nur bis 719 px fest, Sicherheitsbereich, Desktop unverändert (display: contents, Knöpfe aus)', () => {
  assert.match(css, /\.kf-bar \{ display: contents; \}/);
  assert.match(css, /\.kf-chat, \.kf-bar-back \{ display: none; \}/);
  assert.match(css, /@media \(max-width: 719px\) \{[\s\S]*\.kf-bar \{ display: flex; position: fixed;[\s\S]*env\(safe-area-inset-bottom/);
  assert.match(css, /scroll-padding-bottom/);
});
