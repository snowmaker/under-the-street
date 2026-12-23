import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import { revealSeconds, revealFrame } from '../src/uncover.js';
import { configs, projection } from './cameras.mjs';
import { sectionLift } from '../src/inspect.js';

const count = Math.round(60 * revealSeconds);
let samples = 0,
  fastest = 0,
  worst = 0,
  cutoff = 0;
for (const end of configs.filter((a) => ['xray', 'deep'].includes(a.name))) {
  for (const [w, h] of laptops) {
    const screen = projection(end, w, h);
    let last,
      lastDepth = 0;
    const shift = sectionLift(w, h, end.name, true);
    for (let n = 0; n <= count; n++) {
      const { pose, depth } = revealFrame(n / 60, end);
      assert.equal(pose.name, end.name);
      const project = projection(pose, w, h);
      const p = project(26, 0, -2.33);
      const y = p.y - (shift * h) / 2;
      assert(y >= h * 0.23 && y < h * 0.73, 'street lip clears menu');
      assert(depth >= lastDepth, 'uncover runs in order below the street');
      if (last) {
        const jump = Math.abs(p.y - last.y) / h;
        fastest = Math.max(fastest, jump);
        if (p.y > last.y) worst = Math.max(worst, (p.y - last.y) / h);
      }
      if (n === count) {
        const target = screen(26, 0, -2.33);
        cutoff = Math.max(cutoff, Math.hypot(target.x - p.x, target.y - p.y));
        assert(depth > 24);
      }
      samples++;
      last = p;
      lastDepth = depth;
    }
  }
}
console.log(
  samples,
  'reveal samples, max change',
  fastest.toFixed(5),
  'of frame per tick. Rise error',
  worst.toFixed(5),
  'final error',
  cutoff.toFixed(6),
  'px',
);
assert(fastest <= 0.014 && worst < 0.001 && cutoff < 1e-5);
