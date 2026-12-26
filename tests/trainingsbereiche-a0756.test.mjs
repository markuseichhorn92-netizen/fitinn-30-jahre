// A-0756: Trainingsbereiche schlank – 4 Karten, je Bild + Überschrift + 1 Satz + max. 3 Punkte, keine Zwischenüberschriften, Details per <details>
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ts = readFileSync(new URL('../src/app/januar/seite.ts', import.meta.url), 'utf8');
const html = JSON.parse(ts.slice(ts.indexOf('= ') + 2, ts.lastIndexOf(';')));
const karten = html.match(/<article class="ar">[\s\S]*?<\/article>/g) || [];

test('vier Karten in fester Reihenfolge', () => {
  assert.equal(karten.length, 4);
  ['Biostrength', 'Biocircuit', 'Cardio', 'Freihantel'].forEach((n, i) => assert.match(karten[i], new RegExp(`<span>${n}</span>`)));
});
test('keine Zwischenüberschriften „Was ist das?“ / „Bei uns besonders“', () => {
  assert.doesNotMatch(html, /Was ist das\?|Bei uns besonders/i);
  karten.forEach((k) => assert.doesNotMatch(k, /<b class="h">/));
});
test('je Karte: 1 Bild, 1 Überschrift, 1 Satz, höchstens 3 Punkte', () => {
  for (const k of karten) {
    assert.equal((k.match(/class="im"/g) || []).length, 1);
    assert.equal((k.match(/<h3>/g) || []).length, 1);
    assert.equal((k.match(/<p class="sa">/g) || []).length, 1);
    assert.ok((k.match(/<li>/g) || []).length <= 3);
  }
});
test('Cardio-Geräte stehen hinter „Mehr dazu“ (details/summary, ohne Skript)', () => {
  const c = karten[2];
  assert.match(c, /<details class="md"><summary>Mehr dazu<\/summary>/);
  ['Laufband', 'Fahrrad', 'Liegerad', 'Crosstrainer', 'Rudergerät', 'Climb', 'Skill Up'].forEach((g) => assert.match(c.split('<details')[1], new RegExp(g)));
  assert.doesNotMatch(c.split('<details')[0], /class="chips"/);
});
test('keine Preise/Zahlen-Versprechen in den Karten, Doppelungen raus', () => {
  karten.forEach((k) => assert.doesNotMatch(k.replace(/style="[^"]*"/g, ''), /€|%/));
  assert.equal((html.match(/Sieben verschiedene Geräte/g) || []).length, 1);
  assert.doesNotMatch(karten[1], /Rund 30 Minuten<\/li>/);
});
test('tastaturbedienbar: Fokus-Rahmen für summary, Mindesthöhe 44 px', () => {
  assert.match(html, /\.ar \.md summary:focus-visible\{outline/);
  assert.match(html, /\.ar \.md summary\{[^}]*min-height:44px/);
});
