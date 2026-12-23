import assert from 'node:assert/strict';
import * as T from 'three';
import { excavator } from '../src/rig.js';
import { simulation, fy, fx, BR, CAP } from '../src/simulation.js';
import { v } from '../src/geometry.js';
const game = simulation();
game.load(0, { seed: 142 });
const scene = new T.Scene(),
  mat = new T.MeshStandardMaterial();
const rig = excavator(scene, game, { solid: mat, chrome: mat, metal: mat });
let worst = 0,
  worstPose = null,
  count = 0;
for (const load of [0, CAP / 2, CAP]) {
  for (let ft = 1.5; ft < 47.5; ft += 0.125) {
    for (let d = -5; d <= (ft < 16.5 ? -1.5 : 6); d += 0.25) {
      const B = { x: fx(ft), y: fy(d), load };
      const tip = rig.pose(B);
      scene.updateMatrixWorld();
      const joint = rig.boom.localToWorld(v(15.1, 0, 0));
      const elbow = rig.stick.localToWorld(v());
      const pin = rig.scoop.g.localToWorld(v(1, 2.29, 0));
      const end = rig.stick.localToWorld(v(13.9, 0, 0));
      const actual = rig.scoop.g.getWorldPosition(v());
      assert.ok(joint.distanceTo(elbow) < 1e-5);
      assert.ok(tip.distanceTo(actual) < 1e-5);
      const error = pin.distanceTo(end);
      if (error > worst) {
        worst = error;
        worstPose = { ft, d, load };
      }
      count++;
    }
  }
}
console.log(count, 'poses: largest wrist error', worst, 'ft', worstPose);
assert.ok(worst < 0.001, 'fix unreachable pose');
