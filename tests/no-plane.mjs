// A picture of an extruded trench could still come from a single plane.
// Exercise the physical tool and inspect the job's own surface. Two cuts
// at the same X must affect different, nonoverlapping rows of street Z.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { ticket, atKeys } from './work-player.mjs';
import { NX, NZ, CELL, BUCKET, cellX, cellZ, AREA } from '../src/field.js';
import { RIG } from '../src/machine.js';

export function requireField(s) {
  assert.ok(!('dug' in s), 'Legacy X/Y excavation buffer appeared');
  const f = s.field;
  assert.ok(CELL * 30.48 <= 10 && NX > 100 && NZ > 100);
  assert.ok(
    f?.h instanceof Float32Array && f.h.length === NX * NZ && f.rows.length === NZ,
    'Missing X/Z heightfield',
  );
}
const moves = [
  ['near', 'S', 28],
  ['far', 'W', 60],
  ['left', 'A', 28],
  ['right', 'D', 45],
];
const row = (i) => Math.floor(i / NX);
const col = (i) => i % NX;
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const extent = (ids, key) => [Math.min(...ids.map(key)), Math.max(...ids.map(key))];
function shape(ids) {
  assert.ok(ids.length > 20 && ids.length < 170, 'Single bucket should affect a bounded patch');
  const xs = extent(ids, col),
    zs = extent(ids, row);
  assert.ok(xs[1] - xs[0] >= 4 && zs[1] - zs[0] >= 4, 'Dig footprint collapsed to a line');
  return { x: mean(ids.map(cellX)), z: mean(ids.map(cellZ)), xs, zs, ids };
}
function compare({ near, far, left, right }) {
  assert.deepEqual(near.xs, far.xs, 'Reach strokes should hold the same X columns');
  assert.ok(near.zs[0] > far.zs[1] + 3, 'Reach has collapsed onto a fixed digging plane');
  assert.ok(near.z - far.z > 4.9 && Math.abs(near.x - far.x) < CELL, 'Missing independent Z cuts');
  assert.ok(left.xs[1] < right.xs[0] && right.x - left.x > 4, 'Swing must move the physical footprint');
  assert.equal(near.ids.filter((i) => far.ids.includes(i)).length, 0);
}
function stroke(pilot, key, frames) {
  const { g, s } = ticket('grade', { pilot, seed: 142 });
  requireField(s);
  const f = s.field;
  let revision = 0,
    volume = 0,
    writes = 0;
  const tracked = atKeys(g, (s) => {
    requireField(s);
    const { tip } = s;
    if (f.revision !== revision) {
      for (const i of f.changed) {
        if (f.stamp[i] <= revision) continue;
        const x = cellX(i) - tip.x,
          z = cellZ(i) - tip.z;
        const lateral = x * Math.cos(tip.yaw) - z * Math.sin(tip.yaw);
        const along = -x * Math.sin(tip.yaw) - z * Math.cos(tip.yaw);
        assert.ok(
          Math.abs(lateral) <= RIG.half + 1e-5 && Math.abs(along) < 3.25,
          'Cut outside rotating bucket',
        );
        assert.ok(Math.abs(f.rake[i] - lateral) < 1e-5, 'Tool and cell coordinates disagree');
        assert.equal(f.by[i], BUCKET);
        assert.ok(f.rows[row(i)] >= f.stamp[i]);
        writes++;
      }
      assert.ok(writes === f.revision, 'Surface revision outside the tracked footprint');
      volume = -f.changed.reduce((v, i) => v + f.h[i] * AREA, 0);
      revision = f.revision;
    }
    assert.ok(
      Math.abs(volume - (s.B.load + s.flight + s.truckLoad)) < 1e-4,
      'A change in payload bypassed the heightfield',
    );
  });
  tracked.p.press(key, frames);
  tracked.p.press('', 90);
  tracked.p.press('K', 125);
  tracked.release();
  assert.ok(writes > 140 && Math.abs(s.B.load - s.capacity) < 0.0001 && !s.spill);
  const ids = Array.from(f.h.keys()).filter((i) => f.h[i] < -0.002);
  assert.ok(f.h.every((h, i) => h === 0 || f.by[i] === BUCKET));
  return { cut: shape(ids), writes, keys: tracked.p.track, volume };
}
export function verifyGeometry(pilot) {
  const shapes = {};
  let total = 0;
  for (const [id, key, n] of moves) {
    const result = stroke(pilot, key, n);
    shapes[id] = result.cut;
    total += result.writes;
  }
  compare(shapes);
  // A row copied to another reach must be rejected even if the apparent
  // volume and the grade at its center agree.
  assert.throws(() => compare({ ...shapes, far: shapes.near }), /fixed digging plane/);
  assert.throws(() => requireField({ dug: new Uint8Array(1) }), /Legacy/);
  // The v1 console driver sent just horizontal position, depth and a
  // digging flag. That projection must never move the arm or remove soil.
  const { g, s } = ticket('grade', { pilot, seed: 142 });
  const idle = ticket('grade', { pilot, seed: 142 });
  idle.g.simulate(5, '');
  g.simulate(5, (t) => ({
    ft: (s.box.x1 + s.box.x2) / 2 + Math.sin(t * 3),
    depth: Math.min(4, t * 2),
    down: true,
  }));
  requireField(s);
  assert.deepEqual(s.tip, idle.s.tip, 'Legacy input moved the teeth relative to idle');
  assert.deepEqual([s.field.revision, s.moved, s.B.load], [0, 0, 0], 'Planar digging was accepted');
  console.log(
    pilot,
    total,
    'cell writes on a',
    NX + ' × ' + NZ,
    'heightfield at',
    CELL * 30.48,
    'cm. Columns',
    shapes.near.xs.join('–'),
    'rows',
    shapes.far.zs.join('–'),
    'and',
    shapes.near.zs.join('–') + '.',
    'Lateral separation',
    (shapes.right.x - shapes.left.x).toFixed(2),
    'ft.',
  );
}
// Read the same four footprints out of the delivered file. This routine
// does not send or evaluate source from the simulation in the page.
export async function verifyFileGeometry(env, pilot) {
  const { replayKeys } = await import('./replay-keys.mjs');
  const shapes = {};
  for (const [name, k, n] of moves) {
    const ref = stroke(pilot, k, n);
    await env.advance(0, false);
    await env.page.evaluate(() => {
      __level('grade', { seed: 142 });
    });
    await replayKeys(env, ref.keys);
    const actual = await env.page.evaluate(() => {
      const s = __state(),
        f = s.field;
      return {
        legacy: 'dug' in s,
        device: s.drive.device,
        mode: s.pilot,
        length: f.h.length,
        volume: s.B.load,
        ids: Array.from(f.h.keys()).filter((i) => f.h[i] < -0.002),
      };
    });
    assert.equal(actual.legacy, false);
    assert.equal(actual.mode, pilot);
    assert.equal(actual.device, 'keys');
    assert.equal(actual.length, NX * NZ);
    assert.deepEqual(actual.ids, ref.cut.ids);
    assert.ok(Math.abs(actual.volume - ref.volume) < 0.0001);
    shapes[name] = shape(actual.ids);
  }
  compare(shapes);
  console.log(pilot, 'standalone build matched all four keyboard X/Z footprints.');
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const seat of ['pro', 'junior']) verifyGeometry(seat);
}
