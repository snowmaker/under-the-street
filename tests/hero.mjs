import assert from 'node:assert/strict';
import * as T from 'three';
import { heroStage } from '../src/hero.js';
import { disposeTree } from '../src/geometry.js';

const gradient = { addColorStop() {} };
const ctx = new Proxy(
  {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: () => ({ width: 120 }),
  },
  { get: (o, k) => o[k] ?? (() => {}) },
);
global.document = { createElement: () => ({ getContext: () => ctx }) };
global.Path2D = class {};
global.window = {};
const camera = new T.PerspectiveCamera(56, 1.6, 0.08, 600);
const mat = new T.MeshBasicMaterial({ vertexColors: true });
mat.normalMap = null;
const M = Object.fromEntries(
  [
    'road',
    'chrome',
    'fabric',
    'site',
    'metal',
    'lamps',
    'brick',
    'solid',
    'shade',
    'vehicle',
    'earth',
    'earthDetail',
  ].map((k) => [k, mat]),
);
const noop = () => {};
const renderer = { info: { render: { triangles: 0, calls: 0 } }, render: noop };
const stage = heroStage(renderer, camera, M, { light: noop, time: noop }, { draw: noop });
const geos = new Set();
let poses = 0,
  vertices = 0;
for (const t of [0, 1.403, 2.54, 3.14, 5.731, 6.494, 7.947, 9.87, 11.02, 12.4, 13.98]) {
  stage.render(t, 1440, 900);
  stage.scene.updateMatrixWorld(true);
  stage.scene.traverse((node) => {
    assert.ok(node.matrixWorld.elements.every(Number.isFinite), 'invalid pose on ' + node.name);
    if (!node.geometry || geos.has(node.geometry)) return;
    const geo = node.geometry;
    for (let [key, data] of Object.entries(geo.attributes))
      assert.ok(data.array.every(Number.isFinite), 'invalid ' + key + ' on ' + node.name);
    const count = geo.attributes.position.count;
    if (geo.index)
      assert.ok(
        geo.index.array.every((i) => i < count),
        'unbound vertex',
      );
    vertices += count;
    geos.add(geo);
  });
  poses++;
}
console.log(poses, 'hero poses,', geos.size, 'geometries,', vertices, 'finite vertices.');
disposeTree(stage.scene, new Set([mat]));
