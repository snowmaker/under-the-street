import { runOrder, ticket, summary } from './work-player.mjs';
import { mkrng } from '../src/simulation.js';
import { soilVolume } from '../src/field.js';
import { truckCycle, gradingPass } from './keyboard-player.mjs';
import assert from 'node:assert/strict';
const rng = mkrng(442911),
  n = Number(process.env.STREETS || 12);
const faults = [];
for (const pilot of ['pro', 'junior']) {
  let worst = 1,
    maxT = 0,
    loads = 0;
  for (let i = 0; i < n; i++) {
    const seed = Math.floor(rng() * 4294967296),
      opts = { seed, pilot, pattern: i % 3 ? 'ISO' : 'SAE', rain: !!(i % 2) };
    const r = ticket('grade', opts);
    assert.equal(r.s.acc, 0, 'An uncut job starts at zero accuracy');
    assert.ok(!r.s.ready && !r.s.done);
    r.p.press('Enter', 3);
    assert.ok(!r.s.done, 'Cannot submit an uncut ticket');
    try {
      const q = runOrder('grade', opts);
      const { s, p } = q;
      assert.ok(s.done && s.stars === 3, JSON.stringify(summary(q)));
      assert.ok(s.acc >= 0.95);
      assert.ok(s.truckLoad >= s.capacity - 0.0001 && s.spill < 0.0001);
      assert.ok(Math.abs(soilVolume(s.field) + s.truckLoad + s.B.load + s.flight) < 0.0001);
      if (pilot === 'pro')
        assert.ok(p.track.some((k) => k.chord.includes('KeyS') && k.chord.includes('KeyK')));
      maxT = Math.max(maxT, s.t);
      worst = Math.min(worst, s.acc);
      loads += s.dumps;
    } catch (e) {
      if (faults.length < 4) console.log(opts, e.message);
      faults.push(seed);
    }
  }
  console.log(
    pilot,
    n,
    'grade orders.',
    loads,
    'loads, worst grade',
    (worst * 100).toFixed(1),
    '% in up to',
    maxT.toFixed(1),
    's',
  );
}
assert.deepEqual(faults, []);
for (const pilot of ['pro', 'junior']) {
  const r = ticket('grade', { seed: 142, pilot });
  const { s, p } = r;
  for (let k = 0; k < 9 && !s.done && !s.ready; k++) {
    if (s.B.load > 0.0001) truckCycle(s, p);
    gradingPass(s, p, (s.box.x1 + s.box.x2) * 0.5, { altitude: -s.box.grade - 0.61 });
  }
  assert.ok(s.ready && s.acc < 0.8 && s.overdig > 0, JSON.stringify(summary(r)));
  p.press('Enter', 3);
  if (s.finalLoad) truckCycle(s, p);
  assert.ok(s.done && s.stars < 3, 'Overdig must cost a star');
  console.log(pilot, 'deliberate overdig', s.overdig.toFixed(3), 'ft³ at', s.acc.toFixed(2), 'accuracy');
}
