import assert from 'node:assert/strict';
import { simulation, PX, SURF, TANK } from '../src/simulation.js';

function trench(seed, opts) {
  const g = simulation(),
    s = g.load(2, { seed, ...opts });
  g.start();
  const ft = s.box.x1 + 0.67;
  g.simulate(1.4, { ft, depth: -2 });
  g.simulate(1.4, { depth: 2.72, down: true });
  const load = s.B.load;
  assert.ok(load > 40);
  assert.ok(Math.abs(load / s.revision - (opts.rain ? 1.4 : 1)) < 1e-4);
  g.simulate(1.15, { depth: -2, down: false });
  g.simulate(1.6, { ft: 5, depth: -3.67 });
  const opened = s.progress;
  assert.ok(Math.abs(s.truckLoad - load) < 1e-6);
  const times = [];
  let cave = 0;
  g.simulate(23, null, (S) => {
    if ((S.caves || 0) > cave) {
      cave++;
      times.push(+S.t.toFixed(2));
    }
  });
  return { g, s, ft, opened, times };
}
for (const seed of [1, 4, 10, 17, 72]) {
  const rain = trench(seed, { rain: true });
  const dry = trench(seed, { rain: false });
  const fog = trench(seed, { fog: true });
  assert.deepEqual(fog.s.dug, dry.s.dug);
  for (const k of ['fines', 'clock', 'progress', 'water', 'caves', 'truckLoad', 'revision', 'acc']) {
    assert.equal(fog.s[k], dry.s[k], 'fog changed ' + k);
  }
  assert.equal(dry.s.water, 0);
  assert.equal(dry.opened, dry.s.progress);
  const { g, s, ft, times } = rain;
  assert.ok(s.caves >= 3);
  assert.ok(times[2] - times[1] < times[1] - times[0], 'flood should accelerate slumps');
  assert.ok(s.progress < rain.opened);
  assert.equal(g.waterY(), SURF);
  assert.ok(s.water > PX * 2);
  const before = s.water;
  g.simulate(0.75, { ft, depth: 2, tool: 2, down: true });
  assert.ok(s.water < before - 22 && s.tank >= 9, 'pump did not lower water');
  g.simulate(17, { ft, depth: 3.45, tool: 2, down: true });
  assert.equal(s.tank, TANK);
  assert.equal(s.cracks + s.scrapes + s.fines, 0);
  g.simulate(3, { down: false });
  const d = s.water;
  g.simulate(2, { down: true });
  assert.ok(s.water > d, 'full tank kept pumping');
  const now = s.clock;
  g.dumpTank();
  assert.equal(s.clock, now + 15);
  assert.equal(s.tank, 0);
  g.simulate(0.2, { down: true });
  assert.ok(s.tank > 1);
}
const g = simulation();
for (let i = 0; i <= 4; i++) {
  assert.equal(g.load(i, { seed: 122, rain: true }).scene.hard, 'rain');
  assert.ok(!g.load(i, { seed: 122, rain: false }).scene.rain);
}
assert.equal(g.load(3, { seed: 122 }).scene.hard, 'rain');
console.log(
  'Rain on/off in every level, wet loads, faster cave-ins, changing coverage, pumping, tank stop, discharge and fog parity passed.',
);
