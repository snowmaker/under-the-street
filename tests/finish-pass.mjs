import { simulation, PX, R0, CS, GX, CAP, BR, SURF } from '../src/simulation.js';
import { highPatch } from '../src/grade.js';
import assert from 'node:assert/strict';

const g = simulation();
const trials = 24;
let finished = 0,
  pointers = 0;
for (const d of [1.3, 1.8, 2]) {
  let max = 0,
    stars = 0,
    atFirst = 0;
  for (let seed = 41; seed < 41 + trials; seed++) {
    const S = g.load(0, { seed });
    g.start();
    const { x1, x2, grade } = S.box;
    assert.equal(highPatch(S), undefined, 'new work order showed arrow');
    const count = Math.ceil((x2 - x1) / 1.17);
    const step = (sec, c) => g.simulate(sec, c, () => !S.done);
    const empty = () => step(2.41, { ft: 5.58, depth: -3.67, down: false });
    function cut(ft, depth) {
      step(1.49, { ft, depth: -2, down: false });
      step(0.99, { ft, depth, down: true });
      if (!S.done) step(0.73, { ft, depth: -2, down: false });
    }
    for (let j = 0; j < count && !S.done; j++) {
      const ft = x1 + ((j + 0.5) * (x2 - x1)) / count;
      cut(ft, d);
      if (S.B.load >= CAP && !S.done) {
        empty();
        cut(ft, d);
      }
    }
    if (S.done) {
      atFirst++;
      stars += Number(S.stars === 3);
      continue;
    }
    assert.ok(S.progress > 0.57);
    empty();
    let cues = 0;
    while (!S.done && cues < 22) {
      const p = highPatch(S);
      assert(p, 'no arrow ' + [seed, d, S.progress]);
      assert.equal(highPatch(S, SURF + grade * PX - CS), undefined, 'shows under water');
      const { x, depth, high } = p;
      assert.ok(x > x1 && x < x2);
      assert.equal(depth + high, grade);
      assert(high > 0);
      const at = R0 + (depth * PX) / CS;
      // The targeting algorithm cannot depend on buried clues or material.
      const i = Math.floor((x * PX) / CS);
      assert(!S.dug[at * GX + i]);
      for (let y = R0; y < at; y++) assert.ok(S.dug[y * GX + i]);
      const before = S.progress;
      cut(x, grade - BR / PX);
      if (S.B.load >= CAP && !S.done) empty();
      assert.ok(S.progress > before, 'no progress at marker ' + [seed, d, x, depth, high]);
      pointers++;
      cues++;
    }
    assert.ok(S.done && S.progress >= 0.85, 'did not finish');
    assert.ok(!S.cracks && !S.scrapes && S.acc >= 0.92, 'marker caused lost accuracy');
    assert.equal(highPatch(S), undefined);
    if (S.stars === 3) stars++;
    max = Math.max(cues, max);
    finished++;
  }
  console.log(
    'Target depth',
    d + BR / PX,
    'ft, passed on first sweep',
    atFirst,
    'max extra cuts',
    max,
    '3-star reports',
    stars,
  );
}
for (const i of [1, 2, 3, 4]) {
  const S = g.load(i, { seed: 3 });
  g.start();
  assert.equal(highPatch({ ...S, progress: 0.68 }), undefined);
}
assert.ok(finished >= trials * 2);
console.log(
  finished,
  'unfinished first shifts corrected in',
  pointers,
  'physical cuts. No buried hint, submerged cue or damage.',
);
