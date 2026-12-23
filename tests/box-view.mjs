// First-person and shoulder views need to show both ends of the near saw cut.
// Check the solid meshes, not just a projection. The phone has a taller
// field of view and different glove placements, so also check that lens.
import * as T from 'three';
import assert from 'node:assert/strict';
import { v } from '../src/geometry.js';
import { excavator } from '../src/rig.js';
import { cabin } from '../src/crew.js';
import { CAMS, applyCamera } from '../src/cameras.js';
import { simulation } from '../src/simulation.js';
import { NEAR_LIP, FAR_LIP } from '../src/trench.js';

const m = new T.MeshBasicMaterial({ side: T.DoubleSide });
const mats = {
  metal: m,
  chrome: m,
  solid: m,
  lamps: m,
  shade: new T.MeshBasicMaterial({ transparent: true }),
  fabric: m,
};
const parent = new T.Scene(),
  g = simulation(),
  S = g.load(0, { seed: 79 });
const camera = new T.PerspectiveCamera(60, 16 / 9, 0.08, 800);
parent.add(camera);
g.start();
const rig = excavator(parent, g, mats);
const chair = cabin(parent, camera, mats);
const ray = new T.Raycaster(),
  dir = v();
const more = process.argv.includes('--more');
const windows = [
  [1280, 720],
  [390, 844],
  ...(more
    ? [
        [1536, 864],
        [768, 1024],
        [568, 320],
        [844, 390],
        [960, 768],
      ]
    : []),
];
let missed = 0,
  count = 0,
  worst = 0;
for (const [width, height] of windows)
  for (const cam of CAMS.slice(0, 3)) {
    camera.aspect = width / height;
    applyCamera(camera, cam, height);
    let n = 0,
      hidden = 0,
      off = 0,
      blocked = [];
    const cases = [];
    // Cover the two limits of size and the seat runner at quarter-foot
    // intervals. Feasible grade jobs include wider Night Shift boxes.
    for (let i = 0; i <= 13 * 4; i++) {
      const x1 = 18 + i * 0.25;
      cases.push([x1, Math.min(40, x1 + (i % 2 ? 9 : 18))]);
    }
    for (let i = 0; i <= 8; i++) cases.push([29 + i * 0.25, 40]);
    const solids = [];
    for (const [x1, x2] of cases) {
      Object.assign(S.box, { x1, x2 });
      chair.update(S, cam);
      rig.update();
      parent.updateMatrixWorld(true);
      if (!solids.length)
        parent.traverseVisible((o) => {
          if (o.isMesh && !o.material.transparent) solids.push(o);
        });
      function probe(x, y, z) {
        const target = v(x, y, z),
          p = target.clone().project(camera);
        ray.set(camera.position, dir.copy(target).sub(camera.position).normalize());
        ray.far = camera.position.distanceTo(target) - 0.159;
        n++;
        if (Math.abs(p.x) > 0.998 || p.y < -0.991) {
          off++;
          return;
        }
        const hit = ray.intersectObjects(solids, false)[0];
        if (hit) {
          let a = hit.object;
          while (a && a !== rig.g && a !== chair.g && a !== camera) a = a.parent;
          const key = [a === rig.g ? 'boom' : a === chair.g ? 'seat' : 'glass', x1, x, y, z.toFixed(2)].join(
            '/',
          );
          if (blocked.length < 4) blocked.push(key);
          hidden++;
        }
      }
      for (const x of [x1, x2]) {
        probe(x, 0.03, NEAR_LIP + 0.2);
        probe(x, 1.649, NEAR_LIP + 0.31);
        probe(x, 0, 0);
        probe(x, 0.04, FAR_LIP - 0.21);
      }
    }
    count += n;
    missed += hidden + off;
    worst = Math.max(worst, (hidden + off) / n);
    if (hidden || off) console.log(width, height, cam.name, 'hidden', hidden, 'off', off, 'of', n, blocked);
  }
console.log(
  count,
  'views of flags and ends of the saw cut.',
  missed,
  'obstructions. Worst',
  Math.round(worst * 1000) / 10,
  '%',
);
if (process.argv.includes('--strict')) assert.equal(missed, 0);
