import assert from 'node:assert/strict';
import { ticket, summary } from './work-player.mjs';
import { mixed } from './crew-player.mjs';
import { soilVolume } from '../src/field.js';
import { pinLanes } from '../src/radar.js';

const count = Number(process.env.STREETS ?? 3),
  seeds = [142, 7, 68, 2, 11, 95, 10, 410];
const near = (a, b) => Math.abs(a - b) < 0.0015;
let delivered = 0,
  stars = 0;
for (const pilot of ['pro', 'junior'])
  for (let i = 0; i < count; i++) {
    const seed = seeds[i] ?? 49 + i * 31;
    const r = ticket('trust', { seed, pilot });
    const { s, p } = r;
    assert.equal(s.scene.key, 'fidi');
    assert.ok(s.scene.rain);
    const echo = mixed(r);
    const marks = s.cart.targets;
    assert.equal(new Set(marks.map((q) => q.x)).size, marks.length);
    const lanes = pinLanes(marks, (x) => x * 15, 17);
    for (const a of lanes)
      for (const b of lanes) if (a !== b && a.lane === b.lane) assert.ok(Math.abs(a.x - b.x) > 17);
    const utilities = s.objs.filter((o) => !o.find && s.spec.inBox.includes(o.id));
    assert.ok(utilities.some((o) => o.id === 'deadduct' && !o.mark) && s.clues.length);
    assert.ok(utilities.some((o) => Math.abs(o.mark?.off) > 2));
    assert.ok(utilities.every((o) => marks.some((pt) => pt.x === o.x)));
    assert.ok(s.done && s.progress >= 0.85, JSON.stringify(summary(r)));
    assert.ok(near(soilVolume(s.field) + s.B.load + s.truckLoad + s.flight + s.wand.removed, 0));
    assert.ok(s.wand.dumps >= 3 && s.wand.water > 10);
    assert.equal(s.cart.passes, 2);
    assert.ok(s.truckLoad > 7 && s.spill < 0.0001);
    assert.ok(s.clock >= s.spec.clockRate * s.finishedAt + 10 + 15 * s.wand.dumps - 0.00001);
    if (i < 3) {
      assert.equal(s.cracks + s.scrapes, 0, JSON.stringify(summary(r)));
      assert.equal(s.caves, 0);
      assert.ok(s.acc >= 0.95, JSON.stringify(summary(r)));
      assert.equal(s.stars, 3);
      assert.ok(utilities.every((o) => o.exposed));
    }
    delivered += s.truckLoad;
    stars += s.stars;
    console.log(
      pilot,
      seed,
      s.acc.toFixed(3),
      s.clock.toFixed(1) + '/' + s.spec.par + ' min',
      s.stars + '★',
      s.t.toFixed(1) + ' s',
      s.truckLoad.toFixed(2) + ' ft³',
      s.cracks,
      'cracks',
      s.caves,
      'slides',
      s.touches,
      'touch',
    );
  }
console.log(2 * count + ' wet routes', stars + ' stars', delivered.toFixed(2) + ' ft³ to trucks.');
