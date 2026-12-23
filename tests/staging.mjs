import { paintPlan } from '../src/markings.js';
import assert from 'node:assert/strict';
import { simulation, mkrng, DT } from '../src/simulation.js';
import { stage, aisle, localPoint, globalPoint } from '../src/staging.js';
import { mount, drive } from '../src/pilot.js';
import { landDrops } from '../src/spoil.js';
import { field } from '../src/field.js';
import { keySet } from '../src/controls.js';
import { truckCycle, player } from './keyboard-player.mjs';
import { closurePlan, roomFor } from '../src/closures.js';
import { forecast } from '../src/daylight.js';
import { JOBS } from '../src/content.js';
const night = JOBS.findIndex((x) => x.endless);
const game = simulation();
const seeds = mkrng(15261);
const sides = { left: 0, right: 0 };
const variants = new Map();
const count = Number(process.env.LOTS || 640);
const swings = Number(process.env.SWINGS || 24);
const cases = [];
let least = 99;
const districts = new Set();
const lines = new Set();
for (let i = 0; i < count; i++) {
  const seed = Math.floor(seeds() * 4294967296);
  const shift = (i % 18) + 1;
  const s = game.load(night, { seed, shift });
  const where = 'Shift ' + shift + ' seed ' + seed + ' ' + s.truck.side;
  districts.add(s.scKey);
  const ids = s.objs.filter((o) => !o.find && s.spec.inBox.includes(o.id)).sort((a, b) => a.x - b.x);
  const b = s.box;
  assert.equal(ids.length, s.spec.inBox.length);
  let high = b.x1;
  for (const o of ids) {
    const radius = o.r || o.w * 0.5;
    assert.ok(o.x - radius - high > 0.609, where + ' packed utilities');
    assert.ok(o.d + (o.r || o.h * 0.5) < b.grade, where + ' utility below floor');
    lines.add(o.id);
    high = o.x + radius;
  }
  assert.ok(high < b.x2 - 0.79);
  assert.notEqual(s.truck.side, s.vacTruck.side);
  for (const [role, body] of [
    ['box', s.truck],
    ['jet', s.vacTruck],
  ]) {
    const key = body.side + role;
    if (!variants.has(key)) variants.set(key, { x: new Set(), z: new Set(), yaw: new Set() });
    for (const k of ['x', 'z', 'yaw']) variants.get(key)[k].add(body[k]);
    for (let u of [-1, 1])
      for (const [x, z] of [
        [4.2, 6.07],
        [4.2, -6.3],
        [4.68, -10.52],
        [3.74, -14],
      ]) {
        const q = globalPoint(body, u * x, z);
        assert.ok(q.x > 5.25 && q.x < 46.75 && q.z > -25.62, where + ' outside curb');
        const p = localPoint(body, q.x, q.z);
        assert.ok(Math.hypot(p.x - u * x, p.z - z) < 1e-8);
      }
  }
  sides[s.truck.side]++;
  for (const f of s.objs.filter((o) => o.find)) {
    for (const o of ids) {
      const dx = Math.abs(o.x - f.x);
      const margin = o.r
        ? Math.hypot(dx, f.d - o.d) - o.r
        : Math.max(dx - o.w * 0.5, Math.abs(f.d - o.d) - o.h * 0.5);
      assert.ok(margin > 0.418, where + ' find inside ' + o.id);
    }
  }
  const words = paintPlan(s);
  for (const { x, z, width, m } of words) {
    for (const row of [z - 1.26, z]) {
      const { lo, hi } = aisle(s, row);
      assert.ok(
        x - width * 0.5 > lo + 0.1 && x + width * 0.5 < hi - 0.1,
        where + ' ' + m.c + ' label under vehicle',
      );
    }
  }
  const plan = closurePlan(forecast(s), -1, s.seed, s);
  for (const { x, z } of plan) assert.ok(roomFor(s, x, z, 0.613), where + ' closure');
  const { lo, hi } = aisle(s, s.cart.z);
  const margin = Math.min(s.cart.route[0].x - (lo + 4.41), hi - 1.291 - s.cart.route.at(-1).x);
  if (margin < least) least = margin;
  assert.ok(margin > -0.335, where + ' inaccessible sweep ' + margin);
  for (let z = b.z1 - 0.26; z < b.z2 + 0.36; z += 0.195) {
    const { lo, hi } = aisle(s, z);
    assert.ok(lo + 1.4 < b.x1 && hi - 1.4 > b.x2, where + ' stakes in wheel lane');
  }
  if (i < swings)
    cases.push({ seed, shift, box: s.box, base: s.base, spec: s.spec, truck: s.truck, vacTruck: s.vacTruck });
  if (i < 80) {
    const other = game.load(night, { seed, shift, rain: !s.scene.rain });
    for (const k of ['box', 'objs', 'truck', 'vacTruck'])
      assert.deepEqual(s[k], other[k], where + ' weather drift');
  }
}
assert.ok(districts.size >= 6 && lines.size === 7);
assert.ok(Math.abs(sides.left - sides.right) < count * 0.18);
for (const v of variants.values())
  assert.ok(v.x.size === v.z.size && v.z.size === v.yaw.size && v.x.size > count * 0.39);
console.log(
  count,
  'parkings',
  sides,
  'minimum survey clearance',
  least.toFixed(3),
  'ft',
  districts.size,
  'forecasts',
  lines.size,
  'types of service',
);
for (const pilot of ['pro', 'junior']) {
  for (const [i, job] of cases.entries()) {
    const s = { ...job, B: { load: 0 }, scene: { rain: i % 4 > 1 }, t: 0, objs: [], field: field() };
    mount(s, { pilot, pattern: i % 3 ? 'ISO' : 'SAE' });
    assert.deepEqual(s.truck, job.truck);
    const p = player(s, (chord, n) => {
      s.drive.keys = keySet(chord);
      for (let j = 0; j < n; j++) {
        s.t += DT;
        drive(s, DT);
        landDrops(s, {});
      }
    });
    p.press(pilot === 'pro' && s.pattern === 'SAE' ? 'S' : 'K', 112);
    p.press('', 19);
    assert.ok(s.B.load >= s.capacity - 0.0001);
    try {
      truckCycle(s, p);
    } catch (e) {
      console.log(job);
      throw e;
    }
    assert.ok(
      s.truckLoad > s.capacity - 0.0001 && s.spill < 0.0001,
      pilot + ' ' + s.seed + ' load missed the bed',
    );
  }
  console.log(pilot, cases.length, 'complete keyboard loads, no spills');
}
