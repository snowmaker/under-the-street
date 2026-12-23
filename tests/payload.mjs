import * as T from 'three';
import assert from 'node:assert/strict';
import { dumpTruck } from '../src/truck.js';
import { simulation, CAP } from '../src/simulation.js';

const g = simulation(),
  S = g.load(0, { seed: 132 });
g.start();
const root = new T.Group(),
  material = new T.MeshBasicMaterial();
const truck = dumpTruck(root, g, { metal: material, lamps: material, shade: material, earth: material });
const { geometry } = truck.load;
const { position, normal, uv } = geometry.attributes;
for (const att of [position, normal, uv]) assert.ok(att.array.every(Number.isFinite));
assert.ok(geometry.index.count / 3 <= 8500);
const b = new T.Box3();
let samples = 0,
  top = 0;
for (let j = 0; j <= CAP * 7; j += 8) {
  S.truckLoad = j;
  truck.update();
  root.updateMatrixWorld(true);
  assert.equal(truck.load.parent.visible, j > 0);
  b.setFromObject(truck.load, true);
  b.translate(truck.g.position.clone().negate());
  assert(b.min.x > -3.55 && b.max.x < 3.55 && b.min.z > -5.65 && b.max.z < 5.517);
  assert(b.min.y <= 3.615 && b.min.y > 3.51);
  assert(b.max.y >= top && b.max.y < 7.56);
  if (j <= CAP * 3) assert(b.max.y > top);
  if (j === CAP) assert(b.max.y < 6.6);
  if (j >= CAP * 3) assert(b.max.y > 6.812);
  top = b.max.y;
  samples++;
}
console.log(
  samples,
  'truck loads stay in the box. Peak',
  top.toFixed(2),
  'ft.',
  geometry.index.count / 3,
  'triangles in the spoil.',
);

import { fleetUnit } from '../src/truck.js';
import { disposeTree } from '../src/geometry.js';
import { bedX, bedZ } from '../src/spoil.js';
// All six bodies can use exactly the same release point. Additions
// belong outside the spoil box. Nothing can intersect a swinging tooth.
const vehicles = new Set(),
  shadow = new T.MeshBasicMaterial({ transparent: true });
let probes = 0;
for (let seed = 0; seed < 150; seed++) {
  const unit = fleetUnit(seed).unit;
  if (vehicles.has(unit)) continue;
  vehicles.add(unit);
  const state = g.load(0, { seed });
  g.start();
  const body = dumpTruck(root, g, { metal: material, lamps: material, shade: shadow, earth: material });
  body.update();
  body.g.updateMatrixWorld(true);
  assert.equal(body.g.position.x, bedX);
  assert.equal(body.g.position.z, bedZ);
  assert.equal(state.seed >>> 0, seed);
  const metal = new T.Box3();
  body.g.traverseVisible((o) => {
    if (!o.isMesh || o.material !== material) return;
    const p = o.geometry.attributes.position;
    const toBed = new T.Matrix4().copy(body.g.matrixWorld).invert().multiply(o.matrixWorld);
    for (let j = 0; j < p.count; j++) {
      const tip = new T.Vector3().fromBufferAttribute(p, j).applyMatrix4(toBed);
      metal.expandByPoint(tip);
      if (tip.y > 3.658 && tip.z > -5.387 && tip.z < 5.449) {
        assert(Math.abs(tip.x) >= 3.535, 'lost volume on unit ' + unit + ' ' + tip.toArray());
        assert(tip.y < 6.96, 'raised top rail ' + unit + ' ' + tip.toArray());
        probes++;
      }
    }
  });
  assert(metal.min.z >= -14.15 && metal.max.z <= 6.321);
  disposeTree(body.g, new Set([material, shadow]));
}
assert.equal(vehicles.size, 6);
console.log(vehicles.size, 'truck bodies.', probes, 'points beside box, same volume and tip clearance.');
