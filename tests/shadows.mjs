import * as T from 'three';
import assert from 'node:assert/strict';
import { shadowCache } from '../src/shadows.js';

const scene = new T.Scene(),
  camera = new T.PerspectiveCamera();
const light = new T.DirectionalLight(),
  spot = new T.SpotLight();
for (const l of [light, spot]) {
  l.castShadow = true;
  l.shadow.map = {};
  scene.add(l, l.target);
}
const box = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial());
box.castShadow = true;
const parent = new T.Group(),
  view = new T.Group();
scene.add(parent, view);
parent.add(box);
view.add(new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()));
const invalidate = shadowCache(scene);
const gl = { shadowMap: { autoUpdate: true, type: T.PCFSoftShadowMap } };
let draws = 0,
  reuse = 0;
function sample(expected, tag = '') {
  scene.updateMatrixWorld();
  scene.onBeforeRender(gl, scene, camera, null);
  const updated = gl.shadowMap.autoUpdate;
  scene.onAfterRender(gl, scene, camera, null);
  assert.equal(updated, expected, tag);
  assert(gl.shadowMap.autoUpdate);
  if (updated) draws++;
  else reuse++;
}
sample(true);
sample(false);
const edits = [
  () => {
    parent.position.y -= 0.01;
  },
  () => {
    box.rotation.z += 1e-8;
  },
  () => {
    spot.angle = 0.433;
  },
  () => {
    light.target.position.x = 0.32;
  },
  () => {
    light.position.y = 2.43;
  },
  () => {
    spot.shadow.camera.near = 0.87;
  },
  () => {
    light.shadow.camera.top = 23;
  },
  () => {
    box.geometry.attributes.position.needsUpdate = true;
  },
  () => {
    box.geometry.index.needsUpdate = true;
  },
  () => {
    box.geometry.setDrawRange(0, 3);
  },
  () => {
    box.geometry = new T.BoxGeometry();
  },
  () => {
    box.material = new T.MeshBasicMaterial();
  },
  () => {
    box.material.side = T.DoubleSide;
  },
  () => {
    box.material.visible = false;
  },
  () => {
    box.material.visible = true;
  },
  () => {
    parent.visible = false;
  },
  () => {
    parent.visible = true;
  },
  () => {
    box.castShadow = false;
  },
  () => {
    box.castShadow = true;
  },
  () => {
    camera.layers.enable(1);
  },
  () => {
    light.shadow.mapSize.x *= 2;
  },
  () => {
    parent.add(box.clone());
  },
  () => {
    scene.remove(parent);
  },
  () => {
    scene.add(parent);
  },
  () => {
    gl.shadowMap.type = T.PCFShadowMap;
  },
  () => {
    invalidate();
  },
];
for (const edit of edits) {
  edit();
  sample(true, String(edit));
  sample(false);
}
for (let i = 0; i < 120; i++) {
  camera.position.x = i;
  view.rotation.z = i;
  gl.shadowMap.autoUpdate = false;
  parent.visible = false;
  const mirror = {};
  scene.onBeforeRender(gl, scene, camera, mirror);
  assert(!gl.shadowMap.autoUpdate);
  scene.onAfterRender(gl, scene, camera, mirror);
  assert(!gl.shadowMap.autoUpdate);
  parent.visible = true;
  gl.shadowMap.autoUpdate = true;
  sample(false);
}
console.log(
  draws,
  'distinct shadow maps,',
  reuse,
  'unmodified passes reused; mirror bypass and restoration verified.',
);
