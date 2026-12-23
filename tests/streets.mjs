import assert from 'node:assert/strict';
import { CARDS, LEVELS3 } from '../src/content.js';
import { simulation } from '../src/simulation.js';

const n = Number(process.argv[2] || 128),
  g = simulation(),
  cards = new Set();
let badPaint = 0,
  unmarked = 0;
for (let i = 0; i < LEVELS3.length; i++) {
  const streets = new Set();
  for (let j = 1; j <= n; j++) {
    const shift = 1 + (j % 10);
    const s = g.load(i, { seed: 239824 + j, shift });
    assert.equal(s.spec.id, LEVELS3[i].id);
    assert.deepEqual(s.spec.tools, LEVELS3[i].tools);
    if (s.base.endless) {
      assert.equal(s.spec.inBox.length, Math.min(5, 2 + Math.floor(shift / 2)));
      assert.equal(s.box.grade, Math.min(42, Math.round(30.8 + shift * 1.6)) / 10);
      assert.equal(s.spec.err, Math.min(2.6, 1 + shift * 0.3));
      assert.ok(s.spec.par > 400 && s.spec.par < 900);
      assert.ok(s.truck.side !== s.vacTruck.side);
      if (shift < 3) assert.ok(!s.scene.hard);
    }
    streets.add(s.objs.map((o) => [o.x, o.d].map((x) => x.toFixed(5)).join('/')).join(','));
    let outside = false;
    for (let o of s.objs) {
      cards.add(o.card);
      assert(CARDS[o.card]?.src.startsWith('https://'));
      if (o.find) continue;
      if (s.lesson) assert.ok(o.x < s.lesson.flag.x - 1.5);
      if (s.base.id === 'grade') assert.ok(o.x <= s.box.x1 - 1 || o.x >= s.box.x2 + 1);
      if (o.mark) {
        assert.ok(Math.abs(o.mark.off) <= s.spec.err);
        assert.ok(Math.abs(o.mark.x - o.x - o.mark.off) < 1e-6);
        if (Math.abs(o.mark.off) > 2) outside = true;
      } else {
        assert.equal(o.id, 'deadduct');
        assert.ok(s.clues.some((x) => Math.abs(x - o.x) <= 0.4));
        unmarked++;
      }
    }
    if (s.base.id === 'trust') assert.ok(s.clues.length >= 1 && outside);
    if (i < 4) assert.ok(!outside);
    else if (outside) badPaint++;
  }
  assert.equal(streets.size, n);
}
assert.ok(badPaint > 0 && unmarked >= n);
console.log(
  n * LEVELS3.length,
  'different streets checked.',
  badPaint,
  'with >24″ paint error,',
  unmarked,
  'unpainted lines and',
  cards.size,
  'types of encounters.',
);
