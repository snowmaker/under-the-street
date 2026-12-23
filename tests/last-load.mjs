import assert from 'node:assert/strict';
import { atKeys, ticket, follow } from './work-player.mjs';
import { gradingPass, truckCycle, steer } from './keyboard-player.mjs';
import { BUCKET, height, setHeight, SLUMP, WAND } from '../src/field.js';

// Dig an actual inlet, including the previous truck trips. Check each
// simulation tick so a result between emptying and landing cannot pass.
for (const pilot of ['pro', 'junior']) {
  for (const manual of [false, true]) {
    let results = 0,
      falling = false;
    const { g, s } = ticket('grade', { seed: 142, pilot }, { onEnd: () => results++ });
    const { p } = atKeys(g, () => {
      if (s.B.load > 0 || s.flight > 1e-9) assert.ok(!s.done && !results);
      if (s.finalLoad && !s.B.load && s.flight > 0.01) falling = true;
    });
    const center = (s.box.x1 + s.box.x2) / 2;
    for (let i = 0; i < 9 && !(manual ? s.ready : s.finalLoad); i++) {
      if (s.B.load > 0.0001) truckCycle(s, p);
      gradingPass(s, p, center, manual ? { altitude: -s.box.grade - 0.61 } : {});
    }
    assert.ok(s.ready && s.B.load > 0 && !s.done && s.truckLoad > s.capacity);
    assert.equal(s.acc >= 0.95, !manual);
    assert.equal(s.finalLoad, !manual);
    const before = s.truckLoad,
      carried = s.B.load;
    for (let i = 0; i < 2; i++) {
      p.press('Enter', 3);
      p.press('', 42);
      assert.ok(s.finalLoad && !s.done && !results, 'Enter cannot bypass delivery');
      assert.equal(g.xray(), false);
    }
    truckCycle(s, p);
    assert.ok(falling && s.done?.ok && !s.finalLoad);
    assert.ok(s.truckLoad >= before + carried - 1e-5 && s.spill === 0);
    assert.equal(s.finishedAt, s.lastDump);
    assert.equal(s.stars, manual ? 2 : 3);
    assert.equal(g.xray(), true);
    g.simulate(1, { submit: true });
    assert.equal(results, 1);
  }
}

// Isolate the last tick on the wider jobs. Prepare a level floor with the
// same cell writer as the wand, with and without a load left in the cab.
for (const job of ['pothole', 'trust', 'night']) {
  for (const loaded of [true, false]) {
    const { g, s, p } = ticket(job, { seed: 4, pilot: 'pro', rain: true });
    if (loaded) {
      p.press('K', 100);
      p.press('', 45);
      assert.ok(s.B.load > 0);
    }
    p.press('2', 3);
    for (const i of s.field.targets) setHeight(s.field, i, -s.box.grade, WAND);
    p.press('', 1);
    assert.equal(g.tool, 2);
    assert.equal(s.finalLoad, loaded);
    assert.equal(!!s.done, !loaded);
    if (loaded) {
      p.press('1', 2);
      truckCycle(s, p);
      assert.ok(s.done?.ok && s.truckLoad > 0 && !s.B.load);
    }
  }
}

// Even a last shaving below the gauge's rounding precision counts. A
// refilled trench must be cleared again before the order is accepted.
{
  const { s, p } = ticket('pothole', { seed: 4, pilot: 'pro' });
  p.press('2', 2);
  const f = s.field;
  const shaving = setHeight(f, f.targets[0], -0.01, BUCKET);
  s.B.load = shaving;
  const clear = () => {
    for (const i of f.targets) setHeight(f, i, -s.box.grade, WAND);
    p.press('', 1);
    assert.ok(s.finalLoad && !s.done && s.B.load === shaving);
  };
  clear();
  for (const i of f.targets.slice(0, Math.ceil(f.targets.length / 4))) setHeight(f, i, 0, SLUMP);
  p.press('Enter', 2);
  assert.ok(!s.finalLoad && !s.ready && !s.done);
  clear();
  p.press('1', 2);
  truckCycle(s, p);
  assert.ok(s.done?.ok && Math.abs(s.truckLoad - shaving) < 1e-9);
}

// On a short inlet the heel can dig into the floor during curl.
// The last partial scoop needs a slight lift, even with SAE keys.
{
  const { s, p } = ticket('grade', { seed: 7, pilot: 'pro', pattern: 'SAE' });
  while (!s.finalLoad && !s.done && s.t < 140) {
    if (s.B.load > 0.0001) truckCycle(s, p);
    gradingPass(s, p, (s.box.x1 + s.box.x2) / 2);
  }
  assert.ok(s.finalLoad && s.B.load < s.capacity * 0.96 && !s.overdig);
  assert.equal(s.hint.code, 'KeyW');
  // Let the previous stroke coast to rest while the player reads.
  p.press('', 22);
  assert.ok(s.hint.fine && s.hint.code === 'KeyW');
  p.press('Shift+W', 9);
  const cut = s.overdig;
  follow({ s, p }, { max: s.t + 45, read: 22 });
  assert.ok(s.done?.ok && s.acc >= 0.95 && s.stars === 3 && !s.spill);
  assert.equal(s.overdig, cut, 'Lifting and securing the load must not deepen the gouge');
}

// Earlier deliveries, a complete miss and just clipping the truck
// with the outside teeth must all leave a playable final delivery.
for (const pilot of ['pro', 'junior'])
  for (const swing of [-0.79, 0.7, 0.82]) {
    const { s, p } = ticket('grade', { seed: 142, pilot });
    while (!s.finalLoad && !s.done && s.t < 140) {
      if (s.B.load > 0.0001) truckCycle(s, p);
      gradingPass(s, p, (s.box.x1 + s.box.x2) / 2);
    }
    assert.ok(s.finalLoad && s.truckLoad > 0);
    const before = s.truckLoad;
    if (pilot === 'pro') {
      p.go({ bucket: -1.98 }, { tol: 0.024 });
      p.go({ boom: 1.042, stick: -1.385 });
      p.go({ swing });
      p.go({ bucket: 0.13 }, { until: (state) => !state.B.load, rest: 90 });
    } else {
      if (s.tip.y < 0.35) steer(s, p, { y: 0.5 });
      p.press('Space', 64);
      p.press('', 17);
      steer(s, p, { y: 2.3 });
      steer(s, p, { fore: 11.89, y: 9.12 });
      steer(s, p, { yaw: swing });
      p.press('E', 153);
      p.press('', 90);
    }
    p.press('Enter', 2);
    assert.ok(s.finalLoad && !s.done && !s.B.load && s.spill > 0);
    assert.ok(height(s.field, s.finalSpill.x, s.finalSpill.z) > 0);
    if (swing === 0.82) assert.ok(s.truckLoad > before, 'A few clods should have hit the bed');
    else assert.equal(s.truckLoad, before);
    const afterMiss = s.truckLoad;
    assert.notEqual(s.hint.code, 'Enter', 'A spill must have an actionable recovery');
    follow({ s, p }, { max: s.t + 65, read: 22 });
    assert.ok(s.done?.ok && s.truckLoad > afterMiss && !s.finalSpill, [pilot, swing, s.hint?.text].join(' '));
    assert.equal(s.finishedAt, s.lastDump);
  }
console.log('Last loads reached the bed in both seats, including Enter, wet jobs and six recovered spills.');
