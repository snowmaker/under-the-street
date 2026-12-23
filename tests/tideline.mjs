import assert from 'node:assert/strict';
import * as T from 'three';
import { simulation, PX, GX, SURF, CS } from '../src/simulation.js';
import { cutEarth } from '../src/cut-earth.js';
import { waterLine } from '../src/floodwater.js';
import { disposeTree } from '../src/geometry.js';
import { track } from './track.mjs';
// Independent per-tick waterline, without any of the update elision in
// simulation.stain(). Darkness of the soil is entirely presentation.
const g = simulation();
let updates = 0,
  drained = 0,
  tests = 0,
  wet = 0,
  frames = 0,
  changes = 0;
for (const [id, seed, shift, rain] of [
  [0, 713, 0, true],
  [0, 779, 0, false],
  [1, 89, 0, true],
  [2, 79, 0, true],
  [2, 79, 0, false],
  [3, 784, 0, true],
  [4, 39, 12, true],
  [4, 114, 8, true],
]) {
  const options = { seed, shift, rain };
  const s = g.load(id, options);
  g.start();
  const { duration, commands } = track(id, seed, options, id > 1 ? 0.79 : 1);
  const heights = new Uint8Array(GX);
  const root = new T.Group();
  const original = new T.MeshStandardMaterial();
  const cut = cutEarth(original, -2.2, 5.93);
  const map = cut.material.stainMap;
  root.add(new T.Mesh(new T.BufferGeometry(), cut.material));
  let disposed = 0;
  map.addEventListener('dispose', () => disposed++);
  assert.equal(map.image.width, GX);
  const check = () => {
    frames++;
    const y = waterLine(g),
      dry = y > s.maxDugY - 1;
    if (!dry) {
      const j = Math.floor(y / CS) * GX;
      const mark = 255 - Math.round(((y - SURF) * 10) / PX);
      for (let x = 0; x < GX; x++) if (s.dug[j + x]) heights[x] = Math.max(heights[x], mark);
    }
    if (frames % 7 === 1 || s.done) {
      tests++;
      assert.deepEqual(s.watermarks, heights);
      if (dry && heights.some(Boolean)) drained++;
      const version = map.version;
      cut.damp(s, y);
      const prev = map.version;
      if (version !== prev) changes++;
      cut.damp(s, y);
      assert.equal(map.version, prev, 'redundant change of surface');
      for (let x = 0; x < GX; x++) {
        const at = map.image.data[x];
        const allowed = heights[x] || Math.max(heights[x - 1] || 0, heights[x + 1] || 0);
        assert.equal(at, allowed);
        if (at) wet++;
      }
    }
  };
  g.simulate(duration, commands, check);
  if (!rain) assert.equal(s.stainRevision, 0);
  else assert.ok(s.stainRevision > 0);
  updates += s.stainRevision;
  // The same public wet shift under a single render.
  const again = g.load(id, options);
  g.start();
  g.simulate(duration, commands);
  assert.deepEqual(again.watermarks, s.watermarks);
  assert.deepEqual(again.dug, s.dug);
  assert.equal(again.stainRevision, s.stainRevision);
  disposeTree(root);
  original.dispose();
  assert.equal(disposed, 1);
}
assert.ok(wet > 0 && drained > 0 && changes <= updates);
console.log({ frames, tests, updates, changes, drained, wet });
