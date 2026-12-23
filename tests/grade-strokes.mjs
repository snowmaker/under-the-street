// This test uses the articulated machine and a heightfield on an empty
// practice block. The campaign and DOM tests run the same key generator
// against real jobs. Only the initial site is prepared here.
import assert from 'node:assert/strict';
import { mount, drive } from '../src/pilot.js';
import { field, gradeReport, soilVolume } from '../src/field.js';
import { keySet } from '../src/controls.js';
import { landDrops } from '../src/spoil.js';
import { mkrng, DT } from '../src/simulation.js';
import { gradeBox, player } from './keyboard-player.mjs';
const N = Number(process.env.STROKES || 12);
for (const pilot of ['pro', 'junior']) {
  const rng = mkrng(277);
  let worst = 1,
    fastest = Infinity,
    slowest = 0,
    cycles = 0;
  for (let i = 0; i < N; i++) {
    const x = 24.18 + rng() * 5,
      z = 1.32 + rng() * 0.69;
    const width = 1.84 + rng() * 0.49,
      length = 1.82 + rng() * 0.54;
    const box = { x1: x - width / 2, x2: x + width / 2, z1: z, z2: z + length, grade: 1.5 };
    const S = { box, field: field(box), objs: [], B: { load: 0 }, scene: { rain: i % 2 }, t: 0 };
    mount(S, { pilot, pattern: i % 3 ? 'ISO' : 'SAE' });
    const p = player(S, (keys, frames) => {
      S.drive.keys = keySet(keys);
      for (let j = 0; j < frames; j++) {
        S.t += DT;
        drive(S, DT);
        landDrops(S, {});
        if (gradeReport(S.field).accuracy >= 0.95) return false;
      }
    });
    gradeBox(S, p);
    const g = gradeReport(S.field);
    assert.ok(g.accuracy >= 0.95, JSON.stringify({ pilot, i, box, g }));
    assert.ok(S.truckLoad > 0, 'Had to swing to the truck');
    assert.ok(S.spill < 0.00001, 'Keep the load curled');
    assert.ok(
      Math.abs(soilVolume(S.field) + S.B.load + S.truckLoad + S.flight) < 0.00007,
      'Volume in transit',
    );
    if (pilot === 'pro')
      assert.ok(
        p.track.some((k) => k.chord.includes('KeyS') && k.chord.includes('KeyK')),
        'Two valve cut',
      );
    worst = Math.min(worst, g.accuracy);
    slowest = Math.max(slowest, S.t);
    fastest = Math.min(fastest, S.t);
    cycles += S.dumps;
  }
  console.log(
    pilot,
    N,
    'cuts,',
    cycles,
    'full truck loads. Worst',
    (100 * worst).toFixed(2) + '%',
    'at grade. Time range',
    fastest.toFixed(1),
    slowest.toFixed(1),
    's.',
  );
}
