import assert from 'node:assert/strict';
import { simulation } from '../src/simulation.js';
import { crewStand } from '../src/hydrovac.js';
import { paintPlan } from '../src/markings.js';

let impacted = 0,
  clear = 0,
  total = 0;
for (let i = 2; i < 5; i++) {
  const g = simulation();
  for (let seed = 11; seed < 52; seed++) {
    const s = g.load(i, { seed, shift: 8 }),
      labels = paintPlan(s);
    let last;
    for (let x = 18.035; x <= 36.497; x += 0.175) {
      const z = crewStand(labels, x);
      assert.ok(z <= -3.693 && z >= -7.1);
      if (last != null) assert.ok(Math.abs(z - last) < 0.53, 'path jumps during sweep');
      last = z;
      total++;
      for (const p of labels) {
        if (p.z < -6 || Math.abs(p.x - x) > 0.667 + p.width * 0.5) continue;
        if (p.z < -3.69) continue;
        impacted++;
        if (z < p.z - 1.822) clear++;
      }
    }
  }
}
assert.equal(impacted, clear);
console.log(total, 'positions across 123 streets.', clear, 'former boot overlaps cleared on the first row.');
