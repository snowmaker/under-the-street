import { disposeTree } from '../src/geometry.js';
import * as T from 'three';
import assert from 'node:assert/strict';
import { waterLine } from '../src/floodwater.js';
import { simulation, TANK, CS, PX, GX, GY, R0, SURF } from '../src/simulation.js';
import { hydrovac } from '../src/hydrovac.js';
import { drive } from './pilot.js';

const root = new T.Scene(),
  g = simulation(),
  m = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });
const M = { metal: m, solid: m, fabric: m, lamps: m, shade: m, chrome: m };
const S = g.load(2, { seed: 779, rain: true });
g.start();
const hv = hydrovac(root, g, M);
const pilot = drive(g);
pilot.breakStreet();
const buffer = hv.hose.mesh.geometry.attributes.position;
let stopped = 0,
  pool = 0;
let checked = 0,
  low = Infinity,
  high = 0,
  mean = 0;
const from = new T.Vector3(),
  to = new T.Vector3(),
  other = new T.Vector3();
for (let i = 0; i < 120; i++) {
  g.input({ tool: 2, down: true, ft: 25 + 23 * Math.sin(i * 0.097), depth: 2.71 + 4 * Math.cos(0.062 * i) });
  g.tick();
  hv.update();
  if (hv.jet.mesh.visible) {
    const jet = hv.jet.mesh.localToWorld(new T.Vector3(0, 0.5, 0));
    const k = Math.floor(S.wand.x / CS);
    let j = R0;
    while (j < GY && S.dug[j * GX + k] && S.solid[j * GX + k] === -1) j++;
    const surface = (SURF - j * CS) / PX;
    assert(Math.abs(jet.x - S.wand.x / PX) < 1e-5);
    assert(jet.y > surface, 'Pressure jet passed through a solid');
    assert(jet.y > (SURF - waterLine(g)) / PX, 'Pressure jet passed through a pool');
    if (jet.y - surface < 0.05) stopped++;
    if (Math.abs(jet.y - (SURF - waterLine(g)) / PX) < 0.05) pool++;
  }
  const p = hv.hose.mesh.geometry.attributes.position;
  assert.equal(p, buffer);
  const last = hv.hose.mesh.geometry.drawRange.count / (6 * 12);
  assert(last > 50 && last < p.count / 12 - 1);
  for (let j = 0; j < last; j += 3) {
    to.fromBufferAttribute(p, j * 12).lerp(other.fromBufferAttribute(p, j * 12 + 6), 0.5);
    if (j) {
      const gap = from.distanceTo(to);
      checked++;
      low = Math.min(low, gap);
      high = Math.max(high, gap);
      mean += gap;
    }
    from.copy(to);
  }
  for (let j = 0; j < p.array.length; j += 5) assert(Number.isFinite(p.array[j]));
}
assert(stopped > 80 && pool > 4);
console.log(stopped, 'floor contacts,', pool, 'pool contacts at the wand.');
assert(low > 0.178 && high < 0.201);
assert(Math.abs(mean / checked - 0.19) < 0.0003);
console.log(checked, 'rib gaps, in ft', low, mean / checked, high);
let maxTank = 0;
g.simulate(
  21,
  (t, s) => ({ tool: 2, ft: S.box.x1 + 2, depth: 1.245 + t * 0.19, down: true }),
  (s) => {
    maxTank = Math.max(s.tank, maxTank);
  },
);
assert(maxTank > 120 && maxTank <= TANK, 'bounded water pumping');
assert.equal(S.cracks + S.scrapes + S.touches, 0);
hv.update();
assert.equal(hv.jet.mesh.visible, S.tank < TANK);
const before = S.clock;
g.dumpTank();
assert.equal(S.tank, 0);
assert.equal(S.clock - before, 15);
g.input({ tool: 1, down: false });
g.tick();
hv.update();
assert.equal(hv.w.root.visible, false);
assert.equal(hv.jet.mesh.visible, false);
assert.equal(hv.intake, null);
const parked = buffer.version;
for (let j = 0; j < 10; j++) {
  g.tick();
  hv.update();
}
assert.equal(buffer.version, parked);
g.input({ tool: 2, down: false });
g.tick();
hv.update();
assert.ok(buffer.version > parked);
assert.equal(hv.w.root.visible, true);
console.log(
  '120 flexible hose poses, allocation reuse, rain pumping, capacity and safe switching passed. Maximum tank',
  maxTank,
);

// Inspect the actual drawn jet as an operator clears a pothole close to
// the painted arrow. Some marks put the boots nearly seven feet back.
let crossings = 0,
  minimumClearance = Infinity;
for (let seed = 67; seed < 122; seed++) {
  const round = simulation(),
    s = round.load(2, { seed });
  round.start();
  const gas = s.objs.find((o) => o.id === 'gas');
  const c = gas.x;
  const x1 = Math.max(s.box.x1 + 0.1, c - 3.2),
    x2 = Math.min(s.box.x2 - 0.1, c + 3.24);
  const run = round.simulate;
  run(1.5, { ft: x1, depth: -1.46, down: false });
  run(0.89, { ft: x1, depth: -0.03, down: true });
  run(2.91, (t) => ({ ft: Math.min(x2, x1 + 3 * t), depth: -0.041, down: true }));
  run(1, { ft: x2, depth: -2.87, down: false });
  run(seed % 2 ? 8.65 : 4.1, () => {
    const i = s.boxCells.find(
      (i) => !s.dug[i] && Math.abs((((i % GX) + 0.5) * CS) / PX - c) < 2.1 && s.dug[i - GX],
    );
    return i == null
      ? { tool: 2, ft: c, depth: gas.d - 0.7, down: true }
      : {
          tool: 2,
          ft: (((i % GX) + 0.5) * CS) / PX,
          depth: ((Math.floor(i / GX) - R0 + 0.5) * CS) / PX,
          down: true,
        };
  });
  run(0.6, { ft: c - 0.55, depth: gas.d - 0.58, tool: 2, down: true });
  const van = hydrovac(root, round, M);
  van.update();
  const tip = van.jet.mesh.localToWorld(new T.Vector3(0, -0.5, 0)),
    end = van.jet.mesh.localToWorld(new T.Vector3(0, 0.5, 0));
  assert.ok(tip.y > 0.07, 'Pressure head below road');
  if (end.y < 0) {
    const lip = tip.clone().lerp(end, tip.y / (tip.y - end.y));
    assert(lip.z > -2.2, 'Lance stops at the asphalt');
    minimumClearance = Math.min(lip.z + 2.2, minimumClearance);
    crossings++;
  }
  disposeTree(van.g, new Set([m]));
}
assert.ok(crossings >= 50);
console.log(crossings, 'potholes with full jet visible. Closest edge', minimumClearance.toFixed(2), 'ft');
