import assert from 'node:assert/strict';
import { mount, drive } from '../src/pilot.js';
import { machine, forward, inBucket, RIG, profile } from '../src/machine.js';
import { keySet } from '../src/controls.js';
import { landDrops } from '../src/spoil.js';
import { field, cellX, cellZ, CELL, cut, height } from '../src/field.js';
import { mkrng, DT } from '../src/simulation.js';
import { inverse } from '../src/junior.js';

const rng = mkrng(1854);
const a = machine({ x: 24.2, z: 12.25 });
let count = 0,
  clipped = 0,
  depth = 0;
for (let n = 0; n < 324; n++) {
  const f = field();
  const angle = -1.6 - rng() * 1.56;
  const q = inverse(9 + 5 * rng(), -0.2 - 0.58 * rng(), angle, rng() * 0.98 - 0.53);
  const p = forward(a, q);
  const volume = cut(f, p, 100);
  if (!volume) continue;
  const next = cut(f, p, 100);
  assert.ok(next < 0.00002, 'No repeated scoop on the same pose');
  // For each column in contact, intersect the underside in the local
  // frame. The terrain must not cross the bottom of the steel profile.
  for (const i of f.changed) {
    const dx = cellX(i) - p.x,
      dz = cellZ(i) - p.z;
    const lateral = dx * p.sideX + dz * p.sideZ;
    assert.ok(Math.abs(lateral) <= RIG.half + 0.002);
    for (let k = 0; k < profile.length - 1; k++) {
      const [x1, y1] = profile[k],
        [x2, y2] = profile[k + 1];
      const first = inBucket(p, x1, y1, lateral),
        last = inBucket(p, x2, y2, lateral);
      const t =
        Math.abs(p.sideX) > 0.42
          ? (cellZ(i) - first.z) / (last.z - first.z)
          : (cellX(i) - first.x) / (last.x - first.x);
      if (t >= 0 && t <= 1) {
        const y = first.y + t * (last.y - first.y);
        if (f.h[i] > y + 0.0001) clipped++;
        count++;
      }
    }
  }
}
assert.ok(count > 10000);
assert.equal(clipped, 0);
let top = 0;
for (const pilot of ['pro', 'junior']) {
  const s = { t: 0, B: { load: 0 }, scene: { rain: false }, objs: [], field: field() };
  mount(s, { pilot });
  s.drive.keys = keySet('K');
  for (let tick = 0; tick < 120; tick++) {
    const y = s.tip.y;
    s.t += DT;
    drive(s, DT);
    landDrops(s, {});
    assert.ok(Math.abs(s.B.load + s.field.net + s.flight) < 0.00001);
    if (s.B.load > 0 && s.tip.y > 0.1) top++;
    if (tick > 2 && s.arm.block === 'full') assert.equal(s.tip.y, y);
  }
  for (let k = 1; k <= 5; k++) {
    const [x0, y0] = profile[k - 1],
      [x1, y1] = profile[k];
    for (let j = 0; j <= 12; j++)
      for (let w = -1.2; w < 1.22; w += 0.12) {
        const t = j / 12;
        const u = inBucket(s.tip, x0 + t * (x1 - x0), y0 + t * (y1 - y0), w);
        depth = Math.max(depth, height(s.field, u.x, u.z) - u.y);
      }
  }
}
assert.ok(top > 0, 'A pitched steel heel should break pavement before the tip drops below grade');
assert.ok(depth < CELL, 'Grid resolution exceeded at the outer lip: ' + depth);
console.log(
  count,
  'profile crossings and first bite in both modes. Largest pressure error at a cell edge',
  depth.toFixed(3),
  'ft.',
);
