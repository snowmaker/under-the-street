import assert from 'node:assert/strict';
import { v } from '../src/geometry.js';
import { driverView, orderPoses } from './pilot-sight.mjs';
const { work, pose, check } = driverView();
const rig = work.seat,
  meshes = [];
let joints = 0,
  targets = 0,
  low = Infinity,
  high = -Infinity,
  both = 0;
for (const s of orderPoses(7)) {
  pose(s, 'chase', 1280, 800);
  assert.ok(rig.g.visible);
  if (!meshes.length)
    rig.g.traverseVisible((o) => {
      if (o.isMesh) meshes.push(o);
    });
  assert.equal(rig.g.rotation.y, s.tip.yaw);
  const base = s.arm.base;
  assert.ok(Math.abs(Math.hypot(rig.g.position.x - base.x, rig.g.position.z - base.z) - 1.96) < 1e-7);
  const [lx, ly, rx, ry] = s.drive.levers;
  if (Math.hypot(lx, ly) > 0.08 && Math.hypot(rx, ry) > 0.08) both++;
  for (const [i, { axis, elbow, shoulder, wrist }] of rig.arms.entries()) {
    joints++;
    assert.ok(Math.abs(shoulder.distanceTo(elbow) - 0.837) < 1e-7);
    assert.ok(Math.abs(elbow.distanceTo(wrist) - 0.712) < 1e-7);
    const grip = v(0, 0.5, 0.161).applyQuaternion(axis.quaternion).add(axis.position);
    assert.ok(wrist.distanceTo(grip) < 1e-8);
    assert.ok(Math.abs(axis.rotation.x + 0.015 - 0.205 * (i ? ry : ly)) < 1e-7);
    assert.ok(Math.abs(axis.rotation.z + (i ? 1 : -1) * 0.017 + 0.192 * (i ? rx : lx)) < 1e-7);
    low = Math.min(low, elbow.y);
    high = Math.max(high, elbow.y);
  }
  targets += check(s, meshes);
}
assert.ok(both > 10 && high - low > 0.01);
console.log(
  joints,
  'arms locked to their grips,',
  both,
  'two-hand movements,',
  targets,
  'tooth views clear of the driver. Elbow travel',
  ((high - low) * 12).toFixed(2),
  'in.',
);
