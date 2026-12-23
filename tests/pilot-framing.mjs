import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import * as T from 'three';
import { siteCamera } from '../src/pilot-camera.js';
import { forward, machine, RIG, inBucket } from '../src/machine.js';
import { mkrng } from '../src/simulation.js';
const S = { arm: machine({ x: 24.2, z: 12.25 }), drive: {} },
  cam = new T.PerspectiveCamera(70, 1, 0.08, 600);
const a = S.arm,
  joints = a.joints;
let frames = 0;
for (const [w, h] of laptops) {
  const ratio = w / h;
  cam.aspect = ratio;
  for (const name of ['cab', 'chase', 'peek']) {
    const r = mkrng(1858),
      view = new T.Vector3();
    for (let n = 0; n < 2000; n++) {
      const angles = {};
      for (const k in joints) angles[k] = joints[k].lo + r() * (joints[k].hi - joints[k].lo);
      const p = (a.pose = forward(a, angles));
      if (p.fore < 5.85 || p.y < -6.9) continue;
      siteCamera(cam, S, name, w, h);
      for (const pt of [p, inBucket(p, 0, 0.05, -RIG.half), inBucket(p, 0, 0.05, RIG.half)]) {
        const v = view.copy(pt).project(cam),
          x = 0.5 + 0.5 * v.x,
          y = 0.5 - 0.5 * v.y;
        assert.ok(
          v.z < 1 && v.z > 0 && x >= 0.15 && x <= 0.85 && y >= 0.15 && y <= 0.78,
          'Tooth occluded by edge controls ' + [ratio, name, x, y, p.fore, p.y].join(' '),
        );
      }
      frames++;
    }
  }
}
console.log(
  frames,
  'poses across four MacBook viewports, center and edge teeth in frame in all three views.',
);
