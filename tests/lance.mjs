import { ticket, summary } from './work-player.mjs';
import { peel, vac, moveTool, draw, outline } from './crew-player.mjs';
import { TANK, HV_RATE } from '../src/ground-tools.js';
import { soilVolume, height, cellX, cellZ } from '../src/field.js';
import assert from 'node:assert/strict';
const { abs } = Math;
const runs = Number(process.env.STREETS || 2);
for (const pilot of ['pro', 'junior']) {
  for (let i = 0; i < runs; i++) {
    const seed = [142, 7, 8, 4, 5, 2][i] ?? i;
    const r = ticket('pothole', { pilot, seed });
    const { s, p } = r;
    p.press('2', 7);
    p.press('Space', 120);
    assert.equal(s.wand.flow, 'paved');
    assert.equal(s.field.revision, 0, 'Jet must not break asphalt');
    assert.equal(s.tank, 0);
    const here = { ...s.wand.aim };
    p.press('ArrowRight', 5);
    p.press('ArrowDown', 5);
    p.press('', 12);
    assert.ok(abs(s.wand.aim.x - here.x - 0.39) < 1e-7);
    assert.ok(abs(s.wand.aim.z - here.z - 0.39) < 1e-7);
    const tick = s.clock;
    p.press('F', 3);
    assert.ok(abs(s.clock - tick - 0.05) < 1e-6, 'No dump cost when empty');
    p.press('1', 4);
    p.press('', 5);
    const all = peel(s, p, { depth: pilot === 'pro' ? 0.165 : 0.126 });
    assert.ok(s.truckLoad > 0);
    const before = Array.from(s.field.cut);
    const contacts = [s.cracks, s.touches, s.scrapes];
    const time = s.t,
      minutes = s.clock;
    const { passes } = vac(s, p);
    assert.deepEqual([s.cracks, s.touches, s.scrapes], contacts, 'The pump can never strike a utility');
    assert.ok(s.done && s.acc >= 0.85, JSON.stringify(summary(r)));
    assert.ok(
      s.objs.filter((o) => o.method === 'wand').length === 2,
      'Find the marked crossings with the lance',
    );
    assert.ok(s.wand.dumps >= 2 && s.wand.removed > 2 * TANK);
    assert.ok(
      abs(s.clock - minutes - (s.t - time) - 15 * s.wand.dumps) < 0.00001,
      'Charge 15 min for each tank',
    );
    assert.ok(s.wand.removed <= (s.t - time) * (HV_RATE + 0.0001));
    assert.ok(s.moved / (time - 2) > 0);
    assert.deepEqual(Array.from(s.field.cut), before, 'No new asphalt opened by the wand');
    const mass = soilVolume(s.field) + s.B.load + s.truckLoad + s.flight + s.wand.removed;
    assert.ok(abs(mass) < 0.0007, 'Mass balance ' + mass);
    console.log(
      pilot,
      seed,
      passes,
      'passes',
      s.wand.removed.toFixed(2),
      'ft³ pumped,',
      s.wand.dumps,
      'tank visits,',
      s.stars,
      'stars,',
      s.acc.toFixed(3),
      'grade',
    );
  }
}
