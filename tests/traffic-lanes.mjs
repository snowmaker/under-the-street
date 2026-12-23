import { laptops } from './mac-sizes.mjs';
import { projection } from './cameras.mjs';
import { motorFleet, trafficPose, coachPosition, track } from '../src/street-motion.js';
import { tramSize } from '../src/cablecar.js';
import { financialHill } from '../src/city.js';
import assert from 'node:assert/strict';

// The center of the section stays near 38% of the display height.
// Verify the full working box and shoulders on every laptop.
for (const [w, h] of laptops) {
  const pp = projection('split-hero', w, h);
  const seam = pp(26, 0, -2.183);
  assert.ok(
    Math.abs(seam.x / w - 0.5) < 0.008 && Math.abs(seam.y / h - 0.38) < 0.01,
    'registration at the cut',
  );
  const left = pp(49.3, -4.32, -2.67),
    right = pp(2.3, -4.32, -2.67);
  assert.ok(left.x > w * 0.03 && right.x < w * 0.97, 'coverage of both shoulders');
}
let mind = 30,
  railError = 0;
for (let frame = 0; frame <= 900; frame++) {
  const t = frame / 60,
    z0 = coachPosition(t),
    a = tramSize.bogie;
  const things = motorFleet.map(([model], i) => {
    const { x, z, scale } = trafficPose(i, t);
    return { x, z, w: (model === 'van' ? 3.81 : 3.514) * scale, d: (model === 'van' ? 8.97 : 8.277) * scale };
  });
  things.push({ x: track, z: z0, w: tramSize.halfWidth, d: tramSize.halfLength });
  railError = Math.max(
    railError,
    Math.abs(financialHill(z0) - 0.5 * (financialHill(z0 - a) + financialHill(z0 + a))),
  );
  for (let [i, p] of things.entries()) {
    assert.ok(p.z > p.d + 2.3, 'past the near edge');
    for (let q of things.slice(i + 1)) {
      const gap = Math.max(Math.abs(p.x - q.x) - p.w - q.w, Math.abs(p.z - q.z) - p.d - q.d);
      mind = Math.min(mind, gap);
      assert.ok(
        gap > 0.217,
        'motor traffic collision at ' + frame + ' between ' + i + ' and ' + things.indexOf(q),
      );
    }
  }
}
console.log(
  '901 poses at four MacBook sizes. Vehicle clearance',
  mind.toFixed(3),
  'ft, grade bend',
  railError.toFixed(3),
  'ft.',
);
