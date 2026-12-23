import { laptops } from './mac-sizes.mjs';
// Project every label, including worst-case Night Shift jobs, with conservative
// font bounds. Actual browser text and scene composition are reviewed visually.
import assert from 'node:assert/strict';
import { projection } from './cameras.mjs';
import { geologicalLabels } from '../src/labels.js';
import { simulation } from '../src/simulation.js';
import { sectionData } from '../src/geology.js';

const sim = simulation();
const worlds = Array.from({ length: 40 }, (_, j) =>
  sectionData(sim.load(j % 6, { seed: 17 + j * 31, shift: 8 })),
);
let errors = 0,
  edgeLoss = 0;
for (const [w, h] of laptops) {
  const scale = Math.max(0.72, Math.min(1.33, w / 1180, h / 690));
  for (const name of ['xray', 'deep']) {
    let misses = 0,
      clashes = 0,
      smallest = 50;
    const project = projection(name, w, h);
    for (const data of worlds) {
      const rects = [],
        texts = [];
      const noop = () => {};
      const ctx = new Proxy(
        {
          measureText(t) {
            const px = this.font.match(/(\d+)px/)[1];
            smallest = Math.min(smallest, px);
            return { width: 0.59 * px * t.length };
          },
          fillText(t, x, y) {
            texts.push(t);
          },
          roundRect(x, y, bw, bh) {
            if (bw < 4) return;
            if (rects.some(([x0, y0, w0, h0]) => x < x0 + w0 && x + bw > x0 && y < y0 + h0 && y + bh > y0))
              clashes++;
            rects.push([x, y, bw, bh]);
          },
        },
        { get: (o, k) => o[k] || noop },
      );
      geologicalLabels(ctx, project, data, w, h, scale, true);
      misses += data.utilities.length - texts.filter((t) => t.endsWith(' ft')).length;
      for (let [x, y, bw, bh] of rects) if (x < 0 || y < 0 || x + bw > w || y + bh > h) edgeLoss++;
    }
    console.log(w + 'x' + h, name, 'missing', misses, 'overlaps', clashes, 'min px', smallest);
    errors += clashes + misses;
  }
}
console.log('Out of bounds', edgeLoss);
if (process.argv.includes('--strict')) assert.equal(errors + edgeLoss, 0);
