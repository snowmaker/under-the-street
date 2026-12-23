import assert from 'node:assert/strict';
import { simulation } from '../src/simulation.js';
import { JOBS } from '../src/content.js';
import { coach, remind, releasePoint } from '../src/coaching.js';
import { actionKey } from '../src/controls.js';
import { distance } from '../src/machine.js';
const free = JOBS.findIndex((j) => j.id === 'free');
for (const pilot of ['pro', 'junior'])
  for (const pattern of ['ISO', 'SAE']) {
    const g = simulation();
    const s = g.load(free, { pilot, pattern, seed: 142 });
    const d = s.drive;
    g.start();
    assert.ok(!s.lesson);
    assert.equal(s.hint?.code, actionKey(d, 'stick', 1));
    const route = [];
    const issue = () => (s.hint?.code ? (s.hint.fine ? 'Shift+' : '') + s.hint.code : '');
    let key = '';
    while (s.t < 30 && s.truckLoad < s.capacity - 0.0001) {
      if (key !== issue()) {
        key = issue();
        g.simulate(0.38, '');
        if (key !== issue()) continue;
        route.push(key);
      }
      g.simulate(0.15, key);
    }
    assert.ok(
      s.truckLoad >= s.capacity - 0.0001,
      JSON.stringify([s.base.id, s.pilot, s.pattern, route, s.spill, s.truckLoad]),
    );
    assert.equal(s.spill, 0);
    assert.ok(!s.done);
    assert.ok(Object.keys(d.learned).length >= 3);
    assert.ok(route.includes(actionKey(d, 'bucket', 1)));
    // Verify handle learning is local to one function and hesitating
    // restores even a mastered callout. Force experience only in this
    // isolated readout check, after the entire physical load above.
    d.learned.boom = 3;
    d.learned.stick = 0;
    d.idle = 0;
    d.mistake = 0;
    assert.ok(remind(s, 'boom') < 0.8);
    assert.equal(remind(s, 'stick'), 1);
    g.simulate(4.04, '');
    assert.equal(remind(s, 'boom'), 1);
    d.idle = 0;
    d.mistake = 1;
    assert.equal(remind(s, 'boom'), 1);
    console.log(s.pilot, s.pattern, route.join(' '), 'actual truck', s.truckLoad.toFixed(3));
  }
for (const pilot of ['pro', 'junior'])
  for (const rain of [true, false]) {
    const g = simulation(),
      s = g.load(free, { seed: 63, pilot, rain });
    g.start();
    for (const side of [1, -1]) {
      g.simulate(0.49, 'Shift+' + actionKey(s.drive, 'swing', side));
      const guess = releasePoint(s);
      g.simulate(1.9, '');
      assert.ok(distance(s.tip, guess) < 0.09);
    }
    const initial = JSON.stringify(s.hint);
    for (const o of s.objs) {
      o.x -= 2.12;
      o.d += 1.3;
    }
    coach(s, 1);
    assert.equal(JSON.stringify(s.hint), initial, 'Hidden coordinates leaked into helper');
  }
