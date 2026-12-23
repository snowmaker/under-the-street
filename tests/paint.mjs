import { laptops } from './mac-sizes.mjs';
// Audit the actual first play frame. The gas label must read through the
// cab and clear the raised boom, bucket and both handles. Only paint is
// available to the helper, even on a bad-mark job.
import * as T from 'three';
import assert from 'node:assert/strict';
import { driverView } from './pilot-sight.mjs';
import { paintPlan, alongMark } from '../src/markings.js';
import { excavator } from '../src/rig.js';
import { dumpTruck } from '../src/truck.js';
import { simulation } from '../src/simulation.js';
import { JOBS } from '../src/content.js';

const total = Number(process.env.PAINT ?? 36);
const { root, mat, pose, camera } = driverView();
const kit = {
  metal: mat,
  solid: mat,
  lamps: mat,
  fabric: mat,
  vehicle: mat,
  chrome: mat,
  shade: new T.MeshBasicMaterial({ transparent: true }),
};
const game = simulation();
game.load(1, { seed: 142 });
const rig = excavator(root, game, kit);
const truck = dumpTruck(root, game, kit);
const ray = new T.Raycaster(),
  v = new T.Vector3(),
  dir = v.clone();
let stripes = 0,
  observations = 0;
const failures = [];
const stats = {};
for (const id of ['feel', 'free', 'pothole', 'trust', 'night']) {
  const job = JOBS.findIndex((x) => x.id === id);
  for (let seed = 1; seed <= total; seed++) {
    const s = game.load(job, { seed, shift: 4 });
    game.start();
    const before = JSON.stringify(s.objs);
    const labels = paintPlan(s);
    assert.equal(JSON.stringify(s.objs), before);
    const ref = paintPlan({
      ...s,
      objs: s.objs.map((o) => ({ mark: o.mark })),
      target: s.target ? { mark: s.target.mark } : null,
    });
    assert.deepEqual(labels, ref);
    for (const p of labels) {
      stripes++;
      assert.ok(s.objs.some((o) => o.mark === p.m));
      const x = alongMark(s.box, p, s);
      assert.ok(Number.isFinite(p.x + p.z + p.width + x));
      if (s.box && !s.base.endless) {
        const direction = (t) => (t < s.box.x1 ? -1 : t > s.box.x2 ? 1 : 0);
        for (const xx of [x - 0.23, x + 0.72]) assert.equal(direction(xx), direction(p.m.x));
      }
      for (const other of labels) {
        if (p === other) continue;
        assert.ok(
          Math.abs(p.z - other.z) > 1.25 || Math.abs(p.x - other.x) >= (p.width + other.width) * 0.5 - 0.001,
          'crossed paint',
        );
      }
    }
    if (!['free', 'feel'].includes(id)) continue;
    const label = labels.find((p) => p.m.c === 'G');
    if (!label && id === 'free') continue;
    assert.ok(label && label.width > 2.9);
    truck.g.position.set(s.truck.x, 0, s.truck.z);
    truck.g.rotation.y = s.truck.yaw;
    truck.update();
    rig.update();
    for (const [w, h] of laptops) {
      pose(s, 'cab', w, h);
      const solids = [];
      root.traverseVisible((o) => {
        if (o.isMesh && !o.material.transparent) solids.push(o);
      });
      for (const u of [-0.45, 0, 0.45])
        for (const dz of [-0.965, -0.18]) {
          v.set(label.x + u * label.width, 0.033, label.z + dz);
          ray.set(camera.position, dir.subVectors(v, camera.position).normalize());
          ray.far = v.distanceTo(camera.position) - 0.02;
          const hits = ray.intersectObjects(solids, false);
          const q = dir.copy(v).project(camera);
          observations++;
          if (hits.length || q.z > 1 || q.z < 0 || Math.abs(q.x) > 0.98 || Math.abs(q.y) > 0.97) {
            const what = hits.length ? 'mesh' : 'frame';
            const tag = id + ' ' + w + ' ' + what;
            stats[tag] = (stats[tag] || 0) + 1;
            if (failures.length < 5)
              failures.push([id, seed, w, u, dz, label.x, label.z, what, hits[0]?.distance]);
          }
        }
    }
  }
}
console.log(
  stripes,
  'spray words with blind placements.',
  observations,
  'line of sight checks.',
  stats,
  failures,
);
assert.equal(failures.length, 0);
