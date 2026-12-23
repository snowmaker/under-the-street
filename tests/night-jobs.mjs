import { ticket, summary } from './work-player.mjs';
import { mixed } from './crew-player.mjs';
import { soilVolume } from '../src/field.js';
import { recordBook, nextJob } from '../src/records.js';
import assert from 'node:assert/strict';
export const nightJobs = [
  { seed: 4, shift: 1 },
  { seed: 32, shift: 3 },
  { seed: 2, shift: 7 },
];
export function nightOrder(opts) {
  const r = ticket('night', opts);
  mixed(r, { bulk: 0, detail: false });
  return r;
}
if (import.meta.main) {
  const book = recordBook(null);
  const sides = new Set(),
    districts = new Set();
  let runs = 0;
  for (const pilot of ['pro', 'junior']) {
    let last = 0;
    for (const job of nightJobs) {
      const r = nightOrder({ ...job, pilot });
      const { s } = r;
      assert.ok(
        s.done && s.truckLoad > 7 && s.spill < 0.001 && s.cart.passes === 2,
        JSON.stringify(summary(r)),
      );
      assert.equal(s.cracks + s.scrapes, 0);
      assert.ok(s.acc >= 0.95 && s.stars === 3, JSON.stringify(summary(r)));
      assert.equal(s.wand.water > 0, !!s.scene.rain);
      const mass = soilVolume(s.field) + s.B.load + s.truckLoad + s.flight + s.wand.removed;
      assert.ok(Math.abs(mass) < 0.0015);
      sides.add(s.truck.side);
      districts.add(s.scKey);
      s.streak = last;
      book.complete(s);
      book.complete(s);
      const next = nextJob(s);
      last++;
      assert.deepEqual(next, { id: 'night', streak: last, shift: s.shift + 1 });
      assert.equal(book.best.night, Math.max(1, Math.min(3, runs + 1)));
      runs++;
      console.log(
        pilot,
        s.scKey,
        s.seed,
        'shift',
        s.shift,
        s.truck.side,
        s.acc.toFixed(4),
        s.stars + '★',
        s.clock.toFixed(1) + '/' + s.spec.par,
      );
    }
  }
  assert.equal(runs, 6);
  assert.equal(sides.size, 2);
  assert.equal(districts.size, 3);
  console.log(runs, 'jobs, both truck positions, both pilots, dry, rain and fog. No spills or strikes.');
}
