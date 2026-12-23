import * as T from 'three';
import assert from 'node:assert/strict';
import { dockSpan, shopFront, shipyard } from '../src/shipyard.js';
import { streetProfile } from '../src/city.js';
import { Batch } from '../src/geometry.js';
import { mkrng } from '../src/simulation.js';
import { projection } from './cameras.mjs';
const y = streetProfile('dogpatch');
const g = new T.Scene(),
  m = new T.MeshBasicMaterial();
const F = { dusk: true };
const lights = [];
for (const s of [-1, 1]) shipyard(g, { lamps: m, metal: m }, { walls: m }, F, y, s, lights);
assert.equal(lights.length, 12);
let yardTriangles = 0;
g.traverse((o) => {
  if (o.isMesh) {
    o.geometry.computeBoundingBox();
    yardTriangles += o.geometry.index.count / 3;
    for (let a of o.geometry.attributes.position.array) assert.ok(Number.isFinite(a));
  }
});
let panes = 0;
for (const side of [-1, 1])
  for (let k = 0; k < 7; k++) {
    const row = { b: new Batch(), art: new Batch(), lit: new Batch() };
    shopFront(row, 24.91, k, side, k < 2 ? 0 : k < 4 ? 1 : 2, mkrng(k));
    assert.ok(row.b.i.length > 0 && row.art.i.length >= 12);
    const a = row.art;
    for (const p of a.uv) assert.ok(p > 0 && p < 1, 'outside atlas');
    panes += a.i.length / 6;
  }
for (let name of ['cab', 'operator', 'street', 'xray', 'deep']) {
  const screen = projection(name),
    sign = ['xray', 'deep'].includes(name) ? 1 : -1;
  const z = sign * dockSpan.dist;
  for (let [x, h] of [
    [dockSpan.x, 37],
    [dockSpan.x + 47, 18],
    [dockSpan.x + 47, 43.74],
  ]) {
    const p = screen(x, y(z) + h, z);
    assert.ok(p.x > 340 && p.x < 930 && p.y > 14 && p.y < 554, name + ' ' + p.x + ',' + p.y);
  }
}
console.log(
  yardTriangles,
  'harbor triangles and',
  panes,
  'factory panels, hook and bridge framed in all five views.',
);
