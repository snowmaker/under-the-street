import assert from 'node:assert/strict';
import * as T from 'three';
import { DT, mkrng } from '../src/simulation.js';
import { createDrive, mix, keySet, actionKey, actionFor, AXES, deadZone } from '../src/controls.js';
import {
  LIMITS,
  forward,
  machine,
  polar,
  fromHouse,
  contactClass,
  distance,
  angles,
} from '../src/machine.js';
import { FLAT, inverse } from '../src/junior.js';
import { drive, mount, switchDrive } from '../src/pilot.js';
import { excavator } from '../src/rig.js';

const pair = (a, b, eps = 1e-6, why = '') => assert.ok(Math.abs(a - b) < eps, why + ' ' + a + ' != ' + b);
const close = (p, q) => pair(distance(p, q), 0, 1e-5, 'pose');
const base = { x: 24.2, z: 12.25 };
const rng = mkrng(1974);
const body = new T.Scene();
const mat = new T.MeshStandardMaterial({ vertexColors: true });
const state = { scene: { rain: false }, B: { load: 0 } };
mount(state);
const r = excavator(body, { state }, { solid: mat, chrome: mat, metal: mat, lamps: mat });
let worst = 0;
for (let i = 0; i < 700; i++) {
  const a = {};
  for (const k in LIMITS) {
    const [lo, hi] = LIMITS[k];
    a[k] = lo + (hi - lo) * rng();
  }
  const arm = (state.arm = machine(base, a));
  const p = arm.pose;
  const angles = inverse(p.fore, p.y, p.angle, p.yaw);
  close(p, forward(arm, angles));
  const az = polar(base, p.x, p.z);
  close(p, fromHouse(base, az.yaw, az.fore, p.y));
  const tip = r.update();
  body.updateMatrixWorld();
  const hinge = r.boom.localToWorld(new T.Vector3());
  const elbow = r.stick.localToWorld(new T.Vector3());
  const wrist = r.stick.localToWorld(new T.Vector3(13.9, 0, 0));
  const pin = r.scoop.g.localToWorld(new T.Vector3(1, 2.29, 0));
  const actual = r.scoop.g.localToWorld(new T.Vector3());
  const error = wrist.distanceTo(pin);
  close(elbow, r.boom.localToWorld(new T.Vector3(15.1, 0, 0)));
  close(p.hinge, hinge);
  close(p.elbow, elbow);
  close(p.wrist, wrist);
  close(p, actual);
  close(tip, actual);
  worst = Math.max(worst, error);
}
assert.ok(worst < 0.00001);
console.log('700 random articulated poses. Maximum wrist error in feet', worst);
for (const [mode, pattern] of [
  ['pro', 'ISO'],
  ['pro', 'SAE'],
  ['junior', 'ISO'],
]) {
  const d = createDrive(mode, pattern);
  for (const k of AXES)
    for (const sign of [-1, 1]) {
      const code = actionKey(d, k, sign);
      assert.equal(actionFor(d, code).sign, sign);
      assert.equal(actionFor(d, code).axis, k);
      d.axes.fill(0);
      d.keys = keySet([code]);
      const cmd = mix(d, DT);
      assert.equal(Math.sign(cmd[k]), sign);
      for (const axis of AXES.filter((a) => a !== k)) pair(cmd[axis], 0);
    }
}
for (const [mode, pattern, mapping] of [
  ['pro', 'ISO', ['bucket', 'bucket', 'boom', 'boom']],
  ['pro', 'SAE', ['bucket', 'bucket', 'stick', 'stick']],
  ['junior', 'ISO', ['swing', 'swing', 'boom', 'boom']],
]) {
  const d = createDrive(mode, pattern);
  for (let j = 0; j < 4; j++)
    assert.equal(actionFor(d, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][j]).axis, mapping[j]);
}
// Check direction independently of the prompt table, including both
// patterns and the arrow keys. A physical Pro lever still pulls to lift.
for (const [mode, pattern, up, down, axis] of [
  ['pro', 'ISO', ['I', 'ArrowUp'], ['K', 'ArrowDown'], 3],
  ['pro', 'SAE', ['W'], ['S'], 1],
  ['junior', 'ISO', ['I', 'ArrowUp'], ['K', 'ArrowDown'], 3],
  ['junior', 'SAE', ['I', 'ArrowUp'], ['K', 'ArrowDown'], 3],
]) {
  for (const [keys, sign] of [
    [up, 1],
    [down, -1],
  ]) {
    for (const key of keys) {
      const d = createDrive(mode, pattern);
      d.keys = keySet(key);
      const command = mix(d, DT);
      assert.equal(Math.sign(command.boom), sign, [mode, pattern, key].join(' '));
      assert.equal(Math.abs(command.stick), 0);
      assert.equal(actionKey(d, 'boom', sign), key.startsWith('Arrow') ? key : 'Key' + key);
    }
    const pad = createDrive(mode, pattern);
    pad.analog[axis] = mode === 'pro' ? sign : -sign;
    assert.equal(mix(pad, DT).boom, sign);
  }
}
for (const v of [0, 0.04, 0.119, -0.12]) assert.equal(deadZone(v), 0);
for (const v of [-1, 1]) assert.equal(deadZone(v), v);
for (const [v, kind] of [
  [1.599, 'touch'],
  [1.6, 'scrape'],
  [3.599, 'scrape'],
  [3.6, 'crack'],
])
  assert.equal(contactClass(createDrive(), v), kind);

function move(S, keys, frames, coast = 0) {
  const before = S.arm.pose;
  let released,
    peak = 0;
  for (let i = 0; i < frames + coast; i++) {
    S.drive.keys = keySet(i < frames ? keys : []);
    drive(S, DT, {});
    peak = Math.max(peak, S.speed);
    if (i === frames - 1) released = S.arm.pose;
    for (const k of AXES) {
      const j = S.arm.joints[k];
      assert.ok(j.a >= j.lo - 1e-6 && j.a <= j.hi + 1e-6);
      assert.ok(Math.abs(j.v) <= j.max + 1e-5);
    }
  }
  const p = S.arm.pose;
  return { peak, dist: distance(p, before), drift: distance(p, released), p };
}
function air(mode = 'pro', rain = false) {
  const S = { scene: { rain }, B: { load: 0 }, t: 0 };
  mount(S, { pilot: mode });
  return S;
}
const tap = move(air(), 'D', 6, 130);
const fine = move(air(), 'Shift D', 6, 130);
const long = move(air(), 'D', 60, 130);
const rain = move(air('pro', true), 'D', 60, 130);
assert.ok(tap.dist < 0.55 && tap.dist > 0.08);
assert.ok(fine.dist < tap.dist * 0.25 && fine.dist > 0.01);
assert.ok(long.peak > 5 && long.drift > 1.15);
assert.ok(rain.drift > long.drift);
console.log('Swing in feet', {
  tap: tap.dist,
  fine: fine.dist,
  hold: long.dist,
  dryCoast: long.drift,
  wetCoast: rain.drift,
});
const kid = air('junior');
kid.arm = machine(base, inverse(10.5, 1.75, FLAT));
const up = move(kid, 'I', 42, 65).p;
pair(up.fore, 10.5, 0.001);
const out = move(kid, 'W', 54, 65).p;
pair(up.y, out.y, 0.002);
const down = move(kid, 'K', 80, 65).p;
pair(out.fore, down.fore, 0.002);
assert.ok(down.y < 0);
kid.B.load = kid.capacity;
const full = move(kid, 'Space', 94, 53).p;
assert.ok(full.angle < -2.65 && full.fore < down.fore);
const high = move(kid, 'I', 185, 56).p;
const over = move(kid, 'A', 168, 56).p;
pair(high.y, over.y, 0.003);
const dump = move(kid, 'E', 126, 0).p;
assert.ok(dump.angle < -0.7 && dump.angle > -0.95);
const old = angles(kid.arm);
switchDrive(kid, 'pro', 'SAE');
assert.deepEqual(old, angles(kid.arm));
console.log(
  'ISO, SAE, arrow aliases, analog dead zone, rate limits, Junior leveling, scoop and swing passed.',
);

import { press, release, sampleDone, neutral } from '../src/controls.js';
const d = createDrive();
for (const code of ['ShiftLeft', 'KeyD']) press(d, code);
for (const code of ['ShiftLeft', 'KeyD']) release(d, code);
for (let i = 0; i < 2; i++) {
  assert.ok(mix(d, DT).swing < 0);
  assert.equal(d.fine, true);
  sampleDone(d);
}
assert.deepEqual(d.keys, {});
press(d, 'ShiftLeft');
press(d, 'ShiftRight');
release(d, 'ShiftRight');
sampleDone(d);
sampleDone(d);
assert.deepEqual(d.keys, { Shift: true });
neutral(d);
pair(mix(d, DT).swing, 0);
assert.equal(d.fine, false);
