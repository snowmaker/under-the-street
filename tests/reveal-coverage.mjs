import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulation } from '../src/simulation.js';
import { finishTicket } from './finish-ticket.mjs';
import { geologicalLabels } from '../src/labels.js';
import { pressRoom } from '../src/inspect.js';
import { projection } from './cameras.mjs';
import { sectionData } from '../src/geology.js';

const sim = simulation();
const overtime = process.argv.includes('--overtime');
const timings = [];
const widths = process.env.WIDTHS ? JSON.parse(readFileSync(process.env.WIDTHS, 'utf8')) : null;
let count = 0,
  marks = 0,
  covers = 0,
  fittings = 0,
  blocked = 0,
  shop = 0,
  cuts = 0,
  clash = 0;
let leads = 0,
  oblique = 0,
  rail = 0,
  overlap = 0,
  obscured = 0;
let monuments = 0,
  covered = 0;
function clips(x, y, tx, ty, { lx, ly, ww, hh }) {
  let low = 0,
    high = 1;
  for (const [p, delta, left, size] of [
    [x, tx - x, lx, ww],
    [y, ty - y, ly, hh],
  ]) {
    if (Math.abs(delta) < 1e-8) {
      if (p <= left || p >= left + size) return false;
    } else {
      const a = (left - p) / delta,
        b = (left + size - p) / delta;
      low = Math.max(low, Math.min(a, b));
      high = Math.min(high, Math.max(a, b));
    }
  }
  return high > low;
}
let areas = 0,
  heightTotal = 0,
  short = 0,
  contextLabels = 0,
  contextMissing = 0;
const visible = (x, y, q) => x + 2 > q[0] && x - 2 < q[0] + q[2] && y + 2 > q[1] && y - 2 < q[1] + q[3];
const trials = process.argv.includes('--more') ? 128 : 30;
for (let n = 0; n < trials; n++) {
  const id = overtime ? (n % 4 === 0 ? 4 : 5) : n % 6;
  const seed = overtime
    ? 39817 + 463 * n
    : ([14, 142, 99, 784, 440, 193, 20, 1124, 508, 763][n] ?? 9845 + n * 7);
  const S = sim.load(id, { seed, shift: overtime ? 7 + (n % 15) : 6 });
  sim.start();
  finishTicket(sim);
  assert.ok(S.done);
  const data = sectionData(S);
  for (const [w, h] of laptops)
    for (const name of ['xray', 'deep']) {
      const screen = projection(name, w, h);
      const rectangles = [],
        texts = [];
      const ctx = new Proxy(
        {
          measureText(t) {
            const px = this.font.match(/(\d+)px/)[1];
            if (!widths) return { width: 0.55 * px * t.length };
            const { mono, tags } = widths[px];
            if (this.font.endsWith('monospace')) return { width: mono * t.length };
            assert.ok(tags[t], `Missing font sample for ${t}`);
            return { width: tags[t] };
          },
          roundRect(x, y, bw, bh) {
            if (bw > 8) rectangles.push([x, y, bw, bh]);
          },
          fillText(t) {
            texts.push(t);
          },
        },
        { get: (o, key) => o[key] ?? (() => {}) },
      );
      const scale = Math.min(1.33, Math.max(0.72, Math.min(w / 1180, h / 690)));
      const began = performance.now();
      const tags = geologicalLabels(ctx, screen, data, w, h, scale);
      timings.push(performance.now() - began);
      for (const p of data.pockets) {
        if (!p.context || p.a == null) continue;
        const at = screen(p.anchor, -p.d, -2.56);
        if (at.x < 0 || at.x > w || at.y > h - 12) continue;
        contextLabels++;
        if (!tags.some((tag) => tag.p === p)) contextMissing++;
      }
      const buttons = [];
      for (const tag of tags) {
        const space = pressRoom(tag, tags, h, h < 449 ? 53 : 69);
        const top = tag.ly - space.top,
          bottom = tag.ly + tag.hh + space.bottom;
        const left = tag.lx - 2,
          right = tag.lx + tag.ww + 2;
        for (const [l, r, t, b] of buttons) {
          assert(!(left < r && right > l && top + 0.01 < b && bottom > t + 0.01), 'touch targets overlap');
        }
        buttons.push([left, right, top, bottom]);
        areas++;
        heightTotal += bottom - top;
        if (bottom - top < 24 - 1e-7) {
          if (process.argv.includes('--verbose')) console.log('short', seed, w, h, tag.text, bottom - top);
          short++;
        }
      }
      const runs = data.pockets
        .filter((p) => p.a != null)
        .map((p) => {
          const l = screen(p.b, -p.d + 0.57 * p.hh, -1.91);
          const r = screen(p.a, -p.d - 0.57 * p.hh, -1.91);
          return [l.x, l.y, r.x, r.y];
        });
      // Count long pointers passing through the middle of unrelated
      // services. Exclude the immediate neighborhood of the marked end.
      const previous = [];
      for (const { pins, p } of tags)
        for (const { x, y, tx, ty } of pins) {
          const reach = Math.hypot(tx - x, ty - y) / scale;
          assert.ok(p.o?.card || p.id);
          assert.ok(Number.isFinite(reach));
          const other = runs.filter(
            ([l, t, r, b]) =>
              x < l - 6 * scale || x > r + 6 * scale || y < t - 8 * scale || y > b + 8 * scale,
          );
          let over = 0;
          for (let j = 0; j < 24; j++) {
            const u = x + ((tx - x) * (j + 0.5)) / 24,
              v = y + ((ty - y) * (j + 0.5)) / 24;
            if (other.some(([l, t, r, b]) => u >= l && u <= r && v >= t && v <= b)) over++;
          }
          if ((over * reach) / 24 > 24) oblique++;
          for (const tag of tags)
            if (tag.p !== p && clips(x, y, tx, ty, tag)) {
              obscured++;
              if (process.argv.includes('--leaders'))
                console.log('under', id, seed, name, w, h, p.o?.card ?? p.id, tag.p.o?.card ?? tag.p.id);
            }
          for (const { x: a, y: b, tx: c, ty: d, other: from } of previous) {
            const ab = (tx - x) * (b - y) - (ty - y) * (a - x),
              cd = (tx - x) * (d - y) - (ty - y) * (c - x);
            const pt = (c - a) * (y - b) - (d - b) * (x - a),
              end = (c - a) * (ty - b) - (d - b) * (tx - a);
            if (ab * cd < 0 && pt * end < 0) {
              overlap++;
              if (process.argv.includes('--leaders'))
                console.log(
                  'cross',
                  id,
                  seed,
                  name,
                  w,
                  h,
                  from,
                  p.o?.card ?? p.id,
                  [x, y, tx, ty, a, b, c, d].map(Math.round).join(','),
                );
            }
          }
          previous.push({ x, y, tx, ty, other: p.o?.card ?? p.id });
          rail = Math.max(rail, reach);
          leads++;
        }
      assert.equal(
        texts.filter((t) => t.endsWith(' ft')).length,
        data.utilities.length,
        'missing utility label',
      );
      for (const [i, [x, y, a, b]] of rectangles.entries()) {
        assert(x >= 0 && y >= 0 && x + a <= w && y + b <= h);
        for (const [u, v, c, d] of rectangles.slice(i + 1))
          if (x < u + c && x + a > u && y < v + d && y + b > v) clash++;
      }
      const hidden = (p) => rectangles.some((q) => visible(p.x, p.y, q));
      for (const u of data.pockets) {
        if (u.arch || u.id === 'vault' || u.hull) {
          const pt = screen(u.x, -u.d, -2.18);
          if (pt.y < h - 12 && pt.x > 0 && pt.x < w) {
            monuments++;
            if (hidden(pt)) {
              covered++;
              if (process.argv.includes('--verbose'))
                console.log(
                  'opening',
                  id,
                  seed,
                  name,
                  w,
                  h,
                  u.id,
                  texts[rectangles.findIndex((q) => visible(pt.x, pt.y, q))],
                );
            }
          }
        }
        if (!u.a || !u.b || u.hull || u.arch) continue;
        if (u.real) {
          const point = screen(u.o.x, -u.d, -2.38);
          fittings++;
          if (hidden(point)) {
            if (process.argv.includes('--verbose'))
              console.log([
                id,
                seed,
                name,
                w,
                h,
                u.id,
                point.x.toFixed(2),
                point.y.toFixed(2),
                texts[rectangles.findIndex((q) => visible(point.x, point.y, q))],
              ]);
            blocked++;
          }
        }
        for (let j = 0; j < 36; j++) {
          const px = screen(u.a + ((u.b - u.a) * (j + 0.5)) / 36, -u.d, -1.61);
          if (px.x < 0 || px.x > w) continue;
          marks++;
          if (hidden(px)) {
            if (process.argv.includes('--trace'))
              console.log(
                'line',
                seed,
                name,
                w,
                h,
                u.id,
                px.x.toFixed(1),
                px.y.toFixed(1),
                texts[rectangles.findIndex((q) => visible(px.x, px.y, q))],
              );
            covers++;
          }
        }
      }
      for (const [i, d] of data.profile.entries()) {
        if (!d) continue;
        cuts++;
        const pt = screen((i + 0.5) * 0.25, -d, -2.34);
        if (hidden(pt)) {
          if (process.argv.includes('--verbose'))
            console.log(
              'floor',
              id,
              seed,
              name,
              w,
              i,
              pt.x.toFixed(2),
              pt.y.toFixed(2),
              texts[rectangles.findIndex((q) => visible(pt.x, pt.y, q))],
            );
          shop++;
        }
      }
      count++;
    }
}
console.log(
  count,
  'completed views,',
  clash,
  'clashes,',
  blocked,
  'of',
  fittings,
  'fittings covered,',
  covers,
  'of',
  marks,
  'line samples,',
  shop,
  'of',
  cuts,
  'floor samples covered.',
);
console.log('Missing labels for ancillary services', contextMissing, 'of', contextLabels);
console.log(
  oblique,
  'long crossings in',
  leads,
  'pointers.',
  overlap,
  'pointer intersections. Max length',
  rail.toFixed(1),
  'logical px.',
);
console.log(obscured, 'pointers passing through another caption.');
console.log(covered, 'of', monuments, 'large opening centers under captions.');
console.log(
  areas,
  'touch targets. Mean height',
  (heightTotal / areas).toFixed(1),
  'px.',
  short,
  'under 24 px.',
);
timings.sort((a, b) => a - b);
console.log(
  'Layout time in Node, ms p50 / p95 / p99',
  ...[0.5, 0.95, 0.99].map((frac) => timings[Math.floor(frac * timings.length)].toFixed(1)),
);
assert.equal(count, trials * laptops.length * 2);
if (process.argv.includes('--strict')) {
  assert.equal(contextMissing, 0);
  assert.equal(short, 0);
  assert.equal(clash, 0);
  assert.equal(blocked, 0);
  assert.equal(covers, 0);
  assert.equal(shop, 0);
  assert(oblique / leads < 0.012);
  assert(overlap / leads < 0.005);
  assert.equal(covered, 0);
  assert(obscured / leads < 0.002);
}
