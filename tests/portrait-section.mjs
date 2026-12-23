import { sectionLift } from '../src/inspect.js';
import { projection } from './cameras.mjs';
import { simulation } from '../src/simulation.js';
import { sectionData } from '../src/geology.js';
import { geologicalLabels } from '../src/labels.js';
import assert from 'node:assert/strict';
const sim = simulation();
const progress = process.argv.includes('--verbose');
let tests = 0,
  obscured = 0,
  touches = 0,
  clashes = 0,
  missing = 0,
  menu = 0;
const size = process.argv.includes('--more') ? 64 : 12;
for (let n = 0; n < size; n++) {
  const s = sim.load(n % 6, { seed: 42 + n * 493, shift: 4 + (n % 7) });
  const data = sectionData(s);
  for (const [w, h] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [393, 852],
    [428, 926],
    [412, 768],
    [512, 770],
    [744, 1024],
    [544, 728],
  ]) {
    const panel = h - Math.min(h * 0.32, 321) - 10;
    for (const name of ['xray', 'deep']) {
      const project = projection(name, w, h);
      const screen = (...args) => {
        const { x, y } = project(...args);
        return { x, y: y - h * 0.5 * sectionLift(w, h, name, data.downtown) };
      };
      for (const selected of data.pockets) {
        if (selected.hull && name !== 'deep') continue;
        const boxes = [],
          printed = [];
        const ctx = new Proxy(
          {
            measureText(t) {
              const px = this.font.match(/(\d+)px/)[1];
              return { width: 0.61 * px * t.length };
            },
            roundRect(x, y, width, height) {
              if (width > 8) boxes.push({ x, y, width, height });
            },
            fillText(t) {
              printed.push(t);
            },
          },
          { get: (o, k) => o[k] ?? (() => {}) },
        );
        geologicalLabels(ctx, screen, data, w, h, 0.72, true, selected);
        tests++;
        if (printed.length !== data.soil.length) {
          missing++;
          continue;
        }
        for (const [i, r] of boxes.entries()) {
          assert(r.x >= 0 && r.y >= 0 && r.x + r.width <= w + 1 && r.y + r.height <= h, 'in bounds');
          if (r.y < 99) menu++;
          if (r.y + r.height > panel) menu++;
          for (const b of boxes.slice(i + 1)) {
            if (r.x < b.x + b.width && r.x + r.width > b.x && r.y < b.y + b.height && r.y + r.height > b.y)
              clashes++;
          }
          for (const pick of data.pockets) {
            const dot = screen(pick.o?.x ?? pick.anchor ?? pick.x, -pick.d, pick.face ?? -2.56);
            touches++;
            if (
              dot.x + 2 > r.x &&
              dot.x - 2 < r.x + r.width &&
              dot.y + 2 > r.y &&
              dot.y - 2 < r.y + r.height
            ) {
              if (progress && obscured < 7)
                console.log(
                  w,
                  h,
                  name,
                  selected.id,
                  'covered',
                  pick.id,
                  'mark',
                  Math.round(dot.y),
                  'by',
                  i,
                  boxes.length,
                  r,
                );
              obscured++;
            }
          }
        }
      }
    }
  }
}
console.log(
  tests,
  'selections,',
  missing,
  'unlabelled,',
  clashes,
  'caption overlaps,',
  menu,
  'index collisions,',
  obscured,
  'of',
  touches,
  'inspector points obscured.',
);
if (process.argv.includes('--strict')) assert.equal(missing + clashes + menu + obscured, 0);
