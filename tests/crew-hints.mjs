// No hidden object positions or hydraulic state. Read the next key,
// and blend in the printed four-frame tap if a pull invites it.
import assert from 'node:assert/strict';
import { ticket } from './work-player.mjs';
import { instructionHTML } from '../src/seat.js';

// The precision driver can skip a whole steering correction. Check the
// slower prompt-only route too, including the short holds between strips.
const checked = new Set();
export function crewByPrompt(r, { read = 22, sample = 9, limit = 1650 } = {}) {
  const { s, p } = r;
  const issue = () => {
    if (s.done) return '';
    const h = s.hint;
    assert.ok(h?.code || h?.release, 'Missing cap on ' + s.base.id + ' ' + s.seed);
    const id = [h.code, h.release, h.fine, h.hold, h.tap, h.prefix, h.text].join('/');
    if (!checked.has(id)) {
      const line = instructionHTML(h)
        .replace(/<[^>]+>/g, ' ')
        .trim()
        .replace(/\s+/g, ' ');
      assert.ok(line.split(' ').length <= 8, [s.base.id, s.seed, s.pilot, s.pattern, line].join(' '));
      checked.add(id);
    }
    return h.code ? (h.fine ? 'Shift+' : '') + h.code : '';
  };
  let held = '',
    repeat = 0,
    changes = 0;
  while (!s.done && s.t < limit) {
    const command = issue();
    if (command !== held) {
      held = '';
      changes++;
      p.press('', read);
      if (command !== issue()) continue;
      held = command;
      repeat = 0;
    }
    const tap = ++repeat % 3 === 0 && s.hint?.tap;
    if (tap) p.press(command + '+' + tap, 4);
    if (!s.done) p.press(command, sample - (tap ? 4 : 0));
  }
  r.release();
  return changes;
}
const seeds = process.env.EXTENDED ? [142, 2, 66] : [142];
for (const seed of seeds)
  for (const job of ['pothole', 'trust', 'night'])
    for (const pilot of ['pro', 'junior']) {
      const r = ticket(job, { seed, pilot, shift: 5, pattern: seed === 66 ? 'SAE' : 'ISO' });
      const changes = crewByPrompt(r);
      const { s, p } = r;
      assert.ok(
        s.done?.ok && s.progress >= 0.85,
        JSON.stringify([job, seed, pilot, s.hint, s.tank, s.progress, p.track.slice(-6)]),
      );
      assert.ok(s.truckLoad > 0 && s.wand.removed > 2);
      assert.equal(s.cracks, 0);
      if (job !== 'pothole') assert.ok(s.cart.passes >= 2);
      console.log(
        job,
        seed,
        pilot,
        s.pattern,
        changes,
        'instructions',
        s.t.toFixed(1),
        's',
        Math.round(100 * s.acc) + '% on grade',
        s.stars + '★',
      );
    }

// The second return on this angled truck used to alternate between
// lowering and lifting while the empty bucket was still above the rail.
{
  const r = ticket('night', { seed: 537852546, shift: 1, pilot: 'junior' });
  const changes = crewByPrompt(r);
  const { s } = r;
  assert.ok(s.done?.ok && s.truckLoad > s.capacity && s.acc >= 0.95);
  assert.equal(s.cracks + s.scrapes + s.spill, 0);
  console.log('Junior cleared the angled headboard and finished in', changes, 'instructions.');
}

// The rain pulses on the same cadence as this player's key checks.
// Once the pool drains, the jet must move off the cleared spot.
{
  const r = ticket('trust', { seed: 2492933990, pilot: 'pro' });
  const changes = crewByPrompt(r);
  const { s, p } = r;
  assert.ok(s.scene.rain && s.wand.water > 0 && s.wand.handoff === 'done');
  assert.ok(s.done?.ok && s.acc >= 0.95 && !s.cracks && !s.scrapes);
  const longest = Math.max(...p.track.filter((t) => t.chord === 'Space').map((t) => t.frames)) / 60;
  assert.ok(longest > 0 && longest < 90, 'Stalled in the drained pool for ' + longest + ' seconds');
  console.log(
    'Pro finished wet FiDi in',
    changes,
    'instructions. Longest jet hold',
    longest.toFixed(1),
    's.',
  );
}

// Long, wet boxes can leave an isolated corner at the near edge. A
// shallow Pro scoop there used to alternate lift/lower. A Junior pass
// could stay just short of the patch or try to haul a teaspoon of dirt.
if (process.env.EXTENDED) {
  for (const seed of [3990701995, 2384291056, 2847712942]) {
    for (const pilot of ['pro', 'junior']) {
      const r = ticket('night', { seed, shift: 8, rain: true, pilot });
      const prompts = crewByPrompt(r);
      const { s } = r;
      const tag = [pilot, seed, s.progress, s.spill, s.hint?.text].join(' ');
      assert.ok(s.done?.ok && s.progress >= 0.85 && s.truckLoad > 1, tag);
      assert.equal(s.cracks, 0, tag);
      assert.ok(s.spill < 0.002, tag);
      console.log(
        pilot,
        seed,
        prompts,
        'instructions on wet shift 8, delivered',
        s.truckLoad.toFixed(3),
        'ft³',
      );
    }
  }
}
console.log(checked.size, 'distinct ground crew instructions fit in eight words, including the keys.');
