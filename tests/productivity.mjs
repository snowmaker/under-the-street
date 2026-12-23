// Two crews open precisely the same square of asphalt, return empty to the
// exposed face and take 52 cells of soil. Only public inputs, no rate overrides.
import assert from 'node:assert/strict';
import { simulation, GX, R0, CS, PX, HV_RATE, TANK, CAP } from '../src/simulation.js';
import { drive } from './pilot.js';

const count = 52;
function bore(seed, tool) {
  const game = simulation(),
    S = game.load(2, { seed, rain: false });
  game.start();
  const d = drive(game);
  // Choose the clearer of the two unoccupied margins. The same horizontal
  // column is used for each tool. Snap its center to the quarter-foot grid.
  const a = S.box.x1 + 1,
    b = S.box.x2 - 1;
  const dist = (ft) =>
    Math.min(...S.objs.filter((o) => !o.find).map((o) => Math.abs(o.x - ft) - (o.r || o.w / 2 || 0.25)));
  const ft = Math.round((dist(a) > dist(b) ? a : b) * 4) * 0.25;
  assert(dist(ft) > 0.71, seed + ' lacks a clear margin');
  d.send(1.2, { ft: ft - 0.52, depth: -1.42 });
  d.send(0.83, { depth: -0.03, down: true });
  d.send(0.82, (t) => ({ ft: ft - 0.52 + Math.min(1.04, t * 2.77), depth: -0.03, down: true }));
  d.empty();
  d.send(1.38, { ft, depth: -1.14 });
  d.send(1.13, { ft, depth: -0.14 });
  assert.equal(S.B.load, 0);
  const profile = Array.from(S.dug).join(''),
    opened = S.revision;
  let first = 0,
    n = 0;
  for (let i = 0; i < 300 && n < count; i++) {
    if (tool === 1) game.input({ tool, ft, depth: 2.92, down: true });
    else {
      let aim;
      for (let row = R0; row < R0 + 17 && !aim; row++) {
        for (let dx of [-1, 0, -2, 1, -3, 2]) {
          const col = ft * 4 + dx;
          if (!S.dug[row * GX + col]) {
            aim = { ft: ((col + 0.5) * CS) / PX, depth: ((row - R0 + 0.5) * CS) / PX };
            break;
          }
        }
      }
      assert.ok(aim);
      game.input({ tool, ...aim, down: true });
    }
    game.tick();
    n = S.revision - opened;
    if (n && !first) first = i + 1;
    if (n >= count) {
      assert.equal(S.cracks + S.scrapes + S.touches, 0);
      return { n, seconds: (i + 1) / 60, rate: (n * 60) / (i + 1), first, profile };
    }
  }
  throw new Error('Stall ' + JSON.stringify({ seed, tool, n, opened, ft, B: S.B }));
}
const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * 0.5)];
const buckets = [],
  wands = [],
  gaps = [];
for (let seed = 1; seed <= 32; seed++) {
  const b = bore(seed, 1),
    v = bore(seed, 2);
  assert.equal(b.profile, v.profile, 'starting faces differ');
  assert.ok(v.rate <= HV_RATE + 0.001);
  buckets.push(b);
  wands.push(v);
  gaps.push(b.rate / v.rate);
}
for (let [label, runs] of [
  ['Bucket', buckets],
  ['Hydrovac', wands],
]) {
  console.log(
    label,
    runs.length,
    'matched cuts. Median',
    median(runs.map((b) => b.rate)).toFixed(1),
    'cells/s,',
    median(runs.map((b) => b.seconds)).toFixed(3),
    'seconds to remove at least ' + count + ' cells.',
  );
}
console.log(
  'Active excavation ratio',
  median(gaps).toFixed(2) + '×, range',
  Math.min(...gaps).toFixed(2) + '–' + Math.max(...gaps).toFixed(2) + '×.',
);
assert.ok(median(gaps) >= 5, 'fast and safe tools have converged');
