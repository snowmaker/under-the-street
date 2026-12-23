// Keep the actual cut, airborne clods and truck between the keys M and P.
// Use the deep grade box and a thin first cut on Night Shift. The display cue alone directs travel.
// The pose decides when a second operator takes the seat.
import assert from 'node:assert/strict';
import { ticket } from './work-player.mjs';
import { angles } from '../src/machine.js';
import { soilVolume } from '../src/field.js';

const points = {
  cutting: (s) => s.B.load > 0.4 && s.tip.y < 0,
  lifting: (s) => s.B.load > 0.5 && s.tip.y > 1.2,
  swinging: (s) => s.B.load > 0.5 && Math.abs(s.tip.yaw) > 0.45,
  falling: (s) => s.flight > 0.08 && s.B.load > 0,
};
const streets = [
  ['grade', 142],
  ['grade', 68],
  ['grade', 2],
  ['grade', 91],
  ['grade', 12],
  ['grade', 32],
  ['night', 142],
  ['night', 68],
  ['night', 2],
  ['night', 32],
];
const paths = [
  ['pro', 'ISO', 'junior', 'ISO'],
  ['pro', 'SAE', 'pro', 'ISO'],
  ['junior', 'ISO', 'pro', 'ISO'],
  ['pro', 'ISO', 'pro', 'SAE'],
  ['pro', 'SAE', 'junior', 'SAE'],
  ['junior', 'SAE', 'pro', 'SAE'],
];
const snapshot = (s) => [
  angles(s.arm),
  s.tip.x,
  s.tip.y,
  s.tip.z,
  s.B.load,
  s.flight,
  s.truckLoad,
  s.drops.map((o) => [o.time, o.land, o.truck, o.x, o.z]),
  s.t,
  s.clock,
  s.field.revision,
  soilVolume(s.field),
  s.progress,
  s.acc,
  s.fines,
  s.cracks,
];
let total = 0,
  longest = 0;
const sides = new Set();
for (const [i, [job, seed]] of streets.entries())
  for (const [pilot, pattern, nextPilot, nextPattern] of paths) {
    for (const [phase, now] of Object.entries(points)) {
      const rain = i % 2 === 1;
      const { s, p, g, release } = ticket(job, { seed, rain, pilot, pattern, shift: 1 });
      const tag = [job, seed, phase, pilot, pattern, nextPilot, nextPattern].join(' ');
      let last = '',
        shifted = false;
      const issue = () => (s.hint?.code ? (s.hint.fine ? 'Shift+' : '') + s.hint.code : '');
      while (s.t < 90 && !s.done) {
        if (!shifted && now(s)) {
          const before = snapshot(s);
          g.input({ pilot: nextPilot, pattern: nextPattern });
          assert.deepEqual(snapshot(s), before, tag);
          assert.equal(s.pilot, nextPilot);
          assert.equal(s.pattern, nextPattern);
          assert.equal(s.drive.active, false);
          // A held letter must never actuate its new function on a switch.
          assert.ok(Object.keys(s.drive.keys).every((k) => k === 'Shift'));
          release();
          last = '';
          shifted = true;
        }
        const key = issue();
        if (key !== last) {
          last = '';
          if (key) {
            p.press('', 22);
            if (issue() !== key) continue;
            last = key;
          }
        }
        const tap = s.hint?.tap && Math.floor((s.t * 60) / 9) % 3 === 1;
        if (tap) p.press(key + '+' + s.hint.tap, 4);
        p.press(key, tap ? 5 : 9);
        if (s.truckLoad > 0.1 && s.flight < 1e-6 && s.B.load < 1e-5) break;
      }
      assert.ok(shifted, tag);
      assert.ok(
        s.truckLoad > 0.1 && s.flight < 1e-5 && s.spill < 1e-5 && !s.cracks,
        JSON.stringify([tag, s.hint?.text, s.truckLoad, s.flight, s.spill, p.track.slice(-4)]),
      );
      assert.ok(Math.abs(soilVolume(s.field) + s.truckLoad + s.B.load + s.flight) < 0.0001, tag);
      sides.add(s.truck.side);
      longest = Math.max(longest, s.t);
      total++;
    }
  }
assert.equal(sides.size, 2);
console.log(
  total,
  'mode and pattern changes during cutting, lifting, swinging or release, both truck sides. No spill or lost soil. Longest cycle',
  longest.toFixed(2),
  's.',
);
