import assert from 'node:assert/strict';
import { simulation, PX, DT, SURF, V_SCRAPE } from '../src/simulation.js';
import { twinSticks, stroke } from '../src/twin.js';
import { gradeTape } from './twin-tape.mjs';

const samples = process.argv.includes('--stress') ? 96 : 12;
for (const rain of [false, true]) {
  let best = Infinity,
    worst = 0,
    perfect = 0,
    minGrade = 1;
  for (let i = 0; i < samples; i++) {
    const seed = i === 0 ? 142 : 884 + 73 * i;
    const { S } = gradeTape(seed, rain);
    assert.ok(S.done && S.progress >= 0.85, 'unfinished keyboard route ' + seed + ' ' + S.progress);
    assert.ok(!S.cracks && S.truckLoad > 200);
    best = Math.min(best, S.clock);
    worst = Math.max(worst, S.clock);
    if (S.stars === 3) perfect++;
    minGrade = Math.min(minGrade, S.acc);
  }
  console.log(
    'Twin-stick',
    rain ? 'rain' : 'dry',
    samples,
    'jobs,',
    perfect,
    'three-star shifts. Minimum accuracy',
    minGrade,
    'Minutes',
    best.toFixed(1),
    'to',
    worst.toFixed(1),
  );
}
for (const fine of [false, true]) {
  const g = simulation(),
    S = g.load(1, { seed: 142 });
  g.start();
  const valves = twinSticks(g);
  valves.enable();
  for (const k of ['s', ' ', ...(fine ? ['shift'] : [])]) valves.key(k, true);
  for (let i = 0; i < 400 && !S.done; i++) {
    valves.step();
    g.tick();
  }
  assert.equal(S.impact.type, fine ? 'touch' : 'crack');
  console.log('Gas', S.impact.type, (S.impact.speed / PX).toFixed(3), 'ft/s');
}
const g = simulation(),
  S = g.load(0, { seed: 142 });
g.start();
const t = twinSticks(g);
t.enable();
t.key('j', true);
for (let i = 0; i < 80; i++) {
  t.step();
  g.tick();
}
assert.ok(S.B.pitch < -1 && S.B.load === 0);
t.clear();
t.key('l', true);
for (let i = 0; i < 110; i++) {
  t.step();
  g.tick();
}
assert.ok(S.B.pitch > 0.5 && S.B.load === 0);
t.clear();
t.enable(false);
assert.equal(S.B.pitch, undefined);
assert.equal(g.mouse.down, false);
let count = 0;
for (let x = 17; x <= 44; x++)
  for (let y = -4; y <= 7; y++)
    for (let a of [-1.132, -0.13, 0.669]) {
      for (let stick of [-1, 0, 1])
        for (let boom of [-1, 0, 1])
          for (let curl of [-1, 0, 1]) {
            let b = stroke(PX * x, SURF + y * PX, a, { stick, boom, curl, fine: true });
            const speed = Math.hypot(b.x - PX * x, b.y - SURF - y * PX) / DT;
            assert.ok(Number.isFinite(b.a) && speed < V_SCRAPE);
            count++;
          }
    }
console.log('Bounded feather targets', count);
