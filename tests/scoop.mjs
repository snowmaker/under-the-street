import assert from 'node:assert/strict';
import { drive, mount } from '../src/pilot.js';
import { field, soilVolume, CAPACITY } from '../src/field.js';
import { landDrops } from '../src/spoil.js';
import { keySet } from '../src/controls.js';
const dt = 1 / 60;
const check = (v, w) => assert.ok(Math.abs(v - w) < 0.00005, 'expected ' + w + ' but measured ' + v);
function play(pilot) {
  const S = { scene: { rain: 0 }, B: { load: 0 }, t: 0, field: field(), objs: [] };
  mount(S, { pilot });
  const press = (key, sec) => {
    S.drive.keys = keySet(key);
    for (let i = 0; i < Math.round(sec / dt); i++) {
      S.t += dt;
      drive(S, dt);
      landDrops(S, {});
      check(S.B.load + S.flight + S.truckLoad + S.field.net, 0);
      assert.ok(S.B.load >= 0 && S.B.load <= CAPACITY);
    }
    check(soilVolume(S.field), S.field.net);
    return S.tip;
  };
  const sequence = (s) => {
    for (const command of s.split(' ')) {
      const [key, seconds] = command.split('/');
      press(key, +seconds);
    }
  };
  return { S, press, sequence };
}
for (const mode of ['pro', 'junior']) {
  const { S, sequence, press } = play(mode);
  const key = 'K';
  const stop = press(key, 1.87);
  check(S.B.load, CAPACITY);
  check(press(key, 1.58).y, stop.y);
  assert.equal(S.arm.block, 'full');
  if (mode === 'pro') sequence('/.6 J/.9 /.8 I/2 /1 W/1 /.6 A/2.15 /1');
  else sequence('/.6 Space/1.1 /1.5 I/3.21 /.7 A/2.74 /1');
  check(S.B.load, CAPACITY);
  check(S.truckLoad, 0);
  let sawFlight = false;
  for (let i = 0; i < 200; i++) {
    press(mode === 'pro' ? 'L' : 'E', dt);
    if (S.flight > 0 && !S.truckLoad) sawFlight = true;
  }
  press('', 1);
  assert.ok(sawFlight);
  check(S.B.load, 0);
  check(S.spill, 0);
  check(S.truckLoad, CAPACITY);
  assert.equal(S.dumps, 1);
  console.log(
    mode,
    S.truckLoad.toFixed(4),
    'ft³ in truck. Capacity, coasting, lift, swing, falling soil and final load passed.',
  );
}
{
  const { S, sequence } = play('pro');
  sequence('K/1.6 /.8 I/2 /1 W/1 /.6 A/2.15 /1');
  check(S.B.load, 0);
  check(S.truckLoad, 0);
  check(S.spill, CAPACITY);
  assert.ok(S.field.highest > 0.35);
  check(soilVolume(S.field), 0);
  console.log('Uncurled load spilled across the pavement. Net soil balance', S.field.net.toFixed(7));
}
{
  const { S, sequence } = play('pro');
  sequence('I/1.3 A/2.35');
  assert.equal(S.arm.block, 'truck', 'rail must stop a low bucket');
  assert.ok(S.tip.x > 15.1);
}
