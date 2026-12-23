import { clods, arc } from '../src/falling-earth.js';
import { floorAt } from '../src/breakout.js';
import { shot, runningTime, crossing, excavation } from '../src/dig-shot.js';
import { v } from '../src/geometry.js';
import assert from 'node:assert/strict';
const debris = clods(),
  p = v();
let close = 10,
  nearest,
  peak = 0,
  landed = 0,
  poses = 0,
  jumps = 0,
  falls = 0,
  cut = 0,
  buried = 0;
const past = new Map();
let worstLeap = 0,
  leap;
for (let i = 0; i <= runningTime * 120; i++) {
  const t = i / 120,
    s = shot(t);
  let count = 0;
  for (const o of debris) {
    const amount = arc(o, s, p);
    if (!amount) continue;
    assert.ok(p.toArray().every(Number.isFinite));
    if (past.has(o)) {
      const prev = past.get(o),
        l = p.distanceTo(prev);
      if (l > worstLeap) {
        worstLeap = l;
        leap = [o.group, t, p.toArray(), prev.toArray()];
      }
      if (l > 0.42) jumps++;
    }
    past.set(o, p.clone());
    for (const [x, z] of [
      [3.317, 5.371],
      [16.11, 7.531],
    ]) {
      const d = Math.hypot(x - p.x, z - p.z) - o.rad;
      if (d < close) {
        close = d;
        nearest = [x, o.group, t, p.toArray()];
      }
    }
    count++;
    poses++;
    if (i === runningTime * 120) landed++;
  }
  peak = Math.max(peak, count);
  if (s.y <= 0) {
    const ground = floorAt(s.x, s.z, s);
    buried = Math.max(buried, ground - s.y);
    assert.ok(s.x > excavation.lo && s.x < excavation.hi);
  }
}
console.log({ clods: debris.length, poses, landed, peak, close, nearest, jumps, worstLeap, leap, buried });
assert.ok(peak > 110 && landed > 89);
assert.ok(close > 1.31, 'debris reaches the crew');
assert.ok(worstLeap < 0.42, 'jump during rebound');
