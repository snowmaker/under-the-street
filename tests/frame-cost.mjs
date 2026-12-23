// Per-frame CPU cost of gameplay, without loading a WebGL context. This measures
// logic, IK and rebuilding the mesh, separate from the draw and GPU frame time.
import * as T from 'three';
import { ticket, atKeys } from './work-player.mjs';
import { gradeBox } from './keyboard-player.mjs';
import { survey, peel, moveTool, draw, vac } from './crew-player.mjs';
import { floodSurface } from '../src/floodwater.js';
import { impacts } from '../src/impact.js';
import { trench } from '../src/trench.js';
import { excavator } from '../src/rig.js';
import { dumpTruck } from '../src/truck.js';
import { hydrovac } from '../src/hydrovac.js';
import { debris } from '../src/debris.js';
import { scanner } from '../src/radar.js';
import { disposeTree } from '../src/geometry.js';
import assert from 'node:assert/strict';
global.document = {
  createElement: () => ({
    getContext() {
      return new Proxy(
        {
          canvas: this,
          getImageData() {
            return { data: [] };
          },
        },
        { get: (o, key) => o[key] ?? (() => {}) },
      );
    },
  }),
};
const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
m.map = new T.Texture();
const M = new Proxy({}, { get: () => m });
const profile = { all: [], simulation: [], rig: [], mesh: [], wand: [], scan: [], bucket: [] };
const cost = (k, start) => profile[k].push(performance.now() - start);
// Wall time includes the interval when another local job has this core.
// Optionally sample both clocks across the exact same set of updates.
const thread = process.argv.includes('--thread');
if (thread) assert.equal(typeof process.threadCpuUsage, 'function', 'Use Node 24 for --thread');
for (const [id, pilot] of [
  ['grade', 'pro'],
  ['trust', 'junior'],
]) {
  const { g, s } = ticket(id, { seed: 142, pilot });
  const parent = new T.Group();
  const ground = trench(parent, g, M),
    rig = excavator(parent, g, M),
    truck = dumpTruck(parent, g, M),
    dust = debris(parent, g, M),
    pool = floodSurface(g, m.map, {}),
    damage = impacts(parent, g, M),
    hv = s.spec.tools.includes(2) ? hydrovac(parent, g, M) : null,
    radar = s.spec.tools.includes(3) ? scanner(parent, g, M) : null;
  let late = 0;
  const { p } = atKeys({
    state: s,
    setTool: g.setTool,
    dumpTank: g.dumpTank,
    submit: g.submit,
    tick() {
      const cpuStart = thread && process.threadCpuUsage();
      const t = performance.now(),
        rev = s.revision;
      g.tick();
      cost('simulation', t);
      if (late && ++late % 58) return;
      let q = performance.now();
      ground.update();
      if (rev !== s.revision) cost('mesh', q);
      q = performance.now();
      rig.update();
      truck.update();
      damage.update();
      dust.update();
      cost('rig', q);
      hv?.update();
      if (g.tool === 3) radar.update();
      pool.update(hv?.intake);
      parent.updateMatrixWorld(true);
      cost(g.tool === 3 ? 'scan' : g.tool === 2 ? 'wand' : 'bucket', t);
      if (late) {
        profile.deep ??= [];
        cost('deep', t);
      }
      cost('all', t);
      if (thread) {
        const { user, system } = process.threadCpuUsage(cpuStart);
        const ms = (user + system) / 1000;
        (profile.thread ??= []).push(ms);
        if (late) (profile.deepThread ??= []).push(ms);
      }
    },
  });
  if (id === 'grade') {
    gradeBox(s, p);
    assert.equal(s.stars, 3);
  } else {
    survey(s, p);
    peel(s, p, { depth: 0.208 });
    p.press('2', 4);
    for (const o of s.objs.filter((o) => o.id === 'gas' || o.id === 'water')) {
      moveTool(s, p, o.x, (s.box.z1 + s.box.z2) * 0.5);
      draw(s, p, 7);
    }
    assert.ok(s.tank > 0);
    // Render one out of 58 ticks to bound CPU use during the long pour.
    // Physics, pumping and ground changes still run at 60 Hz.
    if (process.argv.includes('--deep')) {
      late = 1;
      vac(s, p, { bulk: 0, detail: false });
      assert.ok(s.done && s.acc >= 0.95);
      console.log(
        'Finished at',
        s.field.changed.length,
        'disturbed cells with',
        s.t.toFixed(1),
        's on the clock',
      );
    }
  }
  assert.ok(s.truckLoad > 0.5 && s.revision > 90);
  console.log(s.base.id, pilot, s.revision, 'revisions', s.truckLoad.toFixed(2), 'ft³ in bed');
  disposeTree(parent, new Set([m, m.map]));
}
if (thread) {
  assert.equal(profile.thread.length, profile.all.length);
  if (profile.deep) assert.equal(profile.deepThread.length, profile.deep.length);
}
for (const [k, a] of Object.entries(profile)) {
  assert.ok(a.length > 20, 'Missing coverage for ' + k);
  a.sort((a, b) => a - b);
  const at = (f) => Number(a[Math.floor(a.length * f)].toFixed(3));
  console.log(k, a.length, 'samples median/p95/p99 ms', at(0.5), at(0.95), at(0.99));
}
