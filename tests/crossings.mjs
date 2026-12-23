import assert from 'node:assert/strict';
import { projection } from './cameras.mjs';
import { simulation, TANK } from '../src/simulation.js';
import { surveyFixes } from '../src/grade.js';
import { wandSignal } from '../src/instruments.js';
import { drive } from './pilot.js';
import { potholeThenDig } from './crew.js';
const g = simulation();
let alerts = 0,
  readings = 0;
for (const rain of [false, true]) {
  const S = g.load(2, { seed: 79, rain });
  g.start();
  const ft = S.box.x1 + 1;
  const expect = (duration, cmd, name) => {
    g.simulate(duration, cmd);
    assert.equal(wandSignal(S, g.mouse)[0], name, [ft, S.t, S.wand.flow, S.tank]);
    readings++;
  };
  expect(0.36, { ft, depth: 0.19, down: true, tool: 2 }, 'Asphalt');
  expect(0.39, { depth: 3.6 }, 'Asphalt');
  expect(0.19, { down: false }, 'Ready');
  expect(0.24, { depth: -1, down: true }, 'No soil');
  assert.equal(S.revision, 0);
  assert.equal(S.tank, 0);
  drive(g).breakStreet();
  if (!rain) {
    expect(0.2, { ft, depth: 2.37, down: true, tool: 2 }, 'No soil');
    expect(0.16, { depth: 0.7, down: true }, 'Suction');
    assert(S.tank > 0);
    expect(0.85, { depth: 0.7, down: true }, 'No soil');
    expect(0.22, { depth: 1.2, down: true }, 'Suction');
  } else {
    g.simulate(4.2);
    expect(0.1, { ft, depth: 1.04, down: true, tool: 2 }, 'Pumping');
    expect(16.3, { depth: 3.55, down: true }, 'Tank full');
    assert.equal(S.tank, TANK);
    expect(0.2, { down: false, dump: true }, 'Ready');
  }
}
const lenses = [];
for (const [w, h] of [
  [1280, 720],
  [568, 320],
  [390, 844],
  [844, 390],
  [1920, 1080],
  [976, 550],
  [640, 480],
]) {
  for (const cam of ['operator', 'cab', 'grade']) {
    lenses.push({
      screen: projection(cam, w, h),
      w,
      h,
      cam,
      k: Math.max(0.72, Math.min(1.33, w / 1180, h / 690)),
    });
  }
}
let points = 0,
  dots = 0,
  paired = 0,
  gap = Infinity;
const check = (s, lenses) => {
  for (const { w, h, k, screen, cam } of lenses) {
    const list = surveyFixes(s, screen, k);
    for (const [i, fix] of list.entries()) {
      points++;
      if (!fix.width) dots++;
      assert(fix.x > 0 && fix.x < w && fix.y > 0 && fix.y + 24 * k < h, 'offscreen ' + [cam, w, h, s.seed]);
      for (const p of list.slice(i + 1)) {
        if (fix.side !== p.side) continue;
        const room = Math.abs(p.x - fix.x) - (p.width / 2 || p.radius) - (fix.width / 2 || fix.radius);
        gap = Math.min(gap, room);
        assert.ok(room > 2.89, 'overlap ' + [cam, w, h, s.seed, room]);
        paired++;
      }
    }
  }
};
// Unopened utilities, even right under the bucket, must contribute no
// position and never even have their coordinates read by the tag pass.
const hidden = new Proxy(
  { exposed: false },
  {
    get(obj, key) {
      assert.equal(key, 'exposed');
      return false;
    },
  },
);
const demo = { box: { x1: 18, x2: 36, grade: 4 }, objs: [hidden] };
assert.deepEqual(
  surveyFixes(demo, () => assert.fail(), 1),
  [],
);
for (let seed = 1; seed <= 32; seed++) {
  const s = g.load(2, { seed });
  g.start();
  drive(g).breakStreet();
  assert.deepEqual(surveyFixes(s, lenses[0].screen, 1), []);
  const p = potholeThenDig(g, true);
  const list = surveyFixes(s, lenses[0].screen, 1);
  assert.equal(list.length, p.marks);
  const fixes = s.objs.filter((o) => o.exposed && !o.find && o.x >= s.box.x1 && o.x <= s.box.x2);
  for (const [i, o] of fixes.entries()) {
    const screen = lenses[0].screen;
    const a = screen(o.x, -s.box.grade);
    assert.equal(a.x, list[i].x);
    assert.equal(a.y, list[i].y);
    const dx = o.x - o.mark.x;
    if (Math.abs(dx) * 12 >= 0.5) assert.notEqual(a.x, screen(o.mark.x, -s.box.grade).x);
  }
  check(s, lenses);
  if (s.msg.startsWith('Uncovered:')) {
    const o = fixes.find((o) => s.msg.toLowerCase().includes(o.id));
    if (o) {
      const x = o.x - o.mark.x;
      const n = Math.round(Math.abs(x) * 12);
      assert.ok(s.msg.includes(n ? n + ' in ' + (x < 0 ? 'left' : 'right') : 'Right on the paint'), s.msg);
      alerts++;
    }
  }
  assert.deepEqual(surveyFixes({ ...s, done: true }, lenses[0].screen, 1), []);
}
// Display-only synthetic worst case, with every crossing already located.
for (let seed = 1; seed <= 192; seed++) {
  const s = g.load(4, { seed, shift: 12 });
  check({ ...s, objs: s.objs.map((o) => ({ ...o, exposed: true })) }, lenses);
}
assert.ok(alerts > 15);
console.log({ readings, alerts, points, paired, dots, tightest: gap.toFixed(2) });
