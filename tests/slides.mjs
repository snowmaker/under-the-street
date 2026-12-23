import assert from 'node:assert/strict';
import { simulation, PX, CS, GX } from '../src/simulation.js';
import { waterLine, floodSurface } from '../src/floodwater.js';
import { track } from './track.mjs';
import { bankX } from '../src/opening.js';

// Two identical late rain jobs. Pause excavation for 15 seconds. In the
// second keep the intake just below the water, above the soil. Same seed,
// same cut, same position of both tools. Never refill a tank for the test.
let compared = 0,
  entry = 0,
  guard = 0,
  probes = 0,
  wet = 0,
  events = 0;
const crews = [
  { slides: 0, rework: 0, water: 0 },
  { slides: 0, rework: 0, water: 0 },
];
for (let seed = 780; seed < 796; seed++) {
  const opts = { seed, rain: true };
  const record = track(3, seed, opts, 0.765);
  let before;
  for (const pump of [false, true]) {
    let watch = false;
    const snapshots = [];
    const game = simulation({
      onEffect: (key, s) => {
        if (key !== 'slump') return;
        const f = s.slump;
        events++;
        assert.equal(f.time, s.t);
        assert.ok(f.lost <= f.count && f.lost >= 0);
        const dig = s.boxCells.filter((n) => s.dug[n]).length;
        assert.equal(f.before, (dig + f.lost) / s.boxCells.length);
        if (watch) snapshots.push({ ...f });
      },
    });
    const s = game.load(3, opts);
    game.start();
    game.simulate(record.duration, record.commands);
    const start = {
      clock: s.clock,
      progress: s.progress,
      dug: s.dug.slice(),
      stains: s.watermarks.slice(),
      water: s.water,
    };
    if (!pump) before = start;
    else assert.deepEqual(before, start);
    const ft = (s.box.x1 + s.box.x2) * 0.5;
    const stats = crews[+pump];
    const vis = floodSurface(game, null, {});
    const rev = s.revision;
    const was = s.boxCells.filter((n) => s.dug[n]).length;
    const startTank = s.tank;
    const prev = s.dug.slice();
    watch = true;
    game.simulate(
      15,
      () => ({ ft, tool: 2, y: s.maxDugY - 9, down: pump && s.water > 10 }),
      () => {
        const f = s.slump;
        if (!f) return;
        if (f.time === s.t) {
          const gone = s.boxCells.filter((n) => prev[n] && !s.dug[n]);
          assert.equal(f.lost, gone.length);
          const span = gone.map((i) => (((i % GX) + 0.5) * CS) / PX);
          assert.ok(span.every((x) => x >= f.left && x <= f.right));
          if (f.lost) assert.ok(s.msg.includes(((f.lost * 100) / s.boxCells.length).toFixed(1) + '%'), s.msg);
          assert.ok(!s.done && f.before < 0.85);
          prev.set(s.dug);
          probes++;
        }
        if (waterLine(game) > 600) return;
        const center = (f.left + f.right) * 0.5;
        vis.update();
        const v = vis.material.uniforms.uSlump.value;
        assert.equal(v.x, center);
        assert.equal(bankX(s, center, -2.1), v.x);
        const delay = Math.sqrt(Math.max(0, -f.surface) / 16.087);
        assert.ok(Math.abs(v.z - (s.t - f.time - delay)) < 1e-6);
        if (v.w > 0 && v.z > 0 && v.z < 1.1) wet++;
        if (v.w === 0) guard++;
        entry++;
      },
    );
    vis.material.dispose();
    const actual = was - s.boxCells.filter((n) => s.dug[n]).length;
    assert.equal(
      actual,
      snapshots.reduce((a, c) => a + c.lost, 0),
    );
    assert.equal(
      s.revision - rev,
      snapshots.reduce((a, c) => a + c.count, 0),
      'the test pumped soil',
    );
    assert.equal(+s.progress.toFixed(7), +((was - actual) / s.boxCells.length).toFixed(7));
    assert.equal(s.cracks + s.scrapes, 0);
    assert.ok(Math.abs(s.clock - start.clock - 30) < 1e-6);
    assert.equal(s.tank > startTank, pump);
    stats.water += s.water / PX;
    stats.rework += actual;
    stats.slides += snapshots.length;
  }
  compared++;
}
console.log({ compared, events, probes, entry, wet, guard, crews });
assert.ok(guard > 0 && wet > 0);
assert.ok(crews[1].water < crews[0].water * 0.42);
assert.ok(crews[1].slides < crews[0].slides * 0.87);
assert.ok(crews[1].rework < crews[0].rework * 0.87);
