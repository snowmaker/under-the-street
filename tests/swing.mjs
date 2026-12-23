// Check every part of the scoop, including its curled heel, as it lifts,
// crosses the near side of the truck and releases the last of the load.
import * as T from 'three';
import assert from 'node:assert/strict';
import { simulation, PX, SURF, CAP, DT } from '../src/simulation.js';
import { excavator } from '../src/rig.js';
import { CAMS } from '../src/cameras.js';
import { bedX, bedZ, pour, settled, discharge, trail } from '../src/spoil.js';
import { projection } from './cameras.mjs';
const root = new T.Group(),
  g = simulation(),
  m = new T.MeshBasicMaterial();
const rig = excavator(root, g, { metal: m, chrome: m, solid: m, lamps: m, earth: m });
const wing = new T.Box3(),
  p = new T.Vector3();
let poses = 0,
  miss = 0,
  worst = Infinity,
  first;
let speed = 0;
for (const height of [-0.2, 0.85, 3.05, 6.6]) {
  for (const [load, pitch] of [[0], [CAP / 2], [CAP], [CAP, -1.132], [CAP, -0.72], [CAP, 0.669]]) {
    const prev = new T.Vector3();
    for (let i = 0; i <= 104; i++) {
      const ft = 17.5 - i * 0.116;
      const tip = rig.pose({ x: ft * PX, y: SURF - height * PX, load, pitch });
      root.updateMatrixWorld(true);
      wing.setFromObject(rig.scoop.g, true);
      // Include the safety rail, fasteners and full mound in the envelope.
      if (wing.min.x < bedX + 4.162) worst = Math.min(worst, wing.min.y);
      if (wing.min.x < bedX + 4.162 && wing.min.y < 7.34) {
        if (!first) first = [i, ft, height, load, pitch, wing.min.toArray()];
        miss++;
      }
      if (ft < 8.75) {
        assert(tip.distanceTo(p.copy(pour)) < 1e-6);
        assert(Math.abs(rig.scoop.g.rotation.z - 0.85) < 1e-5);
      }
      if (i) speed = Math.max(speed, prev.distanceTo(tip) / 0.116);
      prev.copy(tip);
      poses++;
    }
  }
}
console.log(
  poses,
  'bucket poses. Low points crossing the full truck',
  worst.toFixed(2),
  'ft. Clip count',
  miss,
  first ?? '',
);
assert.equal(miss, 0);
assert(speed < 3.9, 'discontinuity on approach to the truck');
let points = 0;
for (const cam of CAMS.slice(0, 3))
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
    [1024, 768],
    [960, 540],
    [844, 390],
    [640, 360],
    [568, 320],
    [390, 844],
    [320, 568],
  ]) {
    const project = projection(cam, w, h);
    for (const y of [pour.y, 7.35, 6.8, 4.25]) {
      const a = project(pour.x, y, pour.z);
      assert(a.x >= 5 && a.x < w - 4 && a.y > 5 && a.y < h * 0.77, [cam.name, w, h, y, a.x, a.y]);
      points++;
    }
  }
let grains = 0,
  pours = 0;
for (const weight of [1, 14.13, 67, 160, 160.99])
  for (const start of [0, 23, 310, 624]) {
    const state = { truckLoad: start, t: 1 };
    let prev = start,
      remaining = weight;
    for (let frame = 0; frame < 100; frame++) {
      if (remaining > 0) {
        const d = Math.min(8, remaining);
        remaining -= d;
        state.truckLoad += d;
        state.lastDump = state.t;
        discharge(state, d);
      }
      if (frame === 0) assert.equal(settled(state), start);
      trail(state, (x, y, z) => {
        assert(Math.abs(x - bedX) < 3.54 && Math.abs(z - bedZ) < 5.54 && y >= 3.61 && y <= pour.y + 0.17);
        grains++;
      });
      const next = settled(state);
      assert(next >= prev - 1e-9 && next <= state.truckLoad + 1e-9);
      prev = next;
      state.t += DT;
    }
    assert(Math.abs(settled(state) - start - weight) < 1e-9);
    pours++;
  }
assert(grains > 3000);
console.log(points, 'in-frame drop targets.', pours, 'pours.', grains, 'in-flight checks.');

// Cycle the real spring. Preserve other radio traffic but cancel the old
// instruction as soon as the first piece of spoil leaves the teeth.
for (const rain of [false, true])
  for (const full of [false, true]) {
    const S = g.load(0, { seed: 193, rain });
    g.start();
    g.simulate(2.4, [
      { at: 0, ft: S.box.x1 + 0.5, depth: -1.1 },
      { at: 1.2, ft: S.box.x1 + 0.5, depth: 2.29, down: true },
      { at: 1.8, ft: S.box.x1 + 5, depth: 2.29 },
    ]);
    const message = full
      ? 'Bucket full. Lift it out and swing it over the dump truck on the left.'
      : 'Find: Horseshoe!';
    S.msg = message;
    S.msgT = 12;
    assert(S.B.load >= CAP);
    g.input({ ft: 5.7, depth: -3.75, down: false });
    rig.update();
    let angle = rig.scoop.g.rotation.z,
      turn = 0;
    for (let f = 0; f < 96; f++) {
      g.tick();
      const tip = rig.update();
      if (S.B.x < 17 * PX) turn = Math.max(turn, Math.abs(angle - rig.scoop.g.rotation.z));
      angle = rig.scoop.g.rotation.z;
      if (S.lastDump === S.t) {
        assert(tip.distanceTo(p.copy(pour)) < 1e-6);
        assert.equal(S.msgT > 0, !full);
      }
    }
    assert(turn <= 0.294);
    assert.equal(S.B.load, 0);
    assert(S.truckLoad >= CAP);
  }
console.log('Radio and wrist speed on wet and dry swings passed.');
