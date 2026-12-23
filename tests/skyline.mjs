import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import * as T from 'three';
import { simulation } from '../src/simulation.js';
import { CAMS } from '../src/cameras.js';
import { projection } from './cameras.mjs';
import { v, disposeTree } from '../src/geometry.js';
import { summit } from '../src/towers.js';
import { city } from '../src/city.js';
import { sectionData } from '../src/geology.js';
import { finishTicket } from './finish-ticket.mjs';
import { excavator } from '../src/rig.js';
const grad = { addColorStop() {} };
const context = new Proxy(
  { createLinearGradient: () => grad, createRadialGradient: () => grad, measureText: () => ({ width: 146 }) },
  { get: (o, k) => o[k] ?? (() => {}) },
);
global.document = { createElement: () => ({ getContext: () => context }) };
global.Path2D = class {};
const root = new T.Scene(),
  s = simulation();
const sun = new T.DirectionalLight(),
  fill = new T.HemisphereLight(),
  m = new T.MeshBasicMaterial({ vertexColors: true });
const M = {
  solid: m,
  metal: m,
  lamps: m,
  earth: m,
  road: m,
  shade: m,
  chrome: m,
  fabric: m,
  vehicle: m,
  site: m,
};
const S = s.load(4, { seed: 784 });
s.start();
const block = city(root, S, M, root, sun, fill);
const rig = excavator(root, s, M);
rig.update();
const ray = new T.Raycaster();
let blocked = 0,
  checked = 0;
function testPoint(params, name, point, reason) {
  checked++;
  const pos = v(...params.pos),
    proj = projection(params, 1280, 800);
  const p = proj(...point.toArray());
  if (p.y < 16 || p.y > (name === 'street' ? 397 : 236) || p.x < 165 || p.x > 1120) {
    blocked++;
    console.log('offscreen', name, reason, p.x, p.y);
    return;
  }
  const dir = point.clone().sub(pos).normalize();
  ray.set(pos, dir);
  ray.far = point.distanceTo(pos) - 5.5;
  const meshes = [];
  root.traverseVisible((o) => {
    if (o.isMesh && !o.material.transparent) meshes.push(o);
  });
  const first = ray.intersectObjects(meshes, false)[0];
  if (first) {
    blocked++;
    console.log(
      'obscured',
      name,
      reason,
      first.point.toArray().map((n) => +n.toFixed(1)),
    );
  }
}
let parked;
for (const name of ['cab', 'operator', 'street', 'deep', 'xray']) {
  const cam = CAMS.find((p) => p.name === name),
    reverse = name === 'xray' || name === 'deep';
  if (reverse && !parked) {
    finishTicket(s);
    parked = sectionData(S).resting;
    rig.pose(S.B, parked);
  }
  block.update(reverse ? S.t : 2.31, reverse, name, 1280, 800, S.scene.start + S.clock);
  root.updateMatrixWorld(true);
  const { x: boom, y, z } = summit(reverse ? 1 : -1);
  let visible = 0;
  root.traverseVisible((o) => {
    if (o.userData.skyline) visible++;
  });
  // A free-to-swing operator also sees the return block, except
  // for the narrow forward cab view and fixed X-ray projection.
  assert.equal(visible, reverse || name === 'cab' ? 2 : 4);
  testPoint(cam, name, v(boom, y, z), 'spire');
  testPoint(cam, name, v(boom, y + 0.637, z), 'beacon');
  for (const sign of [-1, 1]) {
    testPoint(cam, name, v(boom + sign * 3.013, 48, z), 'slope');
    testPoint(cam, name, v(boom + sign * 4.407, 6.08 + (y - 6.08) * 0.69 + 0.067, z), 'shoulder');
  }
}
// A finished street can park the arm in different cells. Sweep the central
// ten feet with the full excavator visible, including both hydraulic rams.
const arm = [];
rig.g.traverseVisible((o) => {
  if (o.isMesh && !o.material.transparent) arm.push(o);
});
assert.ok(arm.length);
for (const { name, pos } of CAMS.filter((c) => ['deep', 'xray'].includes(c.name))) {
  const p = v(...pos);
  for (let x = 24.125; x < 34; x += 0.25) {
    const target = Object.assign(parked.clone(), { x, pitch: parked.pitch });
    rig.pose(S.B, target);
    rig.g.updateMatrixWorld(true);
    for (const dy of [0, -8.88]) {
      const q = summit(1);
      q.y += dy;
      ray.set(p, q.clone().sub(p).normalize());
      ray.far = p.distanceTo(q) - 5.5;
      checked++;
      if (ray.intersectObjects(arm, false).length) {
        blocked++;
        console.log('boom', name, x, dy);
      }
    }
  }
}
// The cab roof and operator frame cross the top few pixels. Cover
// the clearance of the beacon at all four laptop sizes.
let minimum = 1;
for (const name of ['cab', 'operator']) {
  const point = summit(-1);
  for (const [w, h] of laptops) {
    const proj = projection(name, w, h);
    const space = proj(point.x, point.y + 0.637, point.z).y / h;
    checked++;
    minimum = Math.min(minimum, space);
    if (space < (name === 'cab' ? 0.04 : 0.025)) {
      blocked++;
      console.log('clipped', name, w, h, space);
    }
  }
}
console.log('Minimum space above beacon at laptop sizes', (minimum * 100).toFixed(2) + '%');
console.log(blocked, 'of', checked, 'points masked or out of frame');
if (process.argv.includes('--strict')) assert.equal(blocked, 0);
disposeTree(block.g, new Set(Object.values(M)));
