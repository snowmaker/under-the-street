// Check road continuity, atlas UVs and finite geometry without a browser/GPU.
import * as T from 'three';
import { simulation } from '../src/simulation.js';
import assert from 'node:assert/strict';
import { streetProfile, city, apron } from '../src/city.js';
import { SCENES } from '../src/content.js';
import { disposeTree } from '../src/geometry.js';
import { tile } from '../src/streetsigns.js';

const grad = { addColorStop() {} };
const context = new Proxy(
  { createLinearGradient: () => grad, createRadialGradient: () => grad, measureText: () => ({ width: 146 }) },
  { get: (o, k) => o[k] ?? (() => {}) },
);
global.document = { createElement: () => ({ getContext: () => context }) };
global.Path2D = class {};
const root = new T.Scene(),
  s = simulation();
const light = new T.DirectionalLight(),
  fill = new T.HemisphereLight(),
  m = new T.MeshBasicMaterial({ vertexColors: true });
const M = {
  solid: m,
  metal: m,
  lamps: m,
  earth: m,
  road: m,
  shade: m,
  chrome: m,
  fabric: m,
  vehicle: m,
  site: m,
};
const keep = new Set(Object.values(M));
for (const k of Object.keys(SCENES)) {
  const y = streetProfile(k);
  assert.equal(Math.abs(y(0)) + Math.abs(y(apron)) + Math.abs(y(-apron)), 0, 'the work zone must be level');
  for (let x = -400; x <= 400; x++) assert(Math.abs(y(x) - y(x + 1)) < 0.235);
}
for (const i of [...Array(16).keys(), 16, 20, 22, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54]) {
  const [w, h, x, y] = tile(i, i === 16 ? 4 : i < 16 ? 1 : 2, i >= 48 || i === 16 ? 2 : 1);
  assert(w > 0 && h > 0 && x > 0 && y > 0 && w + x < 1 && h + y < 1);
}
for (const key of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES)) {
  const S = s.load(1, { seed: 17, scene: key });
  const start = performance.now();
  const c = city(root, S, M, root, light, fill);
  const built = Math.round(performance.now() - start);
  let bytes = 0,
    tris = 0;
  c.update(0, false);
  c.g.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    assert(Number.isFinite(geo.boundingSphere.radius), 'broken city mesh');
    for (const a of Object.values(geo.attributes)) bytes += a.array.byteLength;
  });
  c.g.traverseVisible((o) => {
    if (!o.isMesh) return;
    tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
  });
  console.log(
    key,
    built + ' ms',
    Math.round(tris) + ' visible tris',
    Math.round(bytes / 1e5) / 10 + ' MB in both directions',
  );
  // Every seed uses the existing district. The new barricades replace
  // their geometry and shadow batches, keeping the shared parameters.
  const meshes = () => {
    const list = new Set();
    c.g.traverse((o) => {
      if (o.isMesh) list.add(o);
    });
    return list;
  };
  const retained = meshes();
  let sharedDisposals = 0;
  const track = () => sharedDisposals++;
  m.addEventListener('dispose', track);
  const released = new Set();
  for (const o of retained) o.geometry.addEventListener('dispose', () => released.add(o));
  c.restage(S.seed);
  assert.equal(released.size, 0);
  assert([...meshes()].every((o) => retained.has(o)));
  c.restage(S.seed + 1);
  const changed = meshes(),
    added = [...changed].filter((o) => !retained.has(o));
  assert(added.length >= 4 && added.length <= 6, 'only closure batches should change');
  for (const o of retained) assert.equal(released.has(o), !changed.has(o));
  c.restage(S.seed);
  const restored = meshes();
  assert.equal(sharedDisposals, 0);
  assert.equal(restored.size, retained.size);
  const stages = (collection) =>
    [...collection].filter((o) => !changed.has(o)).map((o) => o.geometry.attributes.position.array);
  assert.deepEqual(stages(retained), stages(restored));
  m.removeEventListener('dispose', track);
  disposeTree(c.g, keep);
}
assert.equal(root.children.length, 0, 'city did not dispose');
