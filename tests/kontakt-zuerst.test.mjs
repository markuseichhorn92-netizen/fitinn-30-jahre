// A-0598 „Kontakt zuerst“: Schalter, Aufteilung, Zähler-Regeln. node --test tests/kontakt-zuerst.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const ts = createRequire(import.meta.url)('typescript');
const dir = mkdtempSync(join(tmpdir(), 'kz-'));
const out = (f) => ts.transpileModule(readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, 'funnel.mjs'), 'export function funnel(){}\n');
writeFileSync(join(dir, 'absprung.mjs'), out('src/lib/absprung.ts').replace("from './funnel'", "from './funnel.mjs'"));
writeFileSync(join(dir, 'kz.mjs'), out('src/lib/kontaktTest.ts'));
const K = await import(pathToFileURL(join(dir, 'kz.mjs')).href);
const A = await import(pathToFileURL(join(dir, 'absprung.mjs')).href);

test('Schalter: fehlend oder ungültig = aus', () => {
  for (const v of [undefined, '', '0', 'an', '-5', '101', '50%', '5.5']) assert.equal(K.anteilLesen(v), 0, String(v));
  assert.equal(K.anteilLesen(' 50 '), 50); assert.equal(K.anteilLesen('100'), 100);
});
test('Aufteilung: 0 = immer heute, 100 = immer neu, gemerkte Gruppe bleibt', () => {
  assert.equal(K.gruppeWaehlen(0, 'b', 0), 'a'); assert.equal(K.gruppeWaehlen(100, 'a', 0.99), 'b');
  assert.equal(K.gruppeWaehlen(50, 'a', 0), 'a'); assert.equal(K.gruppeWaehlen(50, 'b', 0.99), 'b');
  assert.equal(K.gruppeWaehlen(50, null, 0.4999), 'b'); assert.equal(K.gruppeWaehlen(50, null, 0.5), 'a'); assert.equal(K.gruppeWaehlen(50, 'quatsch', 0.1), 'b');
  let b = 0; for (let i = 0; i < 20000; i++) if (K.gruppeWaehlen(50, null, Math.random()) === 'b') b++;
  assert.ok(b > 9600 && b < 10400, `rund die Hälfte (${b})`);
});
test('Merker: einmal zählen, dann gleiche Gruppe; bei Anteil 0 wird nichts gespeichert', () => {
  const lager = (o = {}) => ({ getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = v; }, removeItem: (k) => { delete o[k]; }, o });
  globalThis.window = { localStorage: lager(), sessionStorage: lager() };
  assert.deepEqual(K.gruppeFuerBesucher(0), { gruppe: 'a', neu: false }); assert.deepEqual(window.localStorage.o, {});
  const e = K.gruppeFuerBesucher(50); assert.equal(e.neu, true); for (let i = 0; i < 20; i++) assert.deepEqual(K.gruppeFuerBesucher(50), { gruppe: e.gruppe, neu: false });
  assert.deepEqual(Object.keys(JSON.parse(window.localStorage.o.fi_kz)).sort(), ['g', 'ts'], 'nur Gruppe und Zeit');
  window.localStorage.setItem('fi_kz', JSON.stringify({ g: 'a', ts: Date.now() - 61 * 864e5 })); assert.equal(K.gruppeFuerBesucher(50).neu, true, 'nach 60 Tagen neu');
  const id = K.neueId(); assert.match(id, K.ID_RE); assert.equal(K.neueId(), id, 'Neuladen behält die Kennung'); K.idVergessen(); assert.notEqual(K.neueId(), id);
  window.localStorage = { getItem() { throw 1; }, setItem() { throw 1; } }; assert.equal(K.gruppeFuerBesucher(100).gruppe, 'b', 'privater Modus stürzt nicht ab');
});
test('Senden: ein zweiter Versuch bei Störung, keiner bei Ablehnung', async () => {
  let n = 0; const mit = (f) => { n = 0; globalThis.fetch = async () => { n++; return f(n); }; };
  mit((i) => ({ ok: i === 2, status: i === 2 ? 200 : 502 })); assert.equal(await K.kontaktSenden({}, 1), true); assert.equal(n, 2);
  mit(() => ({ ok: false, status: 400 })); assert.equal(await K.kontaktSenden({}, 1), false); assert.equal(n, 1);
  mit(() => { throw new Error('offline'); }); assert.equal(await K.kontaktSenden({}, 1), false); assert.equal(n, 2);
});
test('Zähler: nur feste Werte', () => {
  for (const s of ['kz_start', 'kz_ok']) { assert.ok(A.absprungErlaubt(s, '/konfigurator', 'a') && A.absprungErlaubt(s, '/konfigurator', 'b')); assert.ok(!A.absprungErlaubt(s, '/konfigurator', 'c') && !A.absprungErlaubt(s, '/black-week', 'a')); }
  assert.ok(A.absprungErlaubt('kf_exit', '/konfigurator', 'kontakt') && A.absprungErlaubt('kf_exit', '/konfigurator', 'kontakt-handy'));
});
test('A-0601/A-0604: Haken ohne den Namen Lena, Pflicht-Haken nennt nur Bestätigung und Terminerinnerung', () => {
  const w = JSON.parse(readFileSync('src/content/11-wizard.json', 'utf8')), t = w.kontaktText, n = w.kontaktNachfass;
  assert.strictEqual(t.whatsapp, t.email, 'A-0613: EIN Haken für beide Kanäle'); assert.strictEqual(n.whatsapp, n.email, 'A-0613: ein Nachfass-Haken für beide Kanäle');
  for (const k of ['whatsapp', 'email']) {
    assert.ok(t[k].startsWith('Fit-Inn Trier darf mir zu meinem Probetraining per WhatsApp und E-Mail schreiben:') && !/Lena|KI\b/.test(t[k]), k);
    assert.ok(/Bestätigung und Terminerinnerung/.test(t[k]) && /Widerrufen geht jederzeit/.test(t[k]) && /STOPP/.test(t[k]) && /Abmeldelink/.test(t[k]), 'Pflicht-Haken: ' + k);
    assert.ok(!/freiwillig|auch ohne|nicht abschließe|höchstens/.test(t[k]), 'Pflicht-Haken ohne Nachfassen und ohne „freiwillig“: ' + k);
    assert.ok(/per WhatsApp oder E-Mail schicken/.test(n[k]) && /nicht abschließe/.test(n[k]) && /höchstens eine Nachricht/.test(n[k]) && /Abmelden geht jederzeit/.test(n[k]) && /STOPP/.test(n[k]) && !/Lena|KI\b/.test(n[k]), 'Nachfass-Haken: ' + k);
  }
  assert.match(w.kontaktFehler, /Haken/);
  assert.match(K.VORAB_WA, /^https:\/\/wa\.me\/17756184723\?text=Vorab-Fragen$/);
});
test('A-0604: Weiter ohne Haken ist im Formular und auf dem Server gesperrt', () => {
  const f = readFileSync('src/components/konfigurator/Konfigurator.tsx', 'utf8'), r = readFileSync('src/app/api/kontakt/route.ts', 'utf8');
  assert.ok(!/buchen kannst du auch ohne/.test(f), 'alter Zusatz „freiwillig, buchen kannst du auch ohne“ ist weg');
  assert.match(f, /if \(gruppe === 'b' && !kontaktJa\) err\.kontaktja = /, 'Fehler am Haken');
  assert.match(f, /const felder = \['vorname', 'nachname', kontaktFeld, 'dob', 'kontaktja'\]/, 'Weiter prüft den Haken');
  assert.match(f, /ja: true as const, nf: kontaktNf/, 'gesendet wird nie ja=false');
  assert.match(r, /if \(b\.ja !== true\) return NextResponse\.json\(\{ ok: false, error: 'einwilligung' \}, \{ status: 400 \}\)/, 'Server lehnt ohne Haken ab');
  assert.ok(r.indexOf("b.ja !== true") < r.indexOf('fetch(url'), 'Ablehnung vor dem Weiterreichen');
});
