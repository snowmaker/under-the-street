// A reproducible sensitivity check, not an estimate of human success rates.
import assert from 'node:assert/strict';
import { simulation, PX } from '../src/simulation.js';
import { drive } from './pilot.js';
import { valveMark } from '../src/markings.js';
const samples = 48;
for (const rate of [1.5, 4, 5.75, 13]) {
  const tally = [];
  for (const rain of [false, true]) {
    const row = { touch: 0, scrape: 0, crack: 0, missed: 0 };
    let total = 0;
    for (let seed = 1; seed <= samples; seed++) {
      const g = simulation(),
        s = g.load(1, { seed, rain });
      g.start();
      drive(g).feel(rate);
      row[s.impact?.type || 'missed']++;
      if (s.impact) total += s.impact.speed / PX;
    }
    assert.equal(row.missed, 0);
    if (rate === 1.5) assert.equal(row.touch, samples);
    if (rate === 4) assert.equal(row.scrape, samples);
    if (rate === 13) assert.equal(row.crack, samples);
    tally.push(row);
    console.log(
      rate,
      rain ? 'wet' : 'dry',
      JSON.stringify(row),
      (total / (samples - row.missed)).toFixed(2),
      'ft/s',
    );
  }
  if (rate === 5.75)
    assert.ok(tally[0].crack < tally[1].crack, 'wet overshoot should be riskier near the red line');
}

// Select the outer 0.058 ft at either end of the Mission paint error range.
// There must be enough overlap for the same direct approach from either side.
const game = simulation(),
  edge = [[], []];
for (let seed = 1; seed < 1000 && edge.some((v) => v.length < 16); seed++) {
  const {
    target: {
      mark: { off },
    },
  } = game.load(1, { seed });
  const side = edge[Number(off > 0)];
  if (Math.abs(off) > 0.842 && side.length < 16) side.push(seed);
}
assert.deepEqual(
  edge.map((v) => v.length),
  [16, 16],
);
function strokes(mark) {
  const lines = [];
  valveMark(mark, (...args) => lines.push(args));
  return lines;
}
let passes = 0;
for (const seed of edge.flat()) {
  const { mark, x, r } = game.load(1, { seed }).target;
  const ink = strokes(mark);
  // Moving the line underneath the same spray must not leave any extra cues.
  assert.deepEqual(ink, strokes({ x: mark.x }));
  assert.deepEqual(ink, strokes({ ...mark, off: -mark.off }));
  assert.equal(ink.length, 52);
  const sides = ink
    .filter(([ax, az, bx, bz]) => az <= 0 && bz >= 0)
    .map(([ax, az, bx, bz]) => ax + ((bx - ax) * -az) / (bz - az));
  assert.equal(sides.length, 2);
  assert.ok(Math.abs(0.5 * (sides[0] + sides[1]) - mark.x) < 0.04);
  assert.ok(sides[0] < x - r && sides[1] > x + r);
  for (const rain of [false, true])
    for (const [rate, expected] of [
      [1.5, 'touch'],
      [4, 'scrape'],
      [13, 'crack'],
    ]) {
      const s = game.load(1, { seed, rain });
      game.start();
      drive(game).feel(rate);
      assert.equal(s.impact?.id, 'gas');
      assert.equal(s.impact.type, expected);
      passes++;
    }
}
console.log(
  'Mission mark only:',
  edge.flat().length,
  'offsets from 0.842 to 0.9 ft in either direction,',
  passes,
  'dry and wet contacts.',
);
