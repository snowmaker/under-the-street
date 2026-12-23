import assert from 'node:assert/strict';
import { machine, forward, fromHouse, polar, inBucket, RIG, contactClass } from '../src/machine.js';
import { inverse, FLAT } from '../src/junior.js';
import { vehicle, aboveBed, globalPoint, localPoint, stage } from '../src/staging.js';
import { pipeHit, barrier, sweep } from '../src/collision.js';
const a = machine({ x: 24.2, z: 12.25 });
const f = forward(a, inverse(12, -1.65, FLAT));
const gas = { id: 'gas', x: f.x, d: 2.05, r: 0.45, shape: 'circle' };
const duct = { id: 'electric', x: f.x, w: 2, h: 1.4, d: 2.3, shape: 'duct' };
const test = (o, p, x = 0, d = 0) => pipeHit({ ...o, x: o.x + x, d: o.d + d }, p);
assert.ok(test(gas, f));
assert.ok(test(gas, f, 1.412, -0.15), 'side plate at the end of the bucket');
assert.ok(!test(gas, f, 1.8, -0.15), 'no contact beyond side plate');
assert.ok(!test(gas, f, 0, 0.2));
assert.ok(test(duct, f));
assert.ok(!test(duct, f, 2.45, -0.2));
const curl = forward(a, inverse(12, -1.65, -2.9));
const plate = test(gas, curl, 0, 0.88);
assert.ok(plate && plate.y < curl.y - 0.536, 'curve of the shell makes contact independently of teeth');
const S = { arm: a, objs: [] };
stage(S);
const t = S.truck;
for (let yaw of [-3.1, -1.23, 0.07, 1.33, 2.24]) {
  const b = vehicle(39.1, 5.3, yaw);
  const v = globalPoint(b, 3.45, -5.31, 8);
  const r = localPoint(b, v.x, v.z);
  assert.ok(Math.abs(r.x - 3.45) < 1e-5 && Math.abs(r.z + 5.31) < 1e-5);
  assert.ok(aboveBed(b, v));
  assert.ok(!aboveBed(b, { ...v, y: 6.48 }));
  assert.ok(!aboveBed(b, globalPoint(b, 3.77, 3, 8)));
  assert.ok(!aboveBed(b, globalPoint(b, -0.44, 5.59, 8)));
}
const { fore, yaw } = polar(a.base, t.x, t.z);
assert.ok(!barrier(S, forward(a, inverse(fore, 8.76, FLAT, yaw))));
const alongRail = globalPoint(t, 3.77, 0.2);
const right = polar(a.base, alongRail.x, alongRail.z);
assert.equal(barrier(S, forward(a, inverse(right.fore, 6.3, FLAT, right.yaw)))?.kind, 'truck');
const y = -1.935;
a.joints = machine(a.base, inverse(13, y, FLAT, -0.315)).joints;
a.pose = forward(a);
S.objs = [gas];
const to = inverse(13, y, FLAT, 0.315);
const hit = sweep(S, to, forward(a, to), 1 / 60);
assert.ok(hit?.o?.id === 'gas');
assert.ok(hit.stop.swing < 0 && hit.stop.swing > -0.315);
assert.ok(!pipeHit(gas, forward(a, hit.stop)), 'last safe pose');
for (const [v, id] of [
  [0, 'touch'],
  [1.599, 'touch'],
  [1.6, 'scrape'],
  [3.599, 'scrape'],
  [3.6, 'crack'],
])
  assert.equal(contactClass({ mode: 'pro' }, v), id);
assert.equal(contactClass({ mode: 'junior' }, 2.12), 'touch');
assert.equal(contactClass({ mode: 'junior' }, 4.9), 'scrape');
console.log(
  'Cylinder, duct bank, tooth, shell, swept crossing, truck rail, rotated bed and speed boundaries passed.',
);
