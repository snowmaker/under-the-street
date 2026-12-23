// A splash belongs to a moving tooth crossing real water. The wake must
// outlive a hard stop and remain in sync at different display frequencies.
import assert from 'node:assert/strict';
import { simulation, BR, PX, SURF, DT, CS, GX, R0 } from '../src/simulation.js';
import { track } from './track.mjs';
import { waterLine, floodSurface } from '../src/floodwater.js';
import { splash } from '../src/debris.js';

let ticks = 0,
  entries = 0,
  lifts = 0,
  drops = 0,
  skim = 0,
  clean = 0,
  submerged = 0,
  pump = 0,
  deep = 0;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' and ' + b + ' disagree');
const trials = [
  [0, 142, true, ''],
  [1, 142, true, ''],
  [2, 79, true, 'mixed'],
  [2, 79, true, 'spaced'],
  [2, 79, false, 'mixed'],
  [3, 784, true, ''],
  [4, 97, true, ''],
];
for (const [id, seed, rain, mode] of trials) {
  const opts = { seed, rain, shift: 5 };
  const replay = track(id, seed, opts, 1, mode);
  const g = simulation(),
    s = g.load(id, opts);
  const pool = floodSurface(g, null, {}),
    u = pool.material.uniforms;
  g.start();
  let prev = s.wakes[0],
    x = s.B.x,
    y = s.B.y + BR;
  const samples = [];
  function sample() {
    pool.update();
    const level = (SURF - waterLine(g)) / PX;
    const w = u.uWake.value;
    const airborne = [];
    splash(s, level, (...p) => {
      assert.ok(p.every(Number.isFinite));
      assert.ok(p[3] > 0 && p[1] > level);
      assert.ok(p[2] >= -2.2 && p[2] <= 5.93);
      airborne.push(p);
    });
    if (!Number.isFinite(level)) {
      assert.equal(airborne.length, 0);
      assert.ok(w.every((v) => v.z === 0));
    }
    return [w.flatMap((v) => v.toArray()), airborne];
  }
  g.simulate(replay.duration, replay.commands, (state, sec, i) => {
    ticks++;
    assert.ok(s.wakes.length <= 2);
    const h = s.wakes[0];
    if (h && prev !== h) {
      assert.equal(g.tool, 1);
      assert.ok(h.time <= s.t && h.time >= s.t - DT - 1e-7);
      assert.ok(h.strength > 0 && h.strength <= 1 && h.depth > 0);
      const f = 1 - (s.t - h.time) / DT,
        line = SURF - h.height * PX;
      close(x + (s.B.x - x) * f, h.x * PX);
      close(y + (s.B.y + BR - y) * f, line);
      close(h.down, (s.B.y + BR - y) / (PX * DT));
      if (prev) assert.ok(h.time - prev.time >= 0.094 - 1e-7);
      if (h.down > 0) entries++;
      else lifts++;
      if (h.depth < 0.35) {
        assert.ok(h.strength <= 0.41);
        skim++;
      }
      if (h.depth > 1 && Math.abs(h.down) > 7) deep++;
      const row = Math.max(R0, Math.floor((line + 1e-6) / CS)),
        col = Math.floor((h.x * PX) / CS);
      assert.ok(s.dug[row * GX + col]);
      prev = h;
    }
    const a = sample();
    drops += a[1].length;
    if (i % 5 === 0) samples.push(a);
    if (g.tool !== 2) assert.equal(u.uWork.value.z, 0);
    if (u.uWork.value.z) pump++;
    if (mode === 'mixed' && rain && s.impact && s.t - s.hitTime < 0.13) {
      assert.ok(h.down > 0 && u.uWake.value[0].z > 0.65);
      assert.ok(u.uWake.value[0].y > 0.24);
      submerged++;
    }
    if (!rain) assert.equal(s.wakes.length, 0);
    x = s.B.x;
    y = s.B.y + BR;
  });
  assert.ok(s.done?.ok);
  const expected = s.wakes.slice();
  g.load(id, opts);
  const again = g.state;
  assert.equal(again.wakes.length, 0);
  g.start();
  g.simulate(replay.duration, replay.commands, (state, sec, i) => {
    if (i % 5 === 0) {
      pool.update();
      const airborne = [],
        level = (SURF - waterLine(g)) / PX;
      splash(state, level, (...p) => airborne.push(p));
      assert.deepEqual([u.uWake.value.flatMap((v) => v.toArray()), airborne], samples[i / 5]);
      clean++;
    }
  });
  assert.deepEqual(again.wakes, expected);
  g.simulate(3);
  pool.update();
  assert.ok(u.uWake.value.every((v) => v.z === 0));
  splash(again, (SURF - waterLine(g)) / PX, () => assert.fail('drops still up three seconds after the job'));
  pool.material.dispose();
}
console.log({ ticks, entries, lifts, skim, deep, drops, submerged, pump, matchedAt12Hz: clean });
assert.ok(skim && deep && entries && lifts && drops && submerged && pump);
