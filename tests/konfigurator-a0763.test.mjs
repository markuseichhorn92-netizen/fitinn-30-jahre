// A-0763: Weiter-Leiste über dem Cookie-Hinweis + Messung Termin-Abruf/-Wahl. node --test tests/konfigurator-a0763.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const dir = mkdtempSync(join(tmpdir(), 'a0763-'));
writeFileSync(join(dir, 'funnel.js'), 'export function funnel(){}\nexport function funnelReset(){}\n');
writeFileSync(join(dir, 'absprung.js'), ts.transpileModule(readFileSync('src/lib/absprung.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace("from './funnel'", "from './funnel.js'"));
const A = await import(pathToFileURL(join(dir, 'absprung.js')).href);
const css = readFileSync('src/components/konfigurator/konfigurator.css', 'utf8');
const k = readFileSync('src/components/konfigurator/Konfigurator.tsx', 'utf8');
const ab = readFileSync('src/lib/absprung.ts', 'utf8');
const consent = readFileSync('src/components/ConsentBanner.tsx', 'utf8');

test('Leiste sitzt bei offenem Cookie-Hinweis darüber (nur Handy-Block, bestehende Regeln unverändert)', () => {
  assert.match(consent, /setProperty\('--fi-consent-h'/);
  assert.match(css, /@media \(max-width: 719px\) \{[\s\S]*html\.fi-consent-open \.kf\[data-fix\] \.kf-bar \{ bottom: var\(--fi-consent-h, 0px\);/);
  assert.match(css, /html\.fi-consent-open main:has\(\.kf\[data-fix\]\[data-leiste\]\) \{ padding-bottom: calc\(96px \+ var\(--fi-consent-h, 0px\)\)/);
  assert.match(css, /\.kf-bar \{ display: flex; position: fixed; left: 0; right: 0; bottom: 0;/);   // Grundregel bleibt
});
test('Schalter: Standard nur mit ?kfv=1, mit KF_FIX_ALLE für alle', () => {
  const f = readFileSync('src/lib/kfFix.ts', 'utf8');
  assert.match(f, /export const KF_FIX_ALLE = false;/);
  assert.match(f, /get\('kfv'\) === '1'/);
  assert.match(k, /data-fix=\{fix \? '1' : undefined\}/);
  assert.match(k, /useState<boolean>\(KF_FIX_ALLE\)/);
});
test('Messung: Termin-Abruf (ok/leer/fehler) und Terminwahl (naechster/tag) – keine Personendaten, feste Werte', () => {
  assert.match(k, /funnel\('kf_slots', arr\.length \? 'ok' : 'leer'\)/);
  assert.match(k, /funnel\('kf_slots', 'fehler'\)/);
  assert.match(k, /funnel\('kf_slot', 'naechster'\)/);
  assert.match(k, /funnel\('kf_slot', 'tag'\)/);
  assert.match(ab, /kf_slots: \{ page: KF, src: \(s\) => s === 'ok' \|\| s === 'leer' \|\| s === 'fehler' \}/);
  assert.match(ab, /kf_slot: \{ page: KF, src: \(s\) => s === 'naechster' \|\| s === 'tag' \}/);
});
test('Server nimmt nur die festen Werte an (echte Prüfregel, wie /api/f)', () => {
  const ok = (st, src, page = '/konfigurator') => A.absprungErlaubt(st, page, src);
  for (const v of ['ok', 'leer', 'fehler']) assert.equal(ok('kf_slots', v), true);
  for (const v of ['', 'x', 'OK', 'ok2', 'a@b.de']) assert.equal(ok('kf_slots', v), false);
  for (const v of ['naechster', 'tag']) assert.equal(ok('kf_slot', v), true);
  for (const v of ['', 'Tag', '12:30', 'x']) assert.equal(ok('kf_slot', v), false);
  assert.equal(ok('kf_slots', 'ok', '/klar'), false);
  assert.ok(A.ABSPRUNG_SCHRITTE.includes('kf_slots') && A.ABSPRUNG_SCHRITTE.includes('kf_slot'));
});
test('Buchung, Pflichtfelder und Haken unverändert', () => {
  for (const s of ['/trialsession/book', "if (!formValid || !slot || !dobIso || !handy.ok)", "if (gruppe === 'b' && !kontaktJa) err.kontaktja = kontaktFehler;", 'privacyConfiguration: { email: werbeJa']) assert.ok(k.includes(s), s);
});
