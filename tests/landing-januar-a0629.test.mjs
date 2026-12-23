// A-0629: Januar-Landingpage unter /januar – Schutz-Tests (Quelle, Links, Gutschein-Text, Ablauf)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const u = (p) => new URL(p, import.meta.url);
const ts = readFileSync(u('../src/app/januar/seite.ts'), 'utf8');
const html = JSON.parse(ts.slice(ts.indexOf('= ') + 2, ts.lastIndexOf(';')));
const route = readFileSync(u('../src/app/januar/antwort.ts'), 'utf8');

test('Buchen-Knöpfe führen auf die eigene Domain mit Herkunft januar', () => {
  const links = html.match(/href="\/konfigurator\?q=januar"/g) || [];
  assert.ok(links.length >= 5);
  assert.doesNotMatch(html, /angebot\.fit-inn-trier\.de\/konfigurator/);
});
test('Herkunft januar ist im Konfigurator bekannt', () => {
  assert.match(readFileSync(u('../src/app/konfigurator/page.tsx'), 'utf8'), /januar: \{ source: 'januar'/);
});
test('Gutschein nennt nur E-Mail, kein WhatsApp als Versandweg', () => {
  const gut = html.match(/[^.]*Shopgutschein[^.]*\./g).join(' ');
  assert.doesNotMatch(gut, /per WhatsApp/);
  assert.match(html, /per E-Mail/);
});
test('keine Formular-Attrappe, kein Entwurfs-Kennzeichen, keine Vorschau-Adresse', () => {
  assert.doesNotMatch(html, /data-platz|Entwurf A1|sslip\.io|Hier wird nichts gesendet/);
});
test('alle Dateien der Seite liegen unter public/januar', () => {
  const refs = new Set([...html.matchAll(/\/januar\/([A-Za-z0-9_./-]+?\.(?:webp|svg|ttf|js|jpg))/g)].map((m) => m[1]));
  assert.ok(refs.size > 10);
  for (const f of refs) assert.ok(existsSync(u('../public/januar/' + f)), f);
});
test('Rechtslinks und Messung vorhanden, kein Meta Pixel / Google-Tag', () => {
  for (const s of ['impressum-fit-inn-trier', 'datenschutz-fit-inn-trier', 'agbs-fit-inn-trier', 'kundigungsbedingungen-fit-inn-trier', '/_m/m.js']) assert.ok(html.includes(s), s);
  assert.doesNotMatch(html, /fbq\(|connect\.facebook\.net|googletagmanager/);
});
test('Chat kommt über die eigene Adresse', () => {
  assert.match(readFileSync(u('../public/januar/shared.js'), 'utf8'), /s\.src = '\/lena-chat\/lena-chat\.js'/);
});
test('Aktion endet am 31.01.2027 (Berliner Zeit) mit Weiterleitung', () => {
  assert.match(route, /2027-02-01T00:00:00\+01:00/);
  assert.match(route, /fit-inn-trier\.de/);
  assert.match(html, /31\.01\.2027/);
});
test('Preise stimmen (Rechenbeispiel, Durchstreichung)', () => {
  for (const s of ['37,50', '43,50', '19,50', '4,50', '937,50', '619,50']) assert.ok(html.includes(s), s);
});

// A-0631: Landingpage auf der Startadresse
test('A-0631: Startadresse zeigt die Landingpage per Rewrite, keine Weiterleitung auf die Hauptseite mehr', () => {
  const cfg = readFileSync(u('../next.config.ts'), 'utf8');
  assert.match(cfg, /source: '\/', destination: '\/angebot-start'/);
  assert.doesNotMatch(cfg, /source: '\/', destination: ziel/);
  assert.match(cfg, /source: '\/deal', destination: ziel/); // bisherige Weiterleitungen bleiben
});
test('A-0631: /januar bleibt Alias derselben Seite, canonical = Startadresse', () => {
  assert.match(readFileSync(u('../src/app/januar/route.ts'), 'utf8'), /landingAntwort/);
  assert.match(readFileSync(u('../src/app/angebot-start/route.ts'), 'utf8'), /landingAntwort/);
  assert.match(html, /rel="canonical" href="https:\/\/angebot\.fit-inn-trier\.de\/">/);
  assert.doesNotMatch(html, /rel="canonical" href="[^"]*\/januar"/);
});
