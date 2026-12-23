// Local rules independent of Three, display rate and the campaign pilot.
import assert from 'node:assert/strict';
import {
  field,
  height,
  cut,
  spread,
  soilVolume,
  gradeReport,
  indexAt,
  setHeight,
  CELL,
  CAPACITY,
  X0,
  Z0,
  NX,
  NZ,
  cellX,
  cellZ,
} from '../src/field.js';
import { machine, forward } from '../src/machine.js';
import { inverse, FLAT } from '../src/junior.js';
import { polar } from '../src/machine.js';

assert.ok(CELL * 30.48 <= 10, 'heightfield cell exceeds 10 cm');
const arm = machine({ x: 24.2, z: 12.25 });
const box = { x1: 23.5, x2: 28.5, z1: 0.4, z2: 3.4, grade: 3 };
const create = (objs = []) => field(box, objs);
const aim = (x, y, z) => {
  const { fore, yaw } = polar(arm.base, x, z);
  const p = forward(arm, inverse(fore, y, FLAT, yaw));
  assert.ok(Math.hypot(p.x - x, p.y - y, p.z - z) < 1e-5);
  return p;
};
const equal = (a, b, eps = 0.00001) => assert.ok(Math.abs(a - b) < eps, a + ' differs from ' + b);
const f = create();
const volume = soilVolume(f);
const location = aim(25.1, -0.605, 1);
const taken = cut(f, location, CAPACITY);
assert.ok(taken > 0);
equal(height(f, location.x, location.z), -0.605, 0.09);
equal(height(f, location.x, location.z + 2.96), 0);
equal(height(f, location.x - 2.93, location.z), 0);
equal(volume - soilVolume(f), taken);
equal(cut(f, location, CAPACITY), 0);
const another = aim(27.8, -1.18, 3.272);
const small = cut(f, another, 0.043);
equal(small, 0.043);
equal(volume - soilVolume(f), taken + small);
spread(f, 21.1, 3.82, taken);
assert.ok(height(f, 21.1, 3.82) > 0.03);
equal(volume - soilVolume(f), small);
spread(f, 21.1, 3.82, small);
equal(soilVolume(f), volume);
for (let z = 0; z < NZ; z += 5)
  for (let x = 0; x < NX; x += 3) {
    const i = z * NX + x;
    equal(indexAt(cellX(i), cellZ(i)), i);
  }
const g = create();
const start = gradeReport(g);
equal(start.accuracy, 0);
equal(start.coverage, 0);
const targets = g.targets;
for (const i of targets.slice(0, Math.floor(targets.length * 0.88))) setHeight(g, i, -3, 1);
const partial = gradeReport(g);
assert.ok(partial.accuracy <= 0.88 && partial.accuracy > 0.85, 'include untouched area');
for (const i of targets) setHeight(g, i, -3, 1);
const finished = gradeReport(g);
equal(finished.coverage, 1);
equal(finished.accuracy, 1);
for (const i of targets.slice(0, Math.ceil(targets.length * 0.1))) setHeight(g, i, -3.8, 1);
const deep = gradeReport(g);
assert.ok(deep.accuracy < 0.91 && deep.overdig > 0);
const h = create([{ id: 'water', shape: 'circle', x: 25.3, d: 2.4, r: 0.55 }]);
assert.ok(h.targets.length > 0 && h.targets.length < targets.length);
console.log({
  cellCm: CELL * 30.48,
  taken,
  partial: partial.accuracy,
  finished: finished.accuracy,
  over: deep.accuracy,
});
