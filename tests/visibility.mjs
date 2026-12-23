// Geometry-only checks. No WebGL or browser. Count solid obstructions to
// the top of a recently exposed pipe from each seat across a sample of seeds.
import assert from 'node:assert/strict';
import * as T from 'three';
import { v, disposeTree } from '../src/geometry.js';
import { simulation } from '../src/simulation.js';
import { drive } from './pilot.js';
import { CAMS } from '../src/cameras.js';
import { trench } from '../src/trench.js';
global.document = {
  createElement: () => ({
    getContext() {
      return new Proxy(
        {
          canvas: this,
          getImageData() {
            return { data: [] };
          },
        },
        { get: (o, key) => o[key] ?? (() => {}) },
      );
    },
  }),
};
const cam1 = v(...CAMS[0].pos),
  cam2 = v(...CAMS[1].pos),
  ray = new T.Raycaster();
const m = new T.MeshBasicMaterial({ side: T.DoubleSide });
const colors = { road: m, solid: m, earth: m, earthDetail: m, water: m, metal: m, chips: m };
const count = process.argv.includes('--more') ? 192 : 40;
let hidden = 0;
for (let seed = 1; seed <= count; seed++) {
  const game = simulation(),
    S = game.load(1, { seed });
  game.start();
  const parent = new T.Group(),
    s = trench(parent, game, colors);
  drive(game).feel();
  assert.equal(S.touches, 1);
  s.update();
  parent.updateMatrixWorld();
  const o = S.target,
    top = v(o.x, -o.d + o.r + 0.01, 0);
  const solids = [];
  parent.traverseVisible((obj) => {
    if (obj.isMesh && !obj.material.transparent) solids.push(obj);
  });
  for (const camera of [cam1, cam2]) {
    ray.set(camera, top.clone().sub(camera).normalize());
    ray.far = camera.distanceTo(top) - 0.001;
    const hits = ray.intersectObjects(solids, false);
    if (hits.length > 0) {
      hidden++;
      if (hidden < 16)
        console.log(
          hits[0].object.geometry.attributes.position.count,
          seed,
          o.x,
          o.mark.x,
          'obstruction at',
          hits[0].point.toArray().map((k) => k.toFixed(2)),
        );
    }
  }
  disposeTree(parent);
}
console.log(count * 2 - hidden, 'of', count * 2, 'sightlines see the pipe crown at the cut plane.');
assert.equal(hidden, 0);
