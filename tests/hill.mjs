import assert from 'node:assert/strict';
import * as T from 'three';
import { hillStreet, railSection, bridgeTower, blueHour } from '../src/hillside.js';
import { hillCar, tramSize } from '../src/cablecar.js';
import { carMotion, carRoute, hillSignal } from '../src/cable-route.js';
import { apron, streetProfile } from '../src/city.js';
import { projection } from './cameras.mjs';
const grad = { addColorStop() {} };
const ctx = new Proxy(
  { createLinearGradient: () => grad, measureText: () => ({ width: 239 }) },
  { get: (o, k) => o[k] ?? (() => {}) },
);
global.document = { createElement: () => ({ getContext: () => ctx }) };
const m = new T.MeshBasicMaterial();
const M = { lamps: m, vehicle: m, metal: m, shade: m, chrome: m, site: m };
const grade = streetProfile('russian'),
  F = { rain: true, haze: 0.008 };
let steps = 0,
  gap = 100,
  far = 100,
  drift = 0,
  triangles = 0;
const lamp = new T.Vector3();
for (let sign of [-1, 1]) {
  const g = new T.Scene(),
    stars = [];
  const tick = hillCar(g, M, F, grade, sign);
  const face = blueHour(g, M, F, grade, sign, stars);
  railSection(g, M, grade, sign, 2.48, 374);
  const car = g.getObjectByName('Cable car');
  assert.ok(car);
  const dt = 1 / 60;
  const point = new T.Vector3();
  let prev = carMotion(-dt);
  for (let i = 0; i < carRoute.period * 120; i++) {
    const t = i * dt;
    const state = carMotion(t);
    const { dist, speed } = state;
    const expected = dist * sign;
    const light = tick(t);
    face(360 + 2 * t);
    assert.ok(Math.abs(expected - car.position.z) < 1e-8);
    assert.ok(Math.abs(car.position.x - hillStreet.down) < 0.001);
    assert.ok((Math.abs(dist - prev.dist) * Math.hypot(1, 0.177)) / dt <= carRoute.speed + 0.01);
    assert.ok(Math.abs(speed - prev.speed) / dt < 6.53);
    assert.ok(dist >= carRoute.start - 0.0001 && dist <= carRoute.end + 0.0001);
    const { halfLength, bogie } = tramSize;
    gap = Math.min(gap, dist - halfLength - apron);
    far = Math.min(far, 135 - 3.6 - dist - halfLength);
    for (let z of [bogie - 1.786, bogie + 1.786, -bogie - 1.786, -bogie + 1.786]) {
      point.set(0, 0, z).applyQuaternion(car.quaternion).add(car.position);
      drift = Math.max(drift, Math.abs(point.y - 0.082 - grade(point.z)));
    }
    assert.ok(Math.abs(light.x - hillStreet.down) < 1e-5 && Math.abs(light.z) < dist);
    lamp.copy(light);
    prev = state;
    steps++;
  }
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    for (const attr of Object.values(o.geometry?.attributes ?? {}))
      assert.ok(attr.array.every(Number.isFinite));
    if (o.geometry?.index) triangles += o.geometry.index.count / 3;
  });
  const close = tick(carRoute.arrival);
  for (const name of sign < 0 ? ['street', 'cab', 'operator', 'crossing'] : ['xray', 'deep']) {
    const p = projection(name);
    const bridge = p(bridgeTower.x, bridgeTower.top, sign * hillStreet.bridge);
    const head = p(close.x, close.y, close.z);
    assert.ok(
      bridge.x > 260 && bridge.x < 986 && bridge.y > -42 && bridge.y < 380,
      name + JSON.stringify(bridge),
    );
    assert.ok(head.x > 210 && head.x < 1024 && head.y > 53 && head.y < 616, name + JSON.stringify(head));
  }
}
assert.ok(drift < 0.02, 'wheel drift ' + drift);
assert.ok(gap > 5 && far > 8, 'clearances ' + gap + '/' + far);
console.log(
  steps,
  'hill car poses,',
  triangles / 2,
  'triangles per view. Gap to work area',
  gap.toFixed(2),
  'ft. Cross traffic',
  far.toFixed(2),
  'ft. Maximum grade error',
  (drift * 12).toFixed(3),
  'in.',
);
const { channel, slotOpening, machinery } = await import('../src/cable-channel.js');
const { sectionData } = await import('../src/geology.js');
const { simulation } = await import('../src/simulation.js');
const { Batch } = await import('../src/geometry.js');
const sim = simulation();
for (const seed of [433, 151, 15, 224, 8137]) {
  const S = sim.load(4, { shift: 6, seed, scene: 'russian', rain: seed % 2 === 1 });
  const data = sectionData(S);
  const well = data.pockets.find((p) => p.id === 'cistern'),
    vault = data.pockets.find((p) => p.id === 'vault');
  const slot = slotOpening(vault);
  assert.equal(well.x, hillStreet.circleX);
  assert.equal(slot.x, hillStreet.down);
  assert.ok(vault.x - vault.hw > well.x + well.hw + 0.55);
  assert.ok(slot.x - slot.hw >= vault.x - vault.hw && slot.x + slot.hw <= vault.x + vault.hw);
  assert.ok(slot.d + slot.hh >= vault.d - vault.hh);
  const frame = new T.Group();
  const update = channel(frame, M, new Batch(), new Batch(), new Batch(), vault, data.profile);
  const wheel = frame.getObjectByName('Cable sheave');
  const wire = frame.children.find((o) => o.material?.uniforms?.positionFt);
  const times = [0, carRoute.arrival, carRoute.arrival + 2, carRoute.arrival + carRoute.nearDwell + 1];
  for (let t of times) {
    update(t);
    const z = wheel.rotation.z;
    const u = wire.material.uniforms.positionFt.value;
    update(t + 0.001);
    assert.ok(Math.abs((z - wheel.rotation.z) * machinery.r - carRoute.speed * 0.001) < 1e-5);
    assert.ok(
      Math.abs(((wire.material.uniforms.positionFt.value - u + 1) % 1) - carRoute.speed * 0.001) < 1e-5,
    );
  }
}
console.log(
  'Slot and cistern registered to street. A continuous 9.5 mph rope matches the sheave during both travel and dwell.',
);

for (const fps of [11, 24, 30, 60, 120]) {
  let last = hillSignal(0),
    cues = 0;
  for (let i = 0; i < fps * carRoute.period * 10; i++) {
    const t = i / fps;
    const note = hillSignal(t);
    if (note !== last) {
      assert.equal(note, last + 1);
      const { speed, dist } = carMotion(t);
      assert.ok(dist < carRoute.start + 2.63);
      if (note % 2) assert.equal(Math.abs(speed), 0);
      else assert.ok(speed < 0);
      cues++;
      last = note;
    }
  }
  assert.equal(cues, 20);
}
console.log('Two bell signals per lap synchronized from 11 to 120 fps.');
