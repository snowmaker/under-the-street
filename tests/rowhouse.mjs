// The sheltered entry, garage and projecting room are real openings in
// both directions of the block, across the random range of lot widths.
import * as T from 'three';
import { facadeKit } from '../src/facades.js';
import { mkrng } from '../src/simulation.js';
import assert from 'node:assert/strict';
const m = new T.MeshBasicMaterial({ side: T.DoubleSide }),
  r = new T.Raycaster();
let count = 0;
for (const width of [23.66, 24.41, 25.599])
  for (const side of [-1, 1])
    for (const idx of [0, 1, 2, 3, 5]) {
      const scene = new T.Scene();
      const kit = facadeKit({ sunset: true }, mkrng(1024 + idx * 37 + side));
      kit.home(width, 'rowhouse', idx < 2 ? 0 : 1, idx, side, false);
      for (const part of [kit.b, kit.art]) {
        for (const data of [part.p, part.n, part.c, part.uv]) assert(data.every(Number.isFinite));
        part.finish(scene, m);
      }
      const sign = idx === 2 || idx === 5 ? side : -side,
        face = width - 0.18;
      function depth(x, y) {
        r.set(new T.Vector3(x, y, 6), new T.Vector3(0, 0, -1));
        const hits = r.intersectObjects(scene.children);
        assert(hits.length, 'open seam in the front');
        return hits[0].point.z;
      }
      for (let j = -5; j <= 5; j++)
        for (const y of [0.54, 3.53, 6.85]) {
          const front = depth(-0.155 * face * sign + j, y);
          assert(front < -0.61 && front > -1.25, 'garage is recessed ' + front);
        }
      const lobby = depth(0.308 * face * sign, 4.39);
      assert(lobby < -1.5 && lobby > -3.1, 'entry lies beyond the last step');
      assert(depth(-0.144 * face * sign, 13.67) > 1.36, 'living room projects over the garage');
      scene.children.forEach((o) => o.geometry.dispose());
      count++;
    }
console.log(count, 'Sunset fronts with recessed doors, sheltered steps and projecting glazed rooms.');
