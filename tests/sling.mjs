import { ticket, follow } from './work-player.mjs';
import { actionKey } from '../src/controls.js';
import { TIRE } from '../src/rodeo.js';
import assert from 'node:assert/strict';

// Drive the load into the upright without raising the boom. A side impact
// cannot thread the tire or teleport it up to the cap.
for (const pilot of ['pro', 'junior']) {
  for (const rescue of [true, false]) {
    const run = ticket('tires', { seed: 91, pilot });
    const { s, p } = run;
    const { goalpost, tires } = s.rodeo;
    const tire = tires[0];
    p.press(actionKey(s.drive, 'bucket', -1), 45);
    p.press('', 45);
    assert.ok(s.rodeo.held);
    let minDist = 100,
      step = 0;
    for (let i = 0; i < 155; i++) {
      const y = tire.y;
      p.press(i < 54 ? 'A' : '', 1);
      const d = Math.hypot(goalpost.x - tire.x, goalpost.z - tire.z);
      step = Math.max(step, Math.abs(tire.y - y));
      minDist = Math.min(minDist, d);
      assert.ok(step < 0.32, 'Tire changed height by ' + step + ' feet in one frame');
      assert.ok(!tire.threaded);
    }
    assert.ok(
      Math.abs(minDist - TIRE.post - TIRE.outer) < 0.005,
      'Contact with side of post, got ' + minDist,
    );
    assert.ok(tire.y + TIRE.thickness / 2 < goalpost.y);
    assert.equal(s.rodeo.score, 0);
    if (rescue) {
      follow(run, { max: 80 });
      assert.ok(s.done?.ok, JSON.stringify(s.hint));
      assert.equal(s.rodeo.misses, 0);
    } else {
      // Back the steel off the post just far enough to open the hooks.
      p.press('D', 10);
      p.press('', 36);
      p.press(actionKey(s.drive, 'bucket', 1), 78);
      p.press('', 75);
      assert.equal(s.rodeo.misses, 1);
      assert.equal(s.rodeo.score, 0);
    }
    console.log(
      pilot,
      rescue ? 'lift over cap' : 'low release',
      'min clearance',
      (minDist - TIRE.post - TIRE.outer).toFixed(3),
      'max Δy',
      step.toFixed(3),
    );
  }
}
