import assert from 'node:assert/strict';
import * as T from 'three';
import { PX, SURF, simulation, top } from '../src/simulation.js';
import { echoes, archOffset, scanner } from '../src/radar.js';
const game = simulation();
for (let i = 0; i < 4; i++) {
  const S = game.load(i, { seed: 45 });
  game.start();
  game.scan(419);
  assert.equal(S.clock, 0);
  assert.equal(game.scans.length, 0);
  game.setTool(3);
  assert.equal(game.tool, 1);
}
let count = 0,
  returns = 0;
for (let i = 0; i < 32; i++) {
  const S = game.load(4, { seed: 3365 + i });
  game.start();
  const o = S.objs.find((o) => o.id === 'deadduct');
  assert(o && !o.mark && S.clues.length);
  const x = S.clues[0] * PX;
  assert(echoes(S, x).some((e) => e.x === o.x && Math.abs(e.depth - o.d + o.r) < 0.00001));
  for (let px = 170; px < 920; px += 14) {
    const hits = echoes(S, px);
    const orig = S.objs.filter((o) => Math.abs(o.G.cx - px) <= 80);
    assert.equal(hits.length, orig.length);
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      assert(Math.abs(hit.x * PX - orig[i].G.cx) < 0.00001);
      assert(Math.abs(hit.depth * PX + SURF - top(orig[i])) < 0.0001);
      for (let dx = -70; dx <= 70; dx += 4)
        assert(Math.abs(archOffset(dx / PX) * PX - (Math.sqrt(dx * dx + 400) - 20)) < 0.000001);
      returns++;
    }
    count++;
  }
  game.input({ x, tool: 3, scan: true });
  assert.equal(S.clock, 5);
  game.simulate(3.1, { tool: 2, down: false });
  assert.equal(game.scans.length, 1);
  assert(!o.exposed);
  game.simulate(4.03, null);
  assert.equal(game.scans.length, 0);
  assert.equal(S.revision + S.cracks, 0);
}
const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
const root = new T.Scene(),
  cart = scanner(root, game, { metal: m, shade: m, lamps: m, fabric: m });
for (let i = 0; i < 50; i++) {
  game.input({ tool: 3, ft: 20 + 0.33 * i });
  game.tick();
  cart.update();
  root.updateMatrixWorld(true);
  root.traverse((o) => assert(o.matrixWorld.elements.every(Number.isFinite)));
}
console.log(
  count,
  'scan positions,',
  returns,
  'arch returns. Exact top/width, unmarked clue, +5 min charge, 7 s fade and tool locks passed.',
);
