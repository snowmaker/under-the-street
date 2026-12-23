import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import { driverView, orderPoses } from './pilot-sight.mjs';
const { work, pose, check } = driverView();
let count = 0,
  frames = 0;
for (const s of orderPoses(27)) {
  for (const [w, h] of laptops) {
    pose(s, 'cab', w, h);
    assert.ok(!work.seat.g.visible && work.glass.visible);
    const meshes = [];
    work.glass.traverseVisible((o) => {
      if (o.isMesh && !o.material.transparent) meshes.push(o);
    });
    assert.ok(meshes.length >= 5);
    count += check(s, meshes);
    frames++;
  }
}
console.log(
  count,
  'sight lines through the cab,',
  frames,
  'frames. Grips, pillars and gloves clear of all three teeth.',
);
