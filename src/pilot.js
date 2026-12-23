import { prepRodeo, rodeoPose } from './rodeo.js';
import { createDrive, mix, changePilot, JUNIOR } from './controls.js';
import { machine, distance, forward, jointRates, candidate, commit, zeros, REST } from './machine.js';
import { stage } from './staging.js';
import { pipeHit, sweep } from './collision.js';
import { CAPACITY, cut } from './field.js';
import { initSoil, pour } from './spoil.js';
import { assisted, beginAssist, inverse, FLAT } from './junior.js';

// v1's crew animation and archive cameras use 20 units per foot. This
// projection is output only. No target or collision lives in this plane.
export function publishPose(S, old, dt) {
  const p = S.arm.pose;
  const v = old ? distance(p, old) / dt : 0;
  S.speed = v;
  S.lastSpeed = v * 20;
  S.tip = p;
  S.joints = S.arm.joints;
  S.pilot = S.drive.mode;
  S.pattern = S.drive.pattern;
  Object.assign(S.B, {
    x: p.x * 20,
    y: 150 - p.y * 20 - 14,
    z: p.z * 20,
    pitch: p.pitch,
    vx: old ? ((p.x - old.x) * 20) / dt : 0,
    vy: old ? ((old.y - p.y) * 20) / dt : 0,
  });
}
export function mount(S, opts = {}) {
  S.drive = createDrive(opts.pilot ?? opts.mode, opts.pattern);
  // Start the touch exercise with the teeth pointing into the ground.
  // The operator can feather just the boom to approach the painted line.
  const initial =
    S.base?.kind === 'rodeo'
      ? rodeoPose(S.base.id)
      : S.drive.mode === JUNIOR
        ? inverse(10.5, 1.75, FLAT)
        : S.base?.id === 'feel'
          ? inverse(11.57, 1.78, -1.458)
          : REST;
  S.arm = machine({ x: 24.2, z: 12.25 }, initial);
  initSoil(S);
  stage(S);
  publishPose(S);
  if (S.base?.kind === 'rodeo') prepRodeo(S);
}
export function switchDrive(S, mode, pattern) {
  changePilot(S.drive, mode, pattern);
  zeros(S.arm);
  beginAssist(S.arm);
  S.arm.assist.grip = S.B.load > 0.0001 || !!S.rodeo?.held;
  publishPose(S);
}
function relief(S, effects, why) {
  const a = S.arm;
  if (a.block !== why && (a.blockedAt == null || S.t - a.blockedAt > 0.35)) {
    effects.onEffect?.('limit', S);
    a.blockedAt = S.t;
  }
  a.block = why;
  zeros(a);
  if (a.assist) a.assist.raise = a.assist.slew = a.assist.reach = a.assist.roll = 0;
  S.drive.mistake = 3;
}
function gauge(S, speed, hit) {
  const a = S.arm;
  if (hit) {
    a.peak = speed;
    a.impactTime = S.t;
    a.peakTo = S.t + 2.2;
  } else if (S.t - a.impactTime > 2.2) {
    if (speed > a.peak || S.t >= a.peakTo || !a.peakTo) {
      a.peak = speed;
      a.peakTo = S.t + 0.79;
    }
  }
  S.peak = a.peak;
}
// The committed pose and the depth grid advance on the same tick. A stop
// only consumes the travel available above the ground or up to the metal.
// A full cutting edge may always curl or lift out, even with a high bank
// on one side. It cannot continue lowering through untouched material.
export function drive(S, dt, effects = {}, hooks = {}) {
  const d = S.drive;
  const cmd = mix(d, dt);
  const a = S.arm,
    p = a.pose;
  const rain = !!S.scene.rain,
    weight = S.rodeo?.held
      ? S.rodeo.id === 'tires'
        ? 0.125
        : 0.022
      : (S.B.load / CAPACITY) * (rain ? 1.4 : 1);
  const cutting = S.t - S.lastSoil < 0.14 && p.y <= 0.13;
  const drag = cutting ? (rain ? 0.669 : 0.747) : 1;
  hooks.guide?.(cmd);
  let next;
  if (d.mode === JUNIOR) next = assisted(a, d, cmd, dt, weight, drag, rain);
  else {
    jointRates(a, d, cmd, dt, weight, drag, rain);
    next = candidate(a, dt);
  }
  next = hooks.stop?.(next) ?? next;
  let aim = forward(a, next);
  const f = S.field;
  let hit;
  if (f) {
    if (a.bound && !pipeHit(a.bound, p, 0.139)) a.bound = null;
    const room = Math.max(0, CAPACITY - S.B.load);
    const curling =
      next.bucket < a.joints.bucket.a - 0.000001 &&
      aim.angle < p.angle - 1e-5 &&
      Math.abs(aim.yaw - p.yaw) < 0.0005;
    const lifting = aim.y > p.y + 0.00001;
    const bite = distance(p, aim) > 0.000002 && aim.y < f.highest + 2.91;
    if (
      bite &&
      room < 0.000001 &&
      !lifting &&
      !(curling && aim.y > p.y - 0.004) &&
      cut(f, aim, 1, true) > 0.00002
    ) {
      relief(S, effects, 'full');
      gauge(S, 0);
      publishPose(S, p, dt);
      pour(S, dt, p, effects);
      return;
    }
    hit = sweep(S, next, aim, dt);
    if (hit) {
      next = hit.stop;
      aim = forward(a, next);
      relief(S, effects, hit.kind);
    } else if (distance(p, aim) > 0.00001 || !d.active) a.block = '';
    if (!S.rodeo && bite && room > 1e-6 && (!lifting || curling)) {
      // Recutting a shallow trench or a backfilled spot is a dirt sound.
      const openedBefore = f.opened;
      const taken = cut(f, aim, room);
      if (taken > 0.000001) {
        S.B.load = Math.min(CAPACITY, S.B.load + taken);
        S.moved += taken;
        S.lastSoil = S.t;
        if (S.B.load >= CAPACITY - 1e-6 && S.t - (S.lastFull ?? -5) > 1.25) {
          S.lastFull = S.t;
          effects.onEffect?.('full', S);
        }
        hooks.soil?.(aim, taken);
        effects.onEffect?.('cut', S, taken, f.opened - openedBefore);
      }
    }
  }
  commit(a, next, aim, dt, () => effects.onEffect?.('limit', S));
  publishPose(S, p, dt);
  const strike = hit?.o && a.bound !== hit.o;
  gauge(S, strike ? hit.speed : S.speed, strike);
  if (strike) {
    a.bound = hit.o;
    hooks.contact?.(hit);
  }
  if (f) pour(S, dt, p, effects);
}
