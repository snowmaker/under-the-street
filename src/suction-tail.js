// A heightfield has no overhangs. Drop the intake through the closest
// open part of a pool. Fit the rigid foot when three adjacent samples
// are clear. A slim rubber pickup can work in a narrower hole.
import { CELL, height } from './field.js';
import { v } from './geometry.js';
const { min, max, abs } = Math;
export function pumpReach(s, ft, line) {
  if (!Number.isFinite(line) || line < 150 || line > s.maxDugY) return null;
  const y = (150 - line) / 20,
    p = s.wand.aim;
  const z = p.z;
  const d = s.vacTruck?.side === 'left' ? -1 : 1;
  let best = null,
    score = Infinity;
  for (let j = -3; j <= 3; j++)
    for (let k = -3; k <= 5; k++) {
      const x = ft + k * CELL * d,
        a = z + j * CELL;
      const floor = height(s.field, x, a);
      if (floor >= y - 0.013) continue;
      let top = floor;
      for (const [u, w] of [
        [-0.34, 0],
        [0.34, 0],
        [0, -0.34],
        [0, 0.34],
      ])
        top = max(top, height(s.field, x + u, a + w));
      if (top > y - 0.013) continue;
      const penalty = abs(k - 4) + abs(j) * 0.96;
      if (penalty >= score) continue;
      score = penalty;
      best = { x, y: max(y - 0.13, top + 0.009), z: a, skew: 0 };
    }
  return best;
}
export function suctionTail(s, ft, line) {
  const p = s.wand.aim,
    y = (150 - line) / 20;
  if (!Number.isFinite(y) || p.y >= y) return null;
  return [v(ft, 0.288, p.z), v(ft, min(0.185, 0.5 * y), p.z), v(ft, max(p.y + 0.005, y - 0.109), p.z)];
}
