// A-0605: jede Herkunft, die ein „Probetraining buchen“-Knopf in ?q= mitgibt, muss in der Konfigurator-Seite bekannt sein.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/app/konfigurator/page.tsx', import.meta.url), 'utf8');
for (const q of ['freunde', 'black-week', 'klar', 'januar', 'website', 'blog', 'linktree', 'mitglieder', 'hilfe']) {
  test(`Quelle ${q} bekannt`, () => assert.match(src, new RegExp(`['"]?${q.replace('-', '\\-')}['"]?: \\{ source: '${q}'`)));
}
