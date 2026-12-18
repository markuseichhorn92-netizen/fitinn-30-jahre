// Test der Konfigurator-Plan-Regeln: node --test tests/plan.test.mjs (Node ≥ 22.18 lädt TypeScript direkt)
// A-0411: ohne Trainer keine Biostrength/Biocircuit-Empfehlung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baueBausteine, VORSCHLAG } from '../src/components/konfigurator/plan.ts';

const bio = (items) => items.filter((b) => b.key === 'biostrength' || b.key === 'biocircuit').map((b) => b.key);

test('mit Trainer bleibt Biostrength/Biocircuit im Plan', () => {
  assert.deepEqual(bio(baueBausteine({ ziel: 'fit', erfahrung: 'regelmaessig', zeit: '', fokus: VORSCHLAG.fit, trainer: true })), ['biostrength']);
  assert.deepEqual(bio(baueBausteine({ ziel: 'stress', erfahrung: '', zeit: '', fokus: VORSCHLAG.stress })), ['biocircuit']);
});

test('ohne Trainer nie Biostrength/Biocircuit', () => {
  for (const ziel of Object.keys(VORSCHLAG)) {
    const items = baueBausteine({ ziel, erfahrung: 'regelmaessig', zeit: '', fokus: VORSCHLAG[ziel], trainer: false });
    assert.deepEqual(bio(items), [], ziel);
    assert.ok(items.length >= 1, ziel);
  }
});
