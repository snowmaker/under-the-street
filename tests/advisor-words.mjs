// Count the rendered instruction including status, verbs, chords and taps.
// Campaign traces exercise successful routes. Also try inconvenient poses,
// wrong tools, contact blocks, missing the truck and changing bindings.
import assert from 'node:assert/strict';
import { coach } from '../src/coaching.js';
import { instructionHTML } from '../src/seat.js';
import { machine } from '../src/machine.js';
import { inverse, FLAT } from '../src/junior.js';
import { lowerSight } from '../src/valve.js';
import { publishPose } from '../src/pilot.js';
import { mkrng } from '../src/random.js';
import { ticket } from './work-player.mjs';

const random = mkrng(57121);
const lines = new Set();
const tooLong = new Set();
let longest = 0,
  total = 0;
function read(s, tool = 1) {
  coach(s, tool);
  const h = s.hint;
  assert.ok(h?.code || h?.release, 'Missing next key in ' + s.base.id);
  const line = instructionHTML(h)
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  const count = line.split(' ').length;
  if (count > 8) tooLong.add(line);
  if (tool === 2 && h.code === 'Space') assert.match(line, /blast.*vacuum/i);
  if (h.code === 'Digit2') assert.match(line, /blast.*vacuum/i);
  longest = Math.max(longest, count);
  lines.add(line);
  total++;
}
for (const [pilot, pattern] of [
  ['pro', 'ISO'],
  ['pro', 'SAE'],
  ['junior', 'ISO'],
]) {
  for (const job of ['free', 'feel', 'grade', 'pothole', 'trust', 'night', 'dunk', 'tires', 'pins']) {
    const { s } = ticket(job, { pilot, pattern, seed: 142 });
    if (s.cart) s.cart.passes = 1;
    for (let i = 0; i < 256; i++) {
      s.drive.arrows = i % 5 === 1;
      s.arm = machine(s.arm.base, {
        swing: (random() - 0.5) * 3.16,
        stick: -2.5 + random() * 1.82,
        boom: 0.25 + random() * 0.8,
        bucket: -2.69 + random() * 3.13,
      });
      publishPose(s);
      s.arm.block = i % 6 === 0 ? ['truck', 'road', 'tracks', 'utility', 'vac'][(i / 6) % 5] : '';
      s.B.load = 0;
      s.flight = 0;
      s.finalLoad = false;
      read(s);
      if (s.rodeo || s.target) continue;
      s.B.load = s.capacity;
      read(s);
      if (!s.box) continue;
      s.finalLoad = true;
      read(s);
      s.B.load = 0;
      s.flight = s.capacity / 2;
      read(s);
      s.flight = 0;
      read(s);
      for (const tool of s.spec.tools) if (tool !== 1) read(s, tool);
    }
  }
}
// Narrow transition at the long edge of the Mission opening.
{
  const { s } = ticket('feel', { pilot: 'junior', seed: 142 });
  const fore = 12.25;
  const yaw = lowerSight(s.arm.base, { fore, y: 4, yaw: 0 }, s.target.mark, true).turn;
  s.arm = machine(s.arm.base, inverse(fore, 4, FLAT, yaw));
  publishPose(s);
  read(s);
  assert.ok(s.hint.code === 'KeyS' && s.hint.fine);
}
assert.deepEqual([...tooLong], []);
console.log(total, 'instructions,', lines.size, 'distinct, longest', longest, 'words');
