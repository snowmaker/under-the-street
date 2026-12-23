// Start from independent joint poses. The expected move comes from the
// sampled errors at the surveyed far edge, before asking the advisor.
// Each draw contains competing errors. No hint supplies a target or score.
import assert from 'node:assert/strict';
import { ticket } from './work-player.mjs';
import { coach } from '../src/coaching.js';
import { mkrng } from '../src/random.js';
import { machine, polar, angles } from '../src/machine.js';
import { inverse, FLAT } from '../src/junior.js';
import { publishPose } from '../src/pilot.js';
import { instructionHTML } from '../src/seat.js';

const rng = mkrng(217940);
const rand = (a, b) => a + (b - a) * rng();
const signed = (a, b) => (rng() < 0.5 ? -1 : 1) * rand(a, b);
const keys = {
  swing: ['KeyD', 'KeyA'],
  stick: ['KeyS', 'KeyW'],
  boom: ['KeyK', 'KeyI'],
  bucket: ['KeyJ', 'KeyL'],
};
const check = (s, axis, delta) => {
  const state = angles(s.arm);
  coach(s, 1);
  const h = s.hint;
  const text = instructionHTML(h)
    .replace(/<[^>]*>/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  const fail = JSON.stringify({ pilot: s.pilot, seed: s.seed, state, axis, delta, text });
  assert.ok(text.split(' ').length <= 8, fail);
  assert.equal(h.axis, axis, fail);
  const code =
    s.pilot === 'junior' && axis === 'bucket'
      ? ['Space', 'KeyE']
      : s.pattern === 'SAE' && axis === 'stick'
        ? keys.boom
        : s.pattern === 'SAE' && axis === 'boom'
          ? keys.stick
          : keys[axis];
  assert.equal(h.code, code[+(delta > 0)], fail);
  assert.equal(h.sign, Math.sign(delta), fail);
  assert.ok(!h.fine, 'Fine correction while still out of position ' + fail);
  assert.deepEqual(angles(s.arm), state, 'Reading the advice must not move the arm');
};
const pose = (s, q) => {
  s.arm = machine(s.arm.base, q);
  publishPose(s);
};
for (const pilot of ['pro', 'junior']) {
  const kid = pilot === 'junior';
  const counts = { swing: 0, stick: 0, boom: 0, bucket: 0 };
  let draws = 0;
  for (let i = 0; i < 20; i++) {
    const { s } = ticket('grade', {
      seed: Math.floor(rand(1, 2 ** 32)),
      pilot,
      pattern: !kid && i % 3 === 1 ? 'SAE' : 'ISO',
    });
    const { x1, x2, z1, z2, grade } = s.box;
    const x = (x1 + x2) / 2;
    const { yaw } = polar(s.arm.base, x, (z1 + z2) / 2);
    const { fore } = polar(s.arm.base, x, z1 + 0.39);
    const cut = inverse(fore, 0.12 - grade, -1.927, yaw);
    // One coarse band per control. Pro uses joint radians. Junior reach
    // and lift use feet and the assist sets the empty bucket angle.
    const band = { swing: 0.265, stick: kid ? 1.36 : 0.218, boom: kid ? 3.1 : 0.36, bucket: 0.48 };
    const axes = kid ? ['swing', 'stick', 'boom'] : Object.keys(counts);
    const main = axes[i % axes.length];
    for (;;) {
      assert.ok(++draws < 500, 'Unreachable ' + [i, main, yaw, fore]);
      const e = {
        swing: signed(0.1, 1.12),
        stick: signed(0.1, 1.12),
        boom: -rand(0.04, 1.12),
        bucket: signed(0.1, 1.12),
      };
      e[main] = main === 'boom' ? -rand(1.13, kid ? 1.78 : 1.34) : signed(1.16, 2.06);
      // The assisted elbow must have enough reach to get this high.
      if (kid && main === 'boom') e.stick = e.boom * rand(0.88, 0.99);
      const heading = yaw - e.swing * band.swing;
      const q = kid
        ? inverse(fore - e.stick * band.stick, 3.55 - e.boom * band.boom, rand(-2.77, FLAT), heading)
        : {
            swing: heading,
            stick: cut.stick - e.stick * band.stick,
            boom: cut.boom + 0.25 - e.boom * band.boom,
            bucket: cut.bucket - e.bucket * band.bucket,
          };
      pose(s, q);
      const p = s.tip;
      // Reject poses clipped by a cylinder stop. The sampled errors must
      // describe the arm actually presented to the advisor.
      if (Object.entries(angles(s.arm)).some(([axis, v]) => Math.abs(v - q[axis]) > 1e-7)) continue;
      if (p.y < 0.5 || q.boom > 1.02 || Math.abs(p.yaw) > 0.68 || Math.abs(p.yaw - s.truck.target.yaw) < 0.7)
        continue;
      if (
        kid &&
        (Math.abs(p.fore - fore + e.stick * band.stick) > 1e-5 ||
          Math.abs(p.y - 3.55 + e.boom * band.boom) > 1e-5)
      )
        continue;
      if (main === 'boom' && p.y < 3.7) continue;
      const largest = axes.reduce((a, b) => (Math.abs(e[b]) > Math.abs(e[a]) ? b : a));
      check(s, largest, e[largest]);
      counts[largest]++;
      break;
    }
    // Reuse the same ticket and last hint. A big reach error on a
    // nearly straight return must supersede a fine heading adjustment.
    const next = {
      ...cut,
      swing: yaw + 0.031,
      stick: cut.stick + 0.55,
      boom: 0.9,
      bucket: cut.bucket + 0.24,
    };
    pose(s, kid ? inverse(fore + 3.1, 7.22, FLAT, yaw + 0.031) : next);
    check(s, 'stick', -1);
    pose(s, kid ? inverse(fore, 2.6, FLAT, yaw - 0.52) : { ...cut, boom: 0.64, swing: yaw - 0.52 });
    check(s, 'swing', 1);
    // Junior's fourth command is deliberate when loaded. A correctly
    // centered, lifted load over the bed has only the dump left to do.
    const bed = s.truck.target;
    pose(s, inverse(bed.fore + rand(-0.32, 0.32), rand(7.9, 8.9), -2.36, bed.yaw + signed(0.006, 0.025)));
    s.B.load = rand(0.22, s.capacity);
    check(s, 'bucket', 1);
  }
  console.log(pilot, '20 random first prompts', counts, 'plus 20 pull-ins, heading changes and bed dumps');
}
