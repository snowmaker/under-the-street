// Project the actual mesh at subframe intervals through the production lens.
import assert from 'node:assert/strict';
import * as T from 'three';
import { v, group } from '../src/geometry.js';
import { CAMS, applyCamera } from '../src/cameras.js';
import { excavator } from '../src/rig.js';
import { driveGrip } from '../src/joysticks.js';
import {
  shot,
  poseCarrier,
  tracking,
  touchTime,
  pavementTime,
  runningTime,
  crossing,
} from '../src/dig-shot.js';
import { PX, V_SCRAPE, V_CRACK } from '../src/simulation.js';
const scene = new T.Scene(),
  root = group(scene);
const material = new T.MeshBasicMaterial();
const rig = excavator(root, null, { solid: material, metal: material, chrome: material });
const camera = new T.PerspectiveCamera(56, 16 / 9, 2.22, 600);
applyCamera(
  camera,
  CAMS.find((c) => c.name === 'split-hero'),
);
const tip = rig.scoop.g;
const teeth = tip.children[1];
const edge = teeth.geometry.attributes.position;
const pins = [];
for (let i = 0; i < edge.count; i++) if (edge.getX(i) < 0.2) pins.push(v().fromBufferAttribute(edge, i));
const nodes = [];
rig.g.traverse((m) => {
  if (!m.geometry) return;
  const pos = m.geometry.attributes.position;
  let corners = [];
  for (let i = 0; i < pos.count; i += 10) corners.push(v().fromBufferAttribute(pos, i));
  nodes.push([m, corners]);
});
const p = v();
const grip = new T.Object3D();
let min = 1000,
  contact = 0,
  peak = 0,
  top = 1,
  highTime = 0,
  clearance = 100,
  penetration = 0,
  impact = 0;
let frames = 0;
for (const t of Array.from({ length: runningTime * 120 + 1 }, (_, i) => i / 120).concat([
  touchTime,
  pavementTime,
])) {
  const s = shot(t);
  applyCamera(
    camera,
    tracking(
      t,
      CAMS.find((c) => c.name === 'split-hero'),
    ),
  );
  assert.ok(s.load >= -1e-4 && s.load <= 1.0001);
  const B = poseCarrier(root, rig, s);
  assert.ok(Math.abs((B.vx * root.scale.x) / PX - s.vx) < 1e-8);
  assert.ok(Math.abs((-B.vy * root.scale.y) / PX - s.vy) < 1e-8);
  for (const side of [-1, 1]) {
    driveGrip(grip, { B }, side);
    assert.ok(grip.quaternion.toArray().every(Number.isFinite), 'invalid lever at ' + t);
  }
  scene.updateMatrixWorld(true);
  assert.ok(tip.getWorldPosition(p).distanceTo(v(s.x, s.y, s.z)) < 1e-4, 'unreachable at ' + t);
  peak = Math.max(peak, s.speed);
  if (s.y < 0.6)
    for (const pin of pins) {
      p.copy(pin).applyMatrix4(teeth.matrixWorld);
      const d = Math.hypot(p.x - crossing.x, p.y + crossing.d) - crossing.r;
      if (d < min) {
        min = d;
        contact = t;
      }
      if (p.y <= 0 && t < 3.25) impact = Math.max(impact, s.speed);
      if (d < 0.183) assert.ok(s.speed * PX < V_SCRAPE, 'hot approach at ' + t);
      if (p.y < 0) penetration = Math.max(penetration, -p.y - s.floor);
    }
  if (frames % 6 === 0)
    for (const [node, pts] of nodes) {
      for (const pt of pts) {
        p.copy(pt).applyMatrix4(node.matrixWorld);
        if (p.y > 9) {
          p.project(camera);
          if (1 - p.y < top) {
            top = 1 - p.y;
            highTime = t;
          }
        }
      }
    }
  frames++;
}
console.log({ frames, min, contact, peak, impact, top: Math.round(top * 540), highTime, penetration });
assert.ok(impact * PX > V_SCRAPE && peak * PX > V_CRACK);
assert.ok(min >= -1e-4 && min < 0.005);
assert.ok(Math.abs(contact - touchTime) < 0.005);
assert.ok(top > 0.016, 'arm crosses frame');
assert.ok(penetration < 0.066, 'teeth buried');
