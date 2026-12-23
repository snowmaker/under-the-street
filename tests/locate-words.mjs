import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import { paintPlan, projectPaint, clearPaint } from '../src/markings.js';
import { simulation } from '../src/simulation.js';
import { projection } from './cameras.mjs';

let corrected = 0,
  checks = 0;
const sim = simulation(),
  layouts = [];
for (const level of [0, 1, 2, 3, 4, 5])
  for (let seed = 14; seed < 64; seed++)
    layouts.push({ level, seed, plan: paintPlan(sim.load(level, { seed, shift: 4 })) });
for (const [w, h] of laptops) {
  const k = Math.max(0.72, Math.min(1.33, w / 1180, h / 690)),
    half = Math.max(14, 16 * k);
  const top = h < 501 ? 75 : 107;
  for (const view of [
    'operator',
    'cab',
    'grade',
    { pos: [32.33, 8.294, 8.75], look: [28.12, -1.513, 0.4], fov: 58 },
  ]) {
    const screen = projection(view, w, h);
    for (const { level, seed, plan } of layouts) {
      const words = projectPaint(plan, screen);
      for (const m of words)
        for (const y of [m.t, m.b, (m.t + m.b) * 0.5]) {
          const side = m.l + m.r < w ? 1 : -1;
          const x = side > 0 ? m.l - 7 : m.r + 7,
            width = 85 * k;
          const bottom = h - 33;
          if (y <= top || y >= bottom) continue;
          const chosen = clearPaint(words, x, y, side, width, half, top, bottom);
          assert.ok(chosen >= top && chosen <= bottom);
          const left = side === 1 ? x : x - width,
            right = left + width;
          const fits = (p) =>
            words.every(
              (word) => word.l > right || word.r < left || word.b + half <= p || word.t - half >= p,
            );
          assert.ok(fits(chosen), [view, level, seed, w, h, y, chosen]);
          checks++;
          if (y !== chosen) corrected++;
        }
    }
  }
}
assert.ok(corrected > 20000);
console.log(corrected, 'of', checks, 'overlapping grade readings moved clear of the projected paint.');
