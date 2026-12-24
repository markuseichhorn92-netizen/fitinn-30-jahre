// A-0661: Herkunft aus Seite/UTM/Referrer, First Touch, fehlend = direkt, Schalter aus = alte Notiz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { herkunftErmitteln as h, herkunftZeile } from '../src/lib/herkunft.ts';
const eq = (search, ref, k, c, m = '') => assert.deepEqual(h(search, ref), { kennung: k, kanal: c, kampagne: m }, `${search} | ${ref}`);

test('bekannte Seiten über ?q=', () => {
  eq('?q=website', '', 'hauptseite', 'organisch'); eq('?q=blog', '', 'blog', 'blog'); eq('?q=linktree', '', 'linktree', 'organisch');
  eq('?q=januar', '', 'angebot-januar', 'organisch'); eq('?q=klar', '', 'angebot-klar', 'organisch'); eq('?q=black-week', '', 'angebot-black-week', 'organisch'); eq('?q=freunde', '', 'angebot-freunde', 'organisch');
});
test('Anzeigen: UTM und Klick-IDs liefern Kanal und Kampagne', () => {
  eq('?q=januar&utm_source=meta&utm_medium=paid&utm_campaign=januar27&fbclid=abc', '', 'angebot-januar', 'meta', 'januar27');
  eq('?q=januar&gclid=xyz&utm_source=google&utm_campaign=suche1', '', 'angebot-januar', 'google', 'suche1');
  eq('?utm_source=instagram', '', 'angebot-start', 'meta');
});
test('?quelle= hat Vorrang, aber nur geprüfte Werte', () => {
  eq('?q=januar&quelle=qr-infoterminal', '', 'qr-infoterminal', 'qr');
  eq('?q=januar&quelle=keyword-rueckentraining', '', 'keyword-rueckentraining', 'organisch');
  eq('?q=januar&quelle=<script>', '', 'angebot-januar', 'organisch');
  eq('?quelle=firmenfitness', '', 'firmenfitness', 'organisch');
});
test('Referrer nur ohne q/quelle', () => {
  eq('', 'https://fit-inn-trier.de/blog/abc', 'blog', 'blog'); eq('', 'https://fit-inn-trier.de/', 'hauptseite', 'organisch');
  eq('', 'https://angebot.fit-inn-trier.de/klar', 'angebot-klar', 'organisch'); eq('?q=klar', 'https://fit-inn-trier.de/', 'angebot-klar', 'organisch');
  eq('', 'https://angebot.fit-inn-trier.de/konfigurator', 'direkt', 'direkt'); eq('', 'https://evil.example/', 'direkt', 'direkt');
});
test('nichts bekannt = direkt, Müll wird bereinigt', () => {
  eq('', '', 'direkt', 'direkt'); eq('?q=unbekannt&utm_campaign=a b%20c<>', '', 'direkt', 'direkt', 'abc');
  assert.equal(herkunftZeile(h('', '')), 'Herkunft: direkt · direkt/unbekannt');
  assert.equal(herkunftZeile(h('?q=januar&utm_source=meta&utm_campaign=januar27', '')), 'Herkunft: angebot-januar · Meta-Anzeige · januar27');
});
test('Schalter aus: alte Notiz und kein Versand; Absenden hängt nie davon ab', () => {
  const k = readFileSync(new URL('../src/components/konfigurator/Konfigurator.tsx', import.meta.url), 'utf8');
  assert.match(k, /herkunftAn = false/); assert.match(k, /herkunftAn \? herkunftZeile\(herkunftErste\(\)\) : herkunftNotiz\(\)/);
  assert.match(k, /if \(!dryRun && herkunftAn\)[\s\S]{0,400}\.catch\(\(\) => null\)/);
  const p = readFileSync(new URL('../src/app/konfigurator/page.tsx', import.meta.url), 'utf8'); assert.match(p, /herkunftAn=\{process\.env\.HERKUNFT_AN === '1'\}/);
  const r = readFileSync(new URL('../src/app/api/herkunft/route.ts', import.meta.url), 'utf8'); assert.match(r, /HERKUNFT_AN !== '1'\) return NextResponse\.json\(\{ ok: false, off: true \}\)/);
});
