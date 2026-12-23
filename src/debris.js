import { height } from './field.js';
import { trail } from './spoil.js';
import { waterLine } from './floodwater.js';
import * as T from 'three';
import { v, PI, TAU, cos, sin, max, min, clamp, lerp, rgb } from './geometry.js';
import { PX, SURF, CAP, CS, GX, R0, mkrng } from './simulation.js';

// Water thrown from the width of the lip, in feet. Replay against the
// recorded crossing time so low frame rates still show the same arc.
// Each drop is aligned with its ballistic velocity and vanishes on landing.
export function splash(S, level, put) {
  if (!Number.isFinite(level)) return;
  for (const h of S.wakes) {
    const duration = S.t - h.time;
    if (duration > 0.87 || h.strength < 0.18 || Math.abs(level - h.height) > 1.36) continue;
    const wet = (x, z) => height(S.field, x, z) < level;
    const rand = mkrng(S.seed ^ Math.round(h.time * 1000));
    const entry = h.down > 0;
    const energy = h.strength * (entry ? 1 : 0.576);
    const count = 16 + Math.round(energy * 42);
    for (let i = 0; i < count; i++) {
      const dt = duration - rand() * 0.115;
      const side = rand() * 2 - 1;
      const origin = h.x + side * 1.1;
      const speed = (3.24 + rand() * 8.12) * energy;
      const vx = h.vx * 0.18 + side * (1.51 + rand() * 2.9) * energy;
      const vz = (rand() > 0.37 ? 1 : -1) * (0.632 + rand() * 4.84) * energy;
      const z = h.z - 0.43 + rand() * 0.86 + vz * dt;
      const size = 0.014 + rand() * 0.026;
      if (dt <= 0 || !wet(origin, z)) continue;
      const y = h.height + 0.023 + dt * (speed - 16.087 * dt);
      const x = origin + vx * dt;
      if (y < level + 0.01 || (y < 0.018 && !wet(x, z))) continue;
      const vy = speed - 32.174 * dt;
      const stretch = 1 + Math.hypot(vx, vy, vz) * 0.164;
      const color = i % 6 === 2 ? 0xe6bb7d : i % 4 === 0 ? 0xafa387 : 0xdce0d7;
      put(x, y, z, size * energy, color, 0, stretch, vx, vy, vz);
    }
  }
}

// Water displaced by the falling wedges. The burst belongs to each
// physical toe of the slide, including narrow, partly submerged faces.
// Derive the droplets from elapsed time so one slow frame cannot hide it.
export function bankSplash(S, level, put) {
  const slide = S.slump;
  if (!slide?.impacts?.length || !Number.isFinite(level)) return;
  const age = S.t - slide.time;
  if (age < slide.delay || age > 1.39 || level < slide.surface - 0.32) return;
  for (const p of slide.impacts) {
    const t = age - p.delay;
    if (t < 0 || t > 1.04) continue;
    const rnd = mkrng(S.seed ^ Math.round(slide.time * 1000 + p.x * 371.51 + p.z * 573.3));
    const n = Math.min(41, Math.ceil(12 + p.volume * 275));
    for (let i = 0; i < n; i++) {
      const dt = t - rnd() * 0.195;
      const angle = rnd() * TAU;
      const jet = 0.54 + rnd() * 0.96;
      const speed = 0.8 + Math.min(8.3, p.speed) * 0.91;
      const vertical = jet * speed;
      const outward = (1.57 - jet * 0.78) * (0.61 + speed * rnd() * 0.61);
      const vx = cos(angle) * outward,
        vz = sin(angle) * outward;
      const x = p.x + (rnd() - 0.5) * 0.211 + vx * dt;
      const z = p.z + (rnd() - 0.5) * 0.211 + vz * dt;
      const y = level + 0.013 + dt * (vertical - 16.087 * dt);
      const size = (0.016 + rnd() * 0.032) * Math.min(1, p.volume * 9 + 0.25);
      if (dt <= 0 || y < level || y < height(S.field, x, z) + 0.01) continue;
      const vy = vertical - 32.174 * dt;
      const col = i % 3 === 0 ? 0xbd9462 : i % 3 === 1 ? 0xf7dcac : 0xc8e3e5;
      put(x, y, z, size, col, 0, 1 + Math.hypot(vx, vy, vz) * 0.23, vx, vy, vz);
    }
  }
}

// One dynamic instance buffer for clods, chipped asphalt, and the gravity-fed dump.
export function debris(parent, game, M) {
  const object = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), M.chips, 462);
  object.instanceMatrix.setUsage(T.DynamicDrawUsage);
  object.castShadow = false;
  object.frustumCulled = false;
  parent.add(object);
  const marker = new T.Object3D();
  const vertical = v(0, 1, 0),
    velocity = v();
  function put(x, y, z, size, color, a, elongation = 1, vx, vy, vz) {
    if (object.count >= object.instanceMatrix.count) return;
    marker.position.set(x, y, z);
    if (vy != null) marker.quaternion.setFromUnitVectors(vertical, velocity.set(vx, vy, vz).normalize());
    else marker.rotation.set(a, a * 0.56, a * 2);
    marker.scale.set(size, size * elongation, size * 1.26);
    marker.updateMatrix();
    object.setMatrixAt(object.count, marker.matrix);
    object.setColorAt(object.count++, rgb(color));
  }
  function update() {
    object.count = 0;
    const S = game.state;
    for (const p of game.particles) {
      if (p.y < height(S.field, p.x, p.z) - 0.013) continue;
      put(p.x, p.y, p.z, p.size * min(1, p.l * 9.2), p.c, p.l * 9.342 + p.vx, p.aspect);
    }
    trail(S, put);
    const level = (SURF - waterLine(game)) / PX;
    if (S.wakes.length) splash(S, level, put);
    if (S.slump) bankSplash(S, level, put);
    object.visible = object.count > 0;
    if (object.count) {
      object.instanceMatrix.needsUpdate = true;
      object.instanceColor.needsUpdate = true;
    }
  }
  return { update };
}
