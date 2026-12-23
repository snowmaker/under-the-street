import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { previewCamera } from '../src/briefing-camera.js';
import { CAMS, applyCamera } from '../src/cameras.js';
import { simulation } from '../src/simulation.js';
import { JOBS } from '../src/content.js';

const screen = laptops;
const g = simulation();
let count = 0,
  points = 0,
  hidden = 0,
  minLeft = 10000;
const misses = {};
function check(s) {
  const probes = [];
  if (s.lesson && s.done) probes.push(s.tip, { ...s.truck, y: 6.66 });
  else if (s.box)
    for (const x of [s.box.x1, s.box.x2])
      for (const z of [s.box.z1, s.box.z2]) probes.push({ x, y: 0.09, z });
  else if (s.target?.mark) probes.push({ x: s.target.mark.x, z: 0, y: 0.03 });
  else probes.push(s.tip);
  for (const [w, h] of screen) {
    const edge = h < 540 ? 730 : Math.min(w - 384, (h <= 735 ? 525 : 500) + Math.min(88, w * 0.048));
    for (const preset of CAMS.slice(0, 3)) {
      if (w - edge <= 380) continue;
      const cam = new PerspectiveCamera(62, w / h, 0.08, 600);
      applyCamera(cam, preset, h);
      const original = cam.projectionMatrix.clone();
      const { offset, zoom } = previewCamera(cam, preset, s, w, edge);
      assert.ok(cam.projectionMatrix.elements.every(Number.isFinite));
      assert.ok(Number.isFinite(offset) && zoom > 0 && zoom <= 1);
      for (const p of probes) {
        const q = new Vector3().copy(p).project(cam);
        const x = ((q.x + 1) * w) / 2,
          y = ((1 - q.y) * h) / 2;
        if (x < edge + 9 || x > w - 9 || y < 9 || y > h - 9 || q.z > 1) {
          hidden++;
          misses[s.base.id] = (misses[s.base.id] || 0) + 1;
        }
        points++;
        minLeft = Math.min(minLeft, x - edge, w - x);
      }
      if (s.target) {
        const x = s.target.x,
          d = s.target.d,
          projection = cam.projectionMatrix.clone(),
          view = cam.matrixWorld.clone();
        s.target.x += 1.93;
        s.target.d += 0.77;
        previewCamera(cam, preset, s, w, edge);
        assert.ok(
          projection.equals(cam.projectionMatrix) && view.equals(cam.matrixWorld),
          'Briefing revealed underground coordinates',
        );
        s.target.x = x;
        s.target.d = d;
      }
      applyCamera(cam, preset, h);
      assert.ok(original.equals(cam.projectionMatrix), 'Lens shift inherited in play');
      count++;
    }
  }
}
for (let i = 0; i < JOBS.length; i++) {
  for (let j = 0; j < 16; j++) {
    const S = g.load(i, { seed: j * 14317 + 5, shift: 2 + (j % 11), pilot: j % 2 ? 'pro' : 'junior' });
    check(S);
    if (S.lesson) {
      g.start();
      while (!S.done && S.t < 70) g.simulate(0.21, S.hint.code);
      assert.ok(S.done);
      check(S);
    }
  }
}
console.log(
  count,
  'desk views,',
  points,
  'work points,',
  hidden,
  'blocked. Minimum margin',
  minLeft.toFixed(1),
  'px',
  misses,
);
assert.equal(hidden, 0);
