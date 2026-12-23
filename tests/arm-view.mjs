import assert from 'node:assert/strict';
import * as T from 'three';
import { projection, configs } from './cameras.mjs';
import { v } from '../src/geometry.js';
import { excavator } from '../src/rig.js';

const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
const scene = new T.Scene(),
  rig = excavator(scene, {}, { metal: mat, chrome: mat, solid: mat });
rig.scoop.g.visible = false;
const meshes = [];
rig.g.traverseVisible((o) => {
  if (o.isMesh) meshes.push(o);
});
const r = new T.Raycaster(),
  dir = v();
function hidden(p, q) {
  r.set(p, dir.copy(q).sub(p).normalize());
  r.far = p.distanceTo(q) - 0.3;
  return r.intersectObjects(meshes, false).length > 0;
}
function view(cam) {
  let cut = 0,
    context = 0,
    total = 0,
    other = 0;
  let missed = [];
  const project = projection(cam),
    p = v(...cam.pos);
  let upper = 1,
    lower = 0,
    left = 1,
    right = 0;
  for (let depth of [-2.3, 0, 1.75, 3, 4.66]) {
    for (let x = 17; x <= 38; x += 1.5) {
      const q = rig.pose({ x: x * 20, y: 150 + depth * 20 - 14, load: 0 });
      scene.updateMatrixWorld(true);
      const pt = project(q.x, q.y);
      upper = Math.min(upper, pt.y / 720);
      lower = Math.max(lower, pt.y / 720);
      left = Math.min(left, pt.x / 1280);
      right = Math.max(right, pt.x / 1280);
      if (hidden(p, q)) {
        cut++;
        missed.push([x, depth]);
      }
      total++;
      for (let xx = 17; xx <= 38; xx += 1.5)
        if (Math.abs(xx - x) > 1.51) {
          if (hidden(p, v(xx, 0, 0))) context++;
          other++;
        }
    }
  }
  console.log(
    cam.name,
    cam.pos,
    'tip',
    cut + '/' + total,
    'street',
    context + '/' + other,
    'extents',
    ...[left, right, upper, lower].map((t) => Math.round(100 * t) + '%'),
    missed.length ? missed.slice(0, 3) : '',
  );
  if (!process.argv.includes('--explore')) {
    assert.equal(cut, 0, 'boom masks teeth');
    assert.ok(context < (cam.name === 'grade' ? 0.025 : 0.2) * other, 'boom masks too much street');
  }
}
for (let cam of configs.slice(0, 3)) view(cam);
if (process.argv.includes('--explore'))
  for (let [x, y, z, fov, ly] of [
    [20, 13, 12, 57, -1],
    [19, 14, 13, 57, -1],
    [19, 14, 11, 57, -1],
    [20, 15, 11, 57, -1],
    [21, 15, 11, 57, -1],
    [21, 15, 12, 57, -1],
    [22, 15, 12, 57, -1],
    [22, 13, 13, 57, -1],
    [22, 14, 12, 58, -1],
    [23, 13, 12, 58, -1],
    [24, 12, 13, 57, -1],
    [27, 13, 9, 68, -1],
    [27, 11, 9, 71, -1],
    [27, 10, 8, 75, -1],
    [27, 12, 10, 61, -1],
    [27, 14, 10, 59, -1],
    [27, 14, 8, 61, -1],
    [27, 14, 6, 64, -1],
    [27, 14, 5, 65, -1],
    [27, 15, 7, 56, -1],
    [25, 15, 10, 59, -1],
    [23, 15, 10, 59, -1],
    [27, 11, 11, 60, -1],
    [27, 12, 12, 60, -1],
    [29, 12, 10, 63, -1],
    [27, 19, 9, 53, -1],
    [27, 22, 11, 47, -1],
  ])
    view({ name: 'grade', pos: [x, y, z], look: [27, ly, 0], fov });
