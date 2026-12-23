import { laptops } from './mac-sizes.mjs';
import * as T from 'three';
import { CAMS, viewFov, applyCamera } from '../src/cameras.js';
import { mirrored } from '../src/reflections.js';
import { v } from '../src/geometry.js';
import assert from 'node:assert/strict';
let worst = 0,
  checked = 0;
for (const c of CAMS)
  for (const [w, h] of laptops) {
    const shape = w / h;
    const a = new T.PerspectiveCamera(viewFov(c, shape), shape, 0.08, 600);
    applyCamera(a, c, h);
    const b = new T.PerspectiveCamera(),
      m = new T.Matrix4();
    mirrored(a, b, m);
    for (let i = 0; i < 200; i++) {
      const p = v(-4 + i * 0.31, 0, -0.215 * i);
      const raw = p.clone().project(a);
      const uv = p.clone().applyMatrix4(m);
      if (raw.z < 0 || raw.z > 1) continue;
      const err = Math.hypot(0.5 * (1 - raw.x) - uv.x, 0.5 * (1 + raw.y) - uv.y);
      worst = Math.max(worst, err);
      checked++;
    }
  }
console.log(checked, 'projected road points. Worst mirrored texture discrepancy', worst);
assert.ok(worst < 1e-6);
