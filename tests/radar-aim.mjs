import * as T from 'three';
import assert from 'node:assert/strict';
import { scanStation } from '../src/radar.js';
import { CAMS, applyCamera } from '../src/cameras.js';
import { simulation } from '../src/simulation.js';

// Use actual spray locations and the face of the cover, seen through
// each working lens. Check the projection both ways without any GPU.
const site = simulation(),
  tests = [];
for (let i = 1; i <= 300; i++) {
  const s = site.load(i < 151 ? 3 : 4, { seed: i, shift: (i % 10) + 1 });
  if (s.clues.length)
    tests.push({ x: s.clues[0], object: s.objs.find((o) => o.id === 'deadduct').x, lid: true });
  for (const o of s.objs) {
    if (o.mark && o.x > s.box.x1 && o.x < s.box.x2) tests.push({ x: o.mark.x, object: o.x });
  }
}
const pt = new T.Vector3(),
  screen = new T.Vector2(),
  ray = new T.Raycaster();
let maxError = 0,
  maxLid = 0,
  marks = 0,
  lids = 0;
let previousMisses = 0,
  errors = 0,
  previousLid = 0;
for (const [width, height] of [
  [1280, 720],
  [390, 844],
  [568, 320],
  [1024, 768],
  [1920, 1080],
]) {
  for (const view of CAMS.slice(0, 3)) {
    const camera = new T.PerspectiveCamera(62, width / height, 0.08, 600);
    applyCamera(camera, view, height);
    for (const { x, object, lid } of tests) {
      for (const z of lid ? [-3.43] : [-5.01, 0, 5.01]) {
        pt.set(x, lid ? 0.084 : 0.012, z).project(camera);
        if (Math.abs(pt.x) > 1 || Math.abs(pt.y) > 1) continue;
        ray.setFromCamera(screen.set(pt.x, pt.y), camera);
        const target = scanStation(ray.ray);
        const dx = Math.abs(x - target);
        const old =
          camera.position.x + ((x - camera.position.x) * camera.position.z) / (camera.position.z - z);
        if (lid) {
          lids++;
          maxLid = Math.max(maxLid, dx);
          previousLid = Math.max(previousLid, Math.abs(x - old));
        } else {
          marks++;
          maxError = Math.max(maxError, dx);
        }
        previousMisses += Math.abs(old - object) > 4 ? 1 : 0;
        errors += Math.abs(target - object) > 4 ? 1 : 0;
      }
    }
  }
}
console.log({ marks, lids, maxError, maxLid, previousLid, previousMisses, errors });
assert.ok(marks > 40000 && lids > 3700);
assert.ok(maxLid < 0.14 && maxError < 1e-9 && previousLid > 3 && previousMisses > 1000);
assert.equal(errors, 0);
