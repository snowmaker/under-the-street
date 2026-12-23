import * as T from 'three';
import assert from 'node:assert/strict';
import {
  field,
  CELL,
  cellX,
  cellZ,
  setHeight,
  spread,
  indexAt,
  cut,
  BUCKET,
  CAPACITY,
} from '../src/field.js';
import { mkrng, SURF, PX } from '../src/simulation.js';
import { workSurface } from '../src/street-cut.js';
import { v } from '../src/geometry.js';
import { machine, forward } from '../src/machine.js';
import { inverse, FLAT } from '../src/junior.js';
import { cutProfile } from '../src/section-street.js';
const f = field();
const S = { field: f, water: 0, stainRevision: 0, scene: {}, objs: [], seed: 91, t: 0 };
const game = { state: S, waterY: () => SURF + PX * 0.78 };
const g = new T.Group(),
  mat = () => new T.MeshStandardMaterial({ side: T.DoubleSide });
const M = { road: mat(), earth: mat(), water: mat() },
  paint = mat();
let chipCount = 0;
const rocks = {
  reset() {
    chipCount = 0;
  },
  rock() {
    chipCount++;
  },
  commit() {},
};
const topFace = (s, x1, x2, z1, z2, paint = false, h = 0) =>
  s.face(v(x1, h, z2), v(x2, h, z2), v(x2, h, z1), v(x1, h, z1), 0xffffff, [0, 0, 1, 1]);
const draw = workSurface(g, S, game, M, paint, rocks, topFace, () => 0x75674c);
draw();
assert.equal(g.children[0].geometry.drawRange.count, 6);
assert.ok(!g.children[2].visible, 'No hint of a pipe or hole before digging');
const arm = machine({ x: 24.2, z: 12.25 });
const rand = mkrng(712);
for (const yaw of [-0.273, 0.351]) {
  for (let k = 0; k < 20; k++) {
    const p = forward(arm, inverse(14.7 - 0.19 * k, -1.48 + 0.17 * Math.sin(k * 0.69), FLAT, yaw));
    cut(f, p, CAPACITY);
  }
}
for (let i = 0; i < 8; i++) spread(f, 24.7 + rand(), -0.2 + rand(), 0.329);
draw();
const [pavement, ink, dirt, pool] = g.children;
assert.ok(dirt.visible);
assert.ok(!pool.visible);
assert.ok(chipCount > 100);
const size = (node) => node.geometry.drawRange.count / 3;
const before = dirt.geometry.attributes.position.version;
draw();
assert.equal(dirt.geometry.attributes.position.version, before, 'uploads should skip unchanged surfaces');
const ray = new T.Raycaster(),
  down = new T.Vector3(0, -1, 0);
const intersects = (x, z, node) => {
  ray.set(new T.Vector3(x, 12, z), down);
  return ray.intersectObject(node, false);
};
for (const i of f.changed) {
  const x = cellX(i),
    z = cellZ(i);
  if (!f.cut[i] && f.h[i] < 0.003) continue;
  assert.equal(intersects(x, z, pavement).length, 0, 'pavement retained over cut');
  assert.equal(intersects(x, z, ink).length, 0, 'stripe floating above a cut');
  const hit = intersects(x, z, dirt);
  assert.ok(hit.length > 0, 'open seam at ' + [x, z]);
  assert.ok(Math.abs(hit[0].point.y - f.h[i]) < 0.24, 'height diverged from ground');
}
for (let i = 0; i < 750; i++) {
  const x = 18.6 + rand() * 15,
    z = -4 + rand() * 10;
  const count = intersects(x, z, pavement).length + intersects(x, z, dirt).length;
  assert.equal(count, 1, 'hole or overlapping road at ' + [x, z]);
}
S.water = 10;
draw();
assert.ok(pool.visible);
pool.updateMatrixWorld();
let wet = 0;
for (const i of f.changed) {
  const x = cellX(i),
    z = cellZ(i);
  const pts = intersects(x, z, pool);
  if (f.h[i] < -0.78) {
    wet++;
    assert.ok(pts.length > 0);
    assert.ok(Math.abs(pts[0].point.y + 0.78) < 0.0001);
  } else assert.equal(pts.length, 0, 'water outside an open cut');
}
assert.ok(wet > 20);
const profile = cutProfile(S);
assert.ok(Math.max(...profile) > 1.1 && Math.max(...profile) < 2);
console.log('Diagonal passes, spoil and live survey tested.', {
  changed: f.changed.length,
  chips: chipCount,
  roadTris: size(pavement),
  earthTris: size(dirt),
  wet,
});
