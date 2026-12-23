// Two-dimensional clearance of footprints (feet). Test both sides of
// each closure, including all the weighted feet, and a margin on the lane.
import assert from 'node:assert/strict';
import { closurePlan } from '../src/closures.js';
import { hillStreet } from '../src/hillside.js';
import { forecast } from '../src/daylight.js';
import { SCENES } from '../src/content.js';
const { cos, sin, abs, min, max } = Math;
function footprint(kind, x, z, w, d, yaw = 0) {
  const c = cos(yaw),
    s = sin(yaw);
  return {
    kind,
    x,
    z,
    h: w * 0.5,
    k: d * 0.5,
    axes: [
      [c, -s],
      [s, c],
    ],
  };
}
function extent({ kind, x, z, yaw, size: k }) {
  const [w, d] = {
    rail: [k + 0.362, 2.099],
    cone: [k * 1.63, k * 1.63],
    barrel: [2.19, 2.19],
    stick: [1.47, 1.47],
    board: [k, 2.69],
    diamond: [2.51, 2.97],
  }[kind];
  return footprint(kind, x, z, w, d, yaw);
}
function gap(A, B) {
  const span = (obj, i, j) =>
    obj.h * abs(i * obj.axes[0][0] + j * obj.axes[0][1]) +
    obj.k * abs(i * obj.axes[1][0] + j * obj.axes[1][1]);
  let best = -1e9;
  for (const [x, z] of [...A.axes, ...B.axes]) {
    best = max(best, abs(x * (B.x - A.x) + z * (B.z - A.z)) - span(A, x, z) - span(B, x, z));
  }
  return best;
}
function equipment(F, sign) {
  const bed = footprint.bind(null, 'truck');
  const lit = F.dark || F.rain || F.fog || F.hill || F.dusk;
  const station = [];
  if (sign < 0) {
    station.push(bed(9.51, -9.03, 8.43, 20.23), footprint('plates', 44.29, 0.41, 5.29, 9.39));
    station.push(F.hv ? bed(42.143, -14.115, 8.49, 20.28) : footprint('plates', 40.927, -13.9, 5.29, 9.451));
    if (lit) station.push(footprint('light', F.hv ? 36.34 : 37.74, -18.918, 2.49, 2.53));
    station.push(footprint('dig', 29, 1.865, 22, 8.13));
    station.push(footprint('lid', 15.8, -9.747, 2.65, 2.65));
    if (F.hill) station.push(footprint('lid', hillStreet.circleX, -hillStreet.circleZ, 7.59, 7.59));
  } else {
    station.push(bed(11.437 - 3.93 * sin(0.102), 22.183 - 3.93 * cos(0.102), 8.43, 20.25, 0.102));
    station.push(footprint('lid', 14.317, 12.352, 3, 3));
    station.push(footprint('plates', 39.97, 21.761, 5.29, 9.481));
    if (lit) {
      station.push(footprint('light', 39.649, 11.893, 2.49, 2.53));
      station.push(footprint('light', 5.819, 7.812, 2.49, 2.53));
    }
    station.push(footprint('dig', 29, 1.865, 22, 8.13));
  }
  if (F.hill)
    for (const x of [hillStreet.up, hillStreet.down])
      for (const off of [-1, 0, 1]) {
        station.push(footprint('rail', x + (off * hillStreet.gauge) / 2, sign * 14.38, 0.227, 23.23));
      }
  return station;
}

const more = process.argv.includes('--more');
const faults = {};
let probes = 0,
  plans = 0,
  minimum = 100;
for (const [key, scene] of Object.entries(SCENES)) {
  const F = forecast({ scKey: key, scene });
  F.rain = true;
  for (const hv of [true, false])
    for (const sign of [-1, 1]) {
      F.hv = hv;
      const blocks = equipment(F, sign);
      const seen = new Set();
      for (let i = 0; i < (more ? 1024 : 96); i++) {
        const seed = 134 + i * 54762;
        const layout = closurePlan(F, sign, seed);
        assert.deepEqual(layout, closurePlan(F, sign, seed));
        const shapes = layout.map(extent);
        seen.add(JSON.stringify(layout));
        plans++;
        for (const [k, A] of shapes.entries()) {
          for (const B of [...shapes.slice(k + 1), ...blocks]) {
            const margin = gap(A, B);
            minimum = min(margin, minimum);
            probes++;
            if (margin < 0.025) {
              const name = [key, Number(hv), sign, A.kind, B.kind].join('/');
              const prev = faults[name];
              if (!prev || prev.gap > margin) faults[name] = { gap: margin, seed, p: [A.x, A.z, B.x, B.z] };
            }
          }
        }
      }
      assert.equal(seen.size, more ? 1024 : 96, 'seed did not vary the block');
    }
}
console.log(
  plans,
  'reproducible closures.',
  probes,
  'clearance checks, worst separation',
  minimum.toFixed(3),
  'ft.',
);
for (const [key, { gap, seed, p }] of Object.entries(faults))
  console.log(key, gap.toFixed(3), seed, p.map((x) => x.toFixed(2)).join(' '));
assert.equal(Object.keys(faults).length, 0);
