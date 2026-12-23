// In a daylighted test pit, a physical pickup and cart must leave the
// sightline to the ground target and the pipe unobstructed in all work views.
import * as T from 'three';
import assert from 'node:assert/strict';
import { simulation } from '../src/simulation.js';
import { hydrovac } from '../src/hydrovac.js';
import { scanner } from '../src/radar.js';
import { CAMS } from '../src/cameras.js';

const root = new T.Scene(),
  g = simulation(),
  m = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });
const M = {
  metal: m,
  solid: m,
  fabric: m,
  lamps: m,
  shade: new T.MeshBasicMaterial({ transparent: true }),
  chrome: m,
};
const S = g.load(3, { seed: 779 });
g.start();
const hv = hydrovac(root, g, M);
const gpr = scanner(root, g, M);
S.dug.fill(1);
S.solid.fill(-1);
const ray = new T.Raycaster(),
  target = new T.Vector3(),
  direction = new T.Vector3();
const cameras = CAMS.filter((c) => ['operator', 'cab', 'grade', 'wand'].includes(c.name)).map((c) => ({
  name: c.name,
  p: new T.Vector3(...c.pos),
}));
let blocked = [],
  total = 0;
for (const tool of [2, 3]) {
  hv.g.visible = tool === 2;
  gpr.root.visible = tool === 3;
  for (let ft = 18; ft <= 40; ft += 0.5) {
    for (let depth = 0; depth <= (tool === 2 ? 5 : 0); depth += 1) {
      g.simulate(0.12, { tool, ft, depth, down: false });
      if (tool === 2) hv.update();
      else gpr.update();
      target.set(ft, -depth, 0);
      root.updateMatrixWorld(true);
      const meshes = [];
      root.traverseVisible((o) => {
        if (o.isMesh && !o.material.transparent) meshes.push(o);
      });
      for (const { name, p } of cameras) {
        ray.set(p, direction.copy(target).sub(p).normalize());
        ray.far = p.distanceTo(target) - 0.11;
        const hits = ray.intersectObjects(meshes, false);
        if (hits.length)
          blocked.push({ name, tool, ft, depth, p: hits[0].point.toArray().map((t) => +t.toFixed(2)) });
        total++;
      }
    }
  }
}
console.log('Blocked', blocked.length, 'of', total, 'work points', blocked.slice(0, 4));
assert.equal(blocked.length, 0);
