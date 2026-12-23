import assert from 'node:assert/strict';
import { simulation, PX, SURF, BR, CAP, V_SCRAPE, V_CRACK } from '../src/simulation.js';
import { measured, rate, swingStatus } from '../src/instruments.js';

const g = simulation();
const green = '#76e7a4',
  yellow = '#ffd050',
  red = '#ff7760';
for (const [speed, color] of [
  [0, green],
  [V_SCRAPE, green],
  [V_SCRAPE + 0.01, yellow],
  [V_CRACK, yellow],
  [V_CRACK + 0.01, red],
]) {
  assert.equal(rate(speed), color);
}
let dumped = 0,
  fast = 0,
  samples = 0;
for (const rain of [false, true]) {
  for (const seed of [19, 193, 644, 997]) {
    const s = g.load(0, { seed, rain });
    g.start();
    assert.equal(swingStatus(s), '');
    const x = s.box.x1 + 0.5;
    g.simulate(2.97, [
      { at: 0, ft: x, depth: -1.1 },
      { at: 1.2, ft: x, depth: 2.29, down: true },
      { at: 1.8, ft: x + 5.4, depth: 2.29 },
    ]);
    assert(s.B.load >= CAP, [seed, rain, s.B.load]);
    assert.equal(swingStatus(s), '');
    const seen = new Set();
    g.input({ ft: 5.76, depth: -3.69, down: false });
    for (let i = 0; i < 135; i++) {
      g.tick();
      samples++;
      const r = swingStatus(s);
      seen.add(r);
      if (s.B.x < 330 && s.B.y < SURF - BR && s.lastSpeed > V_CRACK) {
        fast++;
        assert.ok(r);
      }
      if (s.lastDump === s.t && s.B.load) {
        dumped++;
        assert.equal(r, 'Dumping');
      }
      if (s.B.y + BR >= SURF) assert.equal(r, '');
      assert.equal(measured(s), s.lastSpeed);
    }
    for (const k of ['Carrying spoil', 'Dumping', 'Bucket empty']) assert(seen.has(k));
    assert(s.truckLoad >= CAP);
    assert.equal(s.B.load, 0);
    // A fast return from the truck and a direct dive into the open cut.
    g.simulate(1.5, { ft: x, depth: -3.2, down: false });
    let warned = 0;
    g.input({ ft: x, depth: 3, down: true });
    for (let i = 0; i < 24; i++) {
      g.tick();
      const r = swingStatus(s),
        gap = SURF - BR - s.B.y;
      if (gap < 0.55 * PX || gap - Math.max(0, s.B.vy) * 0.26 < 0.25 * PX) assert.equal(r, '');
      if (gap > 0 && s.lastSpeed > V_CRACK && !r) warned++;
    }
    assert(warned > 3, 'Need time for a warning before the road');
  }
}
let hits = 0;
for (const rain of [false, true])
  for (const [speed, band, expected] of [
    [1.5, green, 'touch'],
    [4, yellow, 'scrape'],
    [13, red, 'crack'],
  ]) {
    const s = g.load(1, { seed: 142, rain });
    g.start();
    const ft = s.target.x;
    g.simulate(1.55, { ft, depth: -1.2, down: false });
    g.simulate(
      6,
      (t) => ({ ft, depth: Math.min(6, speed * t - 1.2), down: true }),
      () => !s.impact,
    );
    assert.equal(s.impact.type, expected);
    assert.equal(rate(measured(s)), band);
    assert.equal(swingStatus(s), '');
    hits++;
    for (const lag of [0.02, 2, 35]) {
      const result = {
        ...s,
        done: { ok: true },
        lastSpeed: 13,
        t: s.hitTime + 60,
        finishedAt: s.hitTime + lag,
      };
      assert.equal(measured(result), lag < 0.68 ? s.impact.speed : 13);
    }
    // Even with the spring stopped, the peak must remain visible.
    const stopped = {
      ...s,
      done: null,
      finishedAt: null,
      B: { ...s.B, y: SURF - 85 },
      lastSpeed: 211,
      t: s.hitTime + 0.679,
    };
    assert.equal(measured(stopped), s.impact.speed);
    assert.equal(swingStatus(stopped), '');
    stopped.t += 0.002;
    assert.equal(measured(stopped), 211);
    assert(swingStatus(stopped));
  }
assert(fast > 160 && dumped > 125);
console.log(
  'Readouts on 8 full lifts, wet/dry. Samples',
  samples,
  'fast over truck lane',
  fast,
  'discharging',
  dumped,
  'held impacts',
  hits,
);
