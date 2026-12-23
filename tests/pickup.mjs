import assert from 'node:assert/strict';
import { simulation, SURF, GX, CS, PX } from '../src/simulation.js';
import { waterLine } from '../src/floodwater.js';
import { suctionTail } from '../src/suction-tail.js';
import { hydrovac, pumpReach } from '../src/hydrovac.js';
import * as T from 'three';
import { projection } from './cameras.mjs';
import { disposeTree, v } from '../src/geometry.js';

const more = process.argv.includes('--more');
const root = new T.Scene(),
  m = new T.MeshBasicMaterial({ side: T.DoubleSide });
const M = { metal: m, solid: m, fabric: m, lamps: m, shade: m, chrome: m },
  keep = new Set([m]);
const cameras = ['operator', 'cab', 'grade'].map((name) => ({ name, screen: projection(name) }));
let poses = 0,
  minimum = Infinity;
function checkHelmet(hv) {
  hv.update();
  root.updateMatrixWorld(true);
  const head = v(0, 0.245, 0).applyMatrix4(hv.w.helmet.matrixWorld);
  const geo = hv.hose.mesh.geometry,
    p = geo.attributes.position,
    last = geo.drawRange.count / (12 * 6);
  const pt = v(),
    other = v();
  for (const { name, screen } of cameras) {
    const q = screen(head.x, head.y, head.z);
    const span = screen(head.x + 1, head.y, head.z).x - q.x;
    for (let i = 0; i < last; i++) {
      pt.fromBufferAttribute(p, 12 * i).lerp(other.fromBufferAttribute(p, 12 * i + 6), 0.5);
      const view = screen(pt.x, pt.y, pt.z);
      if (view.z > q.z) continue;
      const dist = Math.hypot(q.x - view.x, q.y - view.y) / span;
      minimum = Math.min(minimum, dist);
      assert(dist > 0.96, 'hose obscured helmet in ' + name);
    }
    poses++;
  }
}
let reached = 0,
  hooks = 0,
  total = 0,
  flex = 0,
  sealed = 0,
  empty = 0;
for (let seed = 730; seed <= 800; seed++) {
  const g = simulation(),
    s = g.load(3, { seed });
  g.start();
  const x = s.box.x1;
  const queue = [
    [1.37, { ft: x + 0.53, depth: -1.2 }],
    [0.68, { ft: x + 0.53, depth: 2.22, down: true }],
    [0.74, (t) => ({ ft: x + 0.53 + 4.1 * t, depth: 2.18, down: true })],
    [2.59, { ft: 5.84, depth: -3.55, down: false }],
    [7.4, { ft: x + 0.8, depth: -1.41, down: false }],
    [0.57, { ft: x + 1.48, depth: 2.574, down: true, tool: 2 }],
  ];
  for (const [sec, cmd] of queue) g.simulate(sec, cmd);
  const hv = more || [780, 781, 784, 786].includes(seed) ? hydrovac(root, g, M) : null;
  const check = () => {
    if (hv) checkHelmet(hv);
    const line = waterLine(g);
    if (!Number.isFinite(line)) return;
    const q = pumpReach(s, s.wand.x / PX, line);
    total++;
    if (q) {
      reached++;
      if (q.skew !== 0) hooks++;
      const row = Math.floor(line / CS);
      for (let j = row; j >= SURF / CS; j--) {
        const k = Math.round(Math.floor((q.x * PX) / CS) + (row - j) * q.skew);
        assert.ok(s.dug[GX * j + k] && s.solid[GX * j + k] === -1, 'rigid mouth collided with street');
      }
      assert.ok(q.y <= (SURF - line) / PX + 0.016, 'boot above pool');
    }
    if (!q) {
      const tube = suctionTail(s, s.wand.x / PX, line);
      if (tube) {
        flex++;
        if (hv) {
          // If the pool has fallen just below the wand, the tail should
          // stow until the operator lowers it again. Probe both poses on
          // this same cut without advancing the flood simulation.
          const wandY = s.wand.y;
          assert.equal(hv.drain.mesh.visible, wandY > line - 4);
          s.wand.y = line;
          hv.update();
          assert(hv.drain.mesh.visible);
          // Sample every vertex on the curved drain as well as the central path.
          const p = hv.drain.mesh.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const j = Math.floor((SURF - p.getY(i) * PX) / CS);
            if (j < SURF / CS || j > Math.floor(line / CS)) continue;
            const k = Math.floor((p.getX(i) * PX) / CS) + j * GX;
            assert(s.dug[k] && s.solid[k] === -1, 'drain clipped a ledge at seed ' + seed + ' vertex ' + i);
          }
          s.wand.y = wandY;
          hv.update();
        }
        const end = tube.at(-1);
        assert(end.y <= (SURF - line) / PX + 0.01);
        assert(tube[0].y > 0.1);
        for (let j = 1; j < tube.length; j++) {
          const a = tube[j - 1],
            b = tube[j];
          // The pickup may pass through an open face, never just through a corner.
          assert(a.x === b.x || a.y === b.y);
          const k = Math.floor((b.x * PX) / CS) + Math.floor((SURF - b.y * PX) / CS) * GX;
          assert(s.dug[k] && s.solid[k] === -1);
        }
      } else {
        const row = Math.floor(line / CS);
        const ports = s.dug.slice(row * GX, (row + 1) * GX).some((d, i) => d && s.solid[row * GX + i] === -1);
        if (ports) sealed++;
        else empty++;
        // Independent flood fill from the surface checks for missed openings.
        const clear = (j, k) => s.dug[j * GX + k] && s.solid[j * GX + k] === -1;
        let open = new Set([...Array(GX).keys()].filter((k) => clear(SURF / CS, k)));
        for (let j = SURF / CS + 1; j <= row; j++) {
          open = new Set([...open].filter((k) => clear(j, k)));
          for (const k of open) {
            if (clear(j, k + 1)) open.add(k + 1);
            if (clear(j, k - 1)) open.add(k - 1);
          }
        }
        assert.equal(open.size, 0, 'missed a path at seed ' + seed);
      }
    }
    return q;
  };
  const result = check();
  if (seed === 780) {
    assert.ok(result && result.skew !== 0, 'cave-in leaves a slanted path to this flooded cell');
    console.log('seed 780 reaches', result);
  }
  for (let j = 0; j < 6; j++) {
    g.simulate(0.062, { tool: 2, down: true, ft: x + 1.84, depth: 3.13 });
    check();
  }
  if (hv) disposeTree(hv.g, keep);
}
console.log('Boot reaches', reached, 'of', total, 'water samples with', hooks, 'angled approaches');
assert.ok(hooks > 20 && reached / total > 0.74);
console.log(flex, 'flexible runs,', sealed, 'isolated by slumps,', empty, 'without any open cell.');
assert.equal(flex, 7);
assert.equal(reached + flex + sealed + empty, total);

console.log(poses, 'clear helmet projections. Closest distance in ft at helmet depth', minimum.toFixed(2));
