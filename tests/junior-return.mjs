// A child may let go for up to 0.7 seconds to read each new prompt.
// Make sure the empty bucket makes it back across the high front rail
// even when a prior tip stroke ended just below the headboard.
import assert from 'node:assert/strict';
import { ticket } from './work-player.mjs';
import { instructionHTML } from '../src/seat.js';
const initial = [142, 4, 6, 7, 32, 66, 68];
const count = Number(process.env.APPROACHES || 7);
let countJobs = 0,
  worst = 0,
  lifts = 0;
const sides = new Set();
for (const [id, shift] of [
  ['grade', 1],
  ['pothole', 1],
  ['trust', 1],
  ['night', 1],
  ['night', 7],
]) {
  for (let i = 0; i < count; i++)
    for (const [read, sample] of [
      [22, 9],
      [30, 12],
      [36, 15],
      [42, 18],
    ]) {
      const seed = initial[i] ?? (i * 4 + sample / 3 - 3) * 797;
      const { s, p, g } = ticket(id, { seed, shift, pilot: 'junior' });
      let last = '',
        ready = false,
        hit = false;
      const issue = () => (s.hint?.code ? (s.hint.fine ? 'Shift+' : '') + s.hint.code : '');
      while (!s.done && s.t < 92 && !ready) {
        const cue = s.hint;
        assert.ok(cue?.code || cue?.release);
        const printed = instructionHTML(cue)
          .replace(/<[^>]*>/g, ' ')
          .trim()
          .split(/\s+/);
        assert.ok(printed.length <= 8, printed.join(' '));
        if (cue.text === 'clear the bed rail' && s.truckLoad > 0.1) hit = true;
        const k = issue();
        if (k !== last) {
          last = '';
          if (k) {
            p.press('', read);
            if (k !== issue()) continue;
            last = k;
          }
        }
        p.press(k, sample);
        const clear = g.tool === 2 || (Math.abs(s.truck.target.yaw - s.tip.yaw) > 0.55 && s.tip.y < 2);
        if (s.truckLoad > 0.1 && Math.abs(s.flight) < 1e-5 && clear) ready = true;
      }
      assert.ok(
        ready,
        JSON.stringify({ id, seed, shift, read, sample, hint: s.hint, last: p.track.slice(-5) }),
      );
      assert.equal(s.cracks, 0);
      if (hit) lifts++;
      sides.add(s.truck.side);
      worst = Math.max(s.t, worst);
      countJobs++;
    }
}
assert.equal(sides.size, 2);
assert.ok(lifts > 0);
console.log(
  countJobs,
  'Junior dump and return cycles on both sides.',
  lifts,
  'required lift guidance after unloading. Longest cycle',
  worst.toFixed(2),
  's.',
);
