import { laptops } from './mac-sizes.mjs';
// Check tool visibility at both shoulders and through the entire dig depth.
import { PerspectiveCamera, Vector3 } from 'three';
import { ticket } from './work-player.mjs';
import { siteCamera, groundCamera } from '../src/pilot-camera.js';
import { lowerSight } from '../src/valve.js';
import { RIM } from '../src/rodeo.js';
import assert from 'node:assert/strict';
const sizes = laptops;
const street = ticket('trust', { seed: 142 }).s;
const targets = Array.from({ length: 20 }, (_, i) => ticket('feel', { seed: i + 1 }).s);
const events = ['dunk', 'tires', 'pins'].map((id) => ticket(id, { seed: 142 }).s);
let cases = 0,
  failures = 0;
function accept(condition, ...details) {
  cases++;
  if (!condition && failures++ < 32) console.log('Blocked sight', ...details);
}
for (const [w, h] of sizes) {
  const cam = new PerspectiveCamera(64, w / h, 0.08, 600);
  const pix = (q) => {
    const a = new Vector3(q.x, q.y || 0, q.z).project(cam);
    return [(1 + a.x) * w * 0.5, (1 - a.y) * h * 0.5];
  };
  for (const s of targets) {
    siteCamera(cam, s, 'cab', w, h);
    const { point } = lowerSight(s.arm.base, s.tip, s.target.mark, false);
    const [x, y] = pix(point);
    accept(x > 20 && x < w - 17 && y > 84 && y < h - Math.min(107, h * 0.308), s.base.id, w, h, x, y);
  }
  for (const s of events) {
    siteCamera(cam, s, 'cab', w, h);
    const p = s.rodeo.goalpost,
      rim = { x: p.x - RIM * Math.cos(p.yaw), y: p.y, z: p.z + RIM * Math.sin(p.yaw) };
    for (const q of [s.tip, p, rim]) {
      const [x, y] = pix(q);
      accept(
        x > 1 && x < w - 1 && y > Math.min(83, 0.194 * h) && y < h - Math.min(92, h * 0.195),
        s.base.id,
        w,
        h,
        x,
        y,
      );
    }
  }
  const s = street;
  for (const view of ['cab', 'peek', 'chase'])
    for (const tool of [2, 3]) {
      const a = tool === 2 ? s.wand.aim : s.cart,
        b = s.box,
        extra = tool === 2 ? 0.68 : 0.1;
      for (const x of [b.x1 - extra, b.x2 + extra, (b.x1 + b.x2) / 2])
        for (const z of tool === 2 ? [b.z1 - extra, b.z2 + extra] : [s.cart.z])
          for (const y of tool === 2 ? [0, -b.grade] : [0]) {
            Object.assign(a, { x, y, z });
            s.wand.raised = y < 0 ? 1 : 0;
            groundCamera(cam, s, view, tool, w);
            const [u, v] = pix(a);
            const minX = w < 631 ? (tool === 2 ? 156 : 164) : 17;
            accept(u >= minX && u < w - 14 && v > 73 && v < h - 49, view, tool, w, h, u, v);
          }
    }
}
console.log(cases, 'projected target checks.', failures, 'outside clear area');
assert.equal(failures, 0);
