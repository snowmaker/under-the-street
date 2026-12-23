// Exercise a real rainy cut without touching the arm or terrain arrays.
// Assert the pressure progression and the volume moved by the slide.
import assert from 'node:assert/strict';
import { ticket, summary } from './work-player.mjs';
import { gradingPass, truckCycle } from './keyboard-player.mjs';
import { moveTool, draw } from './crew-player.mjs';
import { soilVolume, cellX, cellZ, AREA, SLUMP, height } from '../src/field.js';
import { bankSplash } from '../src/debris.js';
import { TANK } from '../src/ground-tools.js';
const { abs, min, max } = Math;
const near = (a, b, e = 0.0001) => assert.ok(abs(a - b) < e, 'Wanted ' + b + ', got ' + a);
const charge = (s) =>
  s.field.changed.reduce((v, i) => v + AREA * max(0, (150 - s.maxDugY + s.water) / 20 - s.field.h[i]), 0);
for (const pilot of ['pro', 'junior']) {
  const sounds = [];
  const wet = ticket('pothole', { pilot, seed: 7, rain: true }, { onEffect: (name) => sounds.push(name) });
  const { s, p } = wet;
  p.press('', 180);
  assert.equal(s.water, 0);
  const spot = s.objs.find((o) => o.mark && o.id === 'water').mark.x;
  gradingPass(s, p, spot, { altitude: -0.655 });
  truckCycle(s, p);
  p.press('2', 4);
  moveTool(s, p, spot, (s.box.z1 + s.box.z2) * 0.5);
  draw(s, p, 13);
  assert.ok(s.field.deepest < -1);
  p.press('', 60 * 6);
  assert.ok(s.water > 0);
  const start = s.t,
    vol = soilVolume(s.field);
  const before = Float32Array.from(s.field.h);
  while (!s.caves && s.t < start + 290) p.press('', 15);
  assert.equal(s.caves, 1, 'A flooded, unattended slot caves in');
  assert.ok(s.slump && s.slump.count > 0 && sounds.includes('slump'));
  assert.ok(
    s.field.changed.some((i) => s.field.by[i] === SLUMP && s.field.h[i] > before[i] + 0.117),
    'Wall material reaches the floor',
  );
  assert.ok(
    s.field.changed.some((i) => s.field.by[i] === SLUMP && s.field.h[i] < before[i] - 0.117),
    'A real part of the shoulder is gone',
  );
  near(soilVolume(s.field), vol, 0.0001);
  assert.ok(s.water > 1 && s.watermarks.some((n) => n));
  near(charge(s), s.pool.volume, 0.003);
  const spray = (after, level = s.pool.level) => {
    const drops = [];
    bankSplash({ ...s, t: s.slump.time + after }, level, (x, y, z) => {
      assert.ok(y >= level && y >= height(s.field, x, z));
      drops.push([x, y, z]);
    });
    return drops;
  };
  const at = s.slump.delay + 0.21;
  assert.deepEqual(spray(s.slump.delay - 0.01), []);
  assert.ok(spray(at).length >= 8);
  assert.deepEqual(spray(at), spray(at), 'Replay the same droplets even after a missed frame');
  assert.deepEqual(spray(at, s.slump.surface - 0.63), [], 'No splash into a drained trench');
  assert.deepEqual(spray(1.9), [], 'No hovering droplets');
  const amount = s.pool.volume;
  p.press('F', 3);
  const deep = s.field.changed.reduce((a, i) => (s.field.h[i] < s.field.h[a] ? i : a));
  moveTool(s, p, cellX(deep), cellZ(deep));
  p.press('Space', 60);
  assert.ok(s.wand.water > 0 && s.tank > 0 && s.pool.volume < amount);
  near(charge(s), s.pool.volume, 0.003);
  assert.ok(!s.cracks && !s.scrapes);
  console.log(
    pilot,
    'first slide after',
    (s.slump.time - start).toFixed(2),
    's. Moved',
    s.slump.count,
    'cells. Removed',
    s.wand.water.toFixed(2),
    'ft³ water',
  );
}
// Score two versions of one ticket, identical key route apart from the
// wait after the first stroke. Accuracy and time must still earn 3 stars.
for (const wait of [false, true]) {
  const r = ticket('grade', { rain: true, seed: 142 });
  const { s, p } = r;
  gradingPass(s, p, (s.box.x1 + s.box.x2) * 0.5);
  truckCycle(s, p);
  gradingPass(s, p, (s.box.x1 + s.box.x2) * 0.5);
  if (wait) {
    const start = s.t;
    while (!s.caves && s.t < start + 195) p.press('', 60);
    assert.ok(s.caves);
  }
  const { gradeBox } = await import('./keyboard-player.mjs');
  gradeBox(s, p, 18);
  assert.ok(s.done && s.acc >= 0.95 && !s.late && !s.cracks, JSON.stringify(summary(r)));
  assert.equal(s.stars, wait ? 2 : 3);
  console.log(wait ? 'late rescue' : 'steady', s.caves, 'cave-ins', s.stars, 'stars', s.t.toFixed(1), 's');
}
