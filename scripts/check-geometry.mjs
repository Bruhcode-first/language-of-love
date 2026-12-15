// Sanity checks for the rose geometry: run with `npm test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRose, PART, TOTAL_SENTENCES } from '../src/three/petalCoordinates.js';

const langs = JSON.parse(readFileSync(new URL('../src/data/languageData.json', import.meta.url)));
const aspects = langs.map((l) => Math.max(1.5, l.text.length * 0.45));
const rose = buildRose(aspects, 7);
const N = TOTAL_SENTENCES;

assert.equal(langs.length, 117, '117 languages');
assert.equal(rose.count, N, 'exactly 22,186 sentences');
for (const key of ['swarm', 'bud', 'budT', 'budN', 'bloom', 'bloomT', 'bloomN']) {
  assert.equal(rose[key].length, N * 3, `${key} length`);
  assert.ok(rose[key].every(Number.isFinite), `${key} finite`);
}
assert.equal(rose.data.length, N * 4);
assert.equal(rose.word.length, N);
assert.equal(new Set(rose.word).size, 117, 'every language is used');

const parts = [0, 0, 0, 0, 0];
for (let i = 0; i < N; i++) parts[rose.data[i * 4]]++;
assert.ok(parts.every((c) => c > 0), `every part has words: ${parts}`);

// The bloom must be much wider than the bud.
const radius = (arr, part) => {
  let m = 0;
  for (let i = 0; i < N; i++) if (rose.data[i * 4] === part) m = Math.max(m, Math.hypot(arr[i * 3], arr[i * 3 + 2]));
  return m;
};
const budR = radius(rose.bud, PART.PETAL);
const bloomR = radius(rose.bloom, PART.PETAL);
assert.ok(bloomR > budR * 2.5, `bloom ${bloomR.toFixed(2)} vs bud ${budR.toFixed(2)}`);

// Tangent and normal are unit length and perpendicular-ish.
for (let i = 0; i < N; i += 97) {
  const t = rose.bloomT.slice(i * 3, i * 3 + 3), n = rose.bloomN.slice(i * 3, i * 3 + 3);
  assert.ok(Math.abs(Math.hypot(...t) - 1) < 1e-3 && Math.abs(Math.hypot(...n) - 1) < 1e-3, 'unit vectors');
}

console.log('ok', { parts, budR: budR.toFixed(2), bloomR: bloomR.toFixed(2) });
