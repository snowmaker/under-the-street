import { applyCamera } from '../src/cameras.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { v } from '../src/geometry.js';
import { cabin } from '../src/crew.js';
import { simulation } from '../src/simulation.js';

const root = new T.Scene(),
  camera = new T.PerspectiveCamera(56, 16 / 9, 0.08, 600);
root.add(camera);
const metal = new T.MeshStandardMaterial({ side: T.DoubleSide });
const rig = cabin(root, camera, { metal, solid: metal, fabric: metal, lamps: metal });
import { configs } from './cameras.mjs';
const g = simulation(),
  S = g.load(0, { seed: 1 });
g.start();
const caster = new T.Raycaster();
let mistakes = 0;
for (const aspect of [16 / 9, 390 / 844, 4 / 3])
  for (let view of configs.filter((c) => ['operator', 'cab', 'grade'].includes(c.name))) {
    camera.aspect = aspect;
    applyCamera(camera, view, 720);
    const misses = [];
    for (let x = 18; x <= 40; x += 0.5) {
      S.B.x = x * 20;
      rig.update(S, view);
      root.updateMatrixWorld(true);
      const meshes = [];
      root.traverseVisible((o) => {
        if (o.isMesh) meshes.push(o);
      });
      for (let y of [0, -1, -2, -3, -4.5, -5]) {
        const target = v(x, y, 0);
        caster.set(camera.position, target.clone().sub(camera.position).normalize());
        caster.far = target.distanceTo(camera.position);
        const hits = caster.intersectObjects(meshes, false);
        if (hits.length > 0) misses.push([x, y, hits[0].point.toArray().map((t) => +t.toFixed(1))]);
      }
    }
    mistakes += misses.length;
    console.log(
      view.name,
      aspect.toFixed(2),
      misses.length,
      'obstructed',
      misses.slice(0, 2),
      misses.slice(-1),
    );
  }
assert.equal(mistakes, 0, 'machine blocks part of the job');
