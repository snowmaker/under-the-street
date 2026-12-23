import * as T from 'three';
import assert from 'node:assert/strict';
import { wiper, angle, PARK, PERIOD, DURATION, START } from '../src/wiper.js';
import { downpour } from '../src/downpour.js';
import { simulation } from '../src/simulation.js';
import { gradeTape } from './twin-tape.mjs';
import { twinSticks } from '../src/twin.js';

const pane = new T.Group(),
  draw = wiper(pane),
  pivot = pane.children[0];
const g = simulation(),
  s = g.load(0, { seed: 142, rain: true });
g.start();
const rain = downpour(pane, { dark: true }, (z) => 0);
let spread = 0;
for (const rate of [30, 60, 144]) {
  const set = new Set();
  let prev = angle(0);
  for (let j = 0; j < rate * PERIOD * 3; j++) {
    const t = j / rate;
    const sample = { scene: s.scene, t };
    draw(sample, false);
    rain.update(t, false, 'cab');
    assert.equal(pivot.rotation.z, angle(t));
    const a = pivot.rotation.z;
    assert.ok(Math.abs(a) <= PARK && Math.abs(a - prev) < 6.31 / rate);
    const phase = rain.film.material.uniforms.cycle.value;
    if (phase < DURATION) {
      const alpha = (Math.acos(a / PARK) * DURATION) / (2 * Math.PI);
      const when = phase >= DURATION * 0.5 ? DURATION - alpha : alpha;
      assert.ok(Math.abs(when - phase) < 0.0001);
      if (Math.abs(a) < 0.47) assert.ok(pivot.children[0].material.opacity < 0.56);
      set.add(Math.round(a * 10));
    }
    draw(sample, true);
    assert.equal(pivot.rotation.z, PARK);
    prev = a;
    spread++;
  }
  assert.ok(set.size > 22);
}
draw({ scene: { rain: false }, t: START + 0.595 });
assert.equal(pivot.visible, false);
const keys = twinSticks(g);
keys.enable();
let held = new Set(),
  n = 0;
for (const e of gradeTape(142, true).events) {
  const want = new Set(e.keys);
  for (const k of held) if (!want.has(k)) keys.key(k, false);
  for (const k of want) if (!held.has(k)) keys.key(k, true);
  held = want;
  for (let i = 0; i < e.frames; i++) {
    keys.step();
    g.tick();
    assert.ok(!/hydrovac|pump/i.test(s.msg));
    if ((s.caves || 0) !== n) {
      const c = s.slump;
      n++;
      assert.ok(c.left < c.x && c.right > c.x && c.right - c.left <= 1.75);
      assert.ok(c.x > s.box.x1 - 1 && c.x < s.box.x2 + 1);
      assert.ok(c.count > 0 && c.depth >= 2 && c.time === s.t);
      assert.ok(c.surface <= 0 && c.surface >= -3.5);
    }
  }
}
assert.equal(n, 4);
console.log(
  spread,
  'wiper poses match the raindrops, including reduced motion.',
  n,
  'real collapses with depth, surface and appropriate instructions.',
);
