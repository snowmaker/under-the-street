import assert from 'node:assert/strict';
import * as T from 'three';
import { ticket, atKeys } from './work-player.mjs';
import { gradeBox } from './keyboard-player.mjs';
import { mixed } from './crew-player.mjs';
import { trench } from '../src/trench.js';
import { disposeTree } from '../src/geometry.js';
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
const M = Object.fromEntries(
  ['road', 'earth', 'solid', 'metal', 'earthDetail', 'water', 'chips'].map((k) => [
    k,
    new T.MeshBasicMaterial({ name: k, side: T.DoubleSide }),
  ]),
);
const keep = new Set(Object.values(M)),
  scene = new T.Scene();

// Compare the accumulated vertex and instance streams with the same
// excavation rebuilt from scratch. Padding after drawRange is immaterial.
// Reorder by kind because the instance pool may have grown.
function take(root) {
  const batch = { chips: [], surfaces: [] };
  const bytes = (attr, count) =>
    Buffer.from(
      attr.array.buffer,
      attr.array.byteOffset,
      count * attr.itemSize * attr.array.BYTES_PER_ELEMENT,
    );
  root.traverseVisible((node) => {
    if (node.material === M.chips && node.isInstancedMesh && node.count) {
      for (const attr of [node.instanceMatrix, node.instanceColor]) batch.chips.push(bytes(attr, node.count));
    }
    if (!node.isMesh || node.geometry.attributes.position?.usage !== T.DynamicDrawUsage) return;
    const count = (node.geometry.drawRange.count * 4) / 6;
    assert.ok(Number.isInteger(count) && count >= 0);
    if (!count) return;
    for (const name of ['position', 'normal', 'color', 'uv'])
      batch.surfaces.push(bytes(node.geometry.attributes[name], count));
  });
  return batch;
}
let checks = 0,
  changed = 0,
  bytes = 0,
  wet = 0;
for (const [id, pilot] of [
  ['grade', 'pro'],
  ['trust', 'junior'],
  ['free', 'pro'],
]) {
  const { s, g } = ticket(id, { seed: 142, pilot, rain: id === 'trust' });
  const live = trench(scene, g, M);
  let generation = -1,
    step = 0;
  const update = (force = false) => {
    if (!force && s.revision === generation) return;
    generation = s.revision;
    live.update();
    if (++changed % 17 && !force) return;
    const fresh = trench(new T.Group(), g, M);
    fresh.update();
    const a = take(live.g),
      b = take(fresh.g);
    for (const group of ['chips', 'surfaces']) {
      assert.equal(a[group].length, b[group].length);
      for (const [i, data] of a[group].entries()) {
        assert.ok(data.equals(b[group][i]), [id, pilot, group, i, s.t.toFixed(3), s.revision].join(' '));
        bytes += data.length;
      }
    }
    disposeTree(fresh.g, keep);
    if (s.water > 1) wet++;
    checks++;
  };
  update(true);
  const r = atKeys({
    state: s,
    setTool: g.setTool,
    dumpTank: g.dumpTank,
    submit: g.submit,
    tick() {
      g.tick();
      if (++step % (id === 'trust' ? 61 : 6) === 0) update();
    },
  });
  if (id === 'trust') mixed(r, { bulk: 0, detail: false });
  else if (id === 'grade') gradeBox(s, r.p);
  else {
    for (const [k, n] of [
      ['K', 76],
      ['J', 60],
      ['I', 73],
      ['D', 36],
      ['L', 156],
      ['K', 120],
      ['I', 132],
      ['A', 56],
      ['L', 150],
    ])
      r.p.press(k, n);
    assert.ok(s.spill > 0, 'Must cover fresh and deposited soil');
  }
  update(true);
  assert.ok(s.revision > 100);
  disposeTree(live.g, keep);
  live.g.removeFromParent();
}
assert.ok(wet > 0 && checks > 24 && bytes > 2000000);
console.log(
  changed,
  'updates and',
  checks,
  'complete reconstructions, including',
  wet,
  'underwater. Identical across',
  bytes,
  'bytes of positions, colors, UVs, normals and chips.',
);
