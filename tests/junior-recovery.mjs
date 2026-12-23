import assert from 'node:assert/strict';
import { mount, drive, publishPose, switchDrive } from '../src/pilot.js';
import { inverse, FLAT } from '../src/junior.js';
import { mkrng, DT } from '../src/simulation.js';
import { machine, forward, distance } from '../src/machine.js';
import { keySet } from '../src/controls.js';
const random = mkrng(2025);
const base = { x: 24.2, z: 12.25 };
let states = 0,
  worst = 0,
  dip = 0,
  travel = 0,
  drift = 0,
  raw;
for (let i = 0; i < 270; i++) {
  const fore = 7.32 + random() * 10.61,
    y = -6.07 + random() * 15.49;
  const start = inverse(fore, y, FLAT);
  const S = { B: { load: 0 }, scene: { rain: i % 2 === 0 }, t: 0 };
  mount(S, { pilot: 'junior' });
  S.arm = machine(base, start);
  publishPose(S);
  if (Math.abs(S.tip.fore - fore) + Math.abs(S.tip.y - y) > 0.00001) continue;
  const begin = S.tip;
  const hold = (key, n) => {
    S.drive.keys = keySet(key);
    for (let k = 0; k < n; k++) {
      S.t += DT;
      const prev = S.tip;
      drive(S, DT);
      for (const j of Object.values(S.arm.joints)) {
        assert.ok(j.a >= j.lo - 1e-7 && j.a <= j.hi + 1e-7);
        assert.ok(Math.abs(j.v) <= j.max + 1e-7);
      }
      if (!key) travel = Math.max(travel, distance(prev, S.tip));
    }
    return S.tip;
  };
  const opened = hold('E', 60 + Math.floor(123 * random()));
  const level = hold('', 196);
  const settled = hold('', 24);
  const delta = Math.abs(level.angle - FLAT);
  if (delta > worst) raw = [fore, y, opened.fore, opened.y, level.fore, level.y];
  worst = Math.max(worst, delta);
  drift = Math.max(drift, distance(settled, level));
  dip = Math.max(dip, Math.abs(opened.y - level.y));
  states++;
}
assert.ok(states > 180);
assert.ok(worst < 0.006, 'Unlevel at ' + JSON.stringify(raw));
assert.ok(dip < 0.05, 'No drop as the empty edge levels');
assert.ok(travel < 0.062, 'No jump at the reach limit');
assert.ok(drift < 0.0001, 'Stop moving once level');
console.log(
  states,
  'dump positions. Peak leveling error',
  ((worst * 180) / Math.PI).toFixed(3) + '°',
  'peak height change',
  (dip * 12).toFixed(2),
  'in.',
);

// Stage seven of the lesson, just after a Pro lift ran against the curl
// stop. Reproducing this pose outside the lesson checks that the real
// wrist can pull clear, without the instructor moving it for the player.
let slowest = 0;
for (const rain of [false, true]) {
  for (const keys of ['Shift+S', 'Shift+S+ArrowLeft', 'S', 'S+ArrowRight']) {
    const S = { B: { load: 0 }, scene: { rain }, t: 0 };
    mount(S, { pilot: 'pro', pattern: 'SAE' });
    S.arm = machine(base, { swing: 0.418, boom: 0.747875, stick: -0.573623, bucket: -2.7 });
    S.B.load = S.capacity;
    publishPose(S);
    const start = S.tip;
    switchDrive(S, 'junior');
    S.drive.keys = keySet(keys);
    for (let t = 0; t < 120 && S.tip.fore > 12.42; t++) {
      const prev = S.tip;
      S.t += DT;
      drive(S, DT);
      assert.ok(S.tip.fore <= prev.fore + 1e-6, 'The teeth reversed');
      assert.ok(Math.abs(S.tip.y - start.y) < 0.002, 'Bucket dropped during the pull');
      assert.equal(S.B.load, S.capacity);
      if (S.drive.fine) assert.ok(S.speed <= 1.36);
      for (const j of Object.values(S.arm.joints)) {
        assert.ok(j.a >= j.lo - 1e-7 && j.a <= j.hi + 1e-7 && Math.abs(j.v) <= j.max + 1e-7);
      }
    }
    assert.ok(S.tip.fore <= 12.42, keys + ' failed to clear the truck rail');
    slowest = Math.max(slowest, S.t);
  }
}
console.log('8 loaded pulls from the wrist stop, longest', slowest.toFixed(3), 's. No spills.');
