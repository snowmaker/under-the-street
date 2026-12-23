// Reactions are visual only. They use the point and pre-stop velocity
// recorded by the fixed-tick simulation, never an undetected utility.
import { release } from './plume.js';
import * as T from 'three';
import { Batch, v, group, sin, cos, clamp, tint, lerp, PI, TAU, HALF, max, min } from './geometry.js';
import { mkrng, PX } from './simulation.js';

export function faceOf(o) {
  const a = o.scar?.angle || 0;
  const radius = o.r ?? o.h * 0.5;
  const normal = v(sin(a), cos(a), 0);
  const center = v(o.x, -o.d, 0).addScaledVector(normal, radius);
  return { center, normal, radius, angle: a };
}
function tornMetal(parent, M, o, broken) {
  const { center, radius: r, angle } = faceOf(o);
  const b = new Batch(),
    edge = new Batch(),
    dust = new Batch();
  const rand = mkrng((o.x * 4328) | 0);
  const source = (theta, z, dr = 0) => {
    if (o.shape === 'duct') return v(o.x + theta * r, center.y + dr, z);
    return v(o.x + (r + dr) * sin(theta + angle), -o.d + (r + dr) * cos(theta + angle), z);
  };
  // The scoring and the lifted halves of the break wrap the actual
  // cylindrical surface, rather than floating decals above the ground.
  const n = 14;
  const label = broken ? 0x191315 : 0x50443a;
  const width = broken ? 1.181 : 0.841;
  const points = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      theta = (2 * u - 1) * width;
    const z = 0.573 + 0.25 * theta + 0.127 * (rand() - 0.5) + 0.033 * cos(theta * 11);
    const w = sin(PI * u) * (0.076 * rand() + (broken ? 0.113 : 0.021));
    points.push({ theta, z, w });
  }
  for (let i = 0; i < n; i++) {
    const a = points[i],
      d = points[i + 1];
    const at = (q, s, h, j = 0) => source(q.theta, q.z + s * (q.w + j), h);
    dust.face(at(a, -1, 0.027), at(a, 1, 0.027), at(d, 1, 0.027), at(d, -1, 0.027), label);
    for (let s of [-1, 1]) {
      const h = broken ? 0.018 + rand() * 0.132 : 0.012;
      const c = tint(broken ? 0x79654c : 0xaaa18b, 0.57 + 0.43 * rand());
      b.face(at(a, s, h), at(a, s, 0.012, 0.156), at(d, s, 0.012, 0.156), at(d, s, h), c);
      edge.line(
        at(a, s, h + 0.011),
        at(d, s, h + 0.011),
        broken ? 0.031 : 0.022,
        tint(0xffd8a6, 0.67 + rand() * 0.28),
        5,
      );
    }
  }
  for (let i = 0; i < (broken ? 21 : 8); i++) {
    const theta = (rand() - 0.5) * 1.421,
      z = (broken ? 0.463 : 0.092) + rand() * 0.644;
    b.line(
      source(theta, z, 0.027),
      source(theta + 0.12 + rand() * 0.12, z + 0.174, 0.031),
      0.013 + rand() * 0.029,
      tint(rand() < 0.31 ? 0x18191a : 0xc6b195, rand() * 0.7 + 0.3),
      5,
      0.009,
    );
  }
  if (o.id === 'fiber' && broken) {
    for (let j = 0; j < 16; j++) {
      const a = (j - 8) * 0.156;
      b.cable(
        [
          source(a, 0.526),
          source(a, 0.73, 0.243),
          source(a * 1.514, 1.076, 0.172),
          source(a * 1.52, 1.25, 0.042),
        ],
        0.021,
        [0x439cae, 0xf89732, 0xa7b798, 0x8d281e][j % 4],
        5,
        5,
      );
    }
  }
  const part = group(parent);
  part.name = broken ? 'Torn coupling' : 'Scuff';
  b.finish(part, M.vehicle, false, false);
  edge.finish(part, M.metal, false, false);
  dust.finish(part, M.site, false, false);
  return part;
}

export function impacts(parent, game, M, reduce = false) {
  const g = group(parent),
    formed = new Map();
  function update() {
    const S = game.state;
    for (const o of S.objs) {
      if (!o.scar || !o.exposed) continue;
      const broken = !!o.hit,
        old = formed.get(o);
      if (!old || old.broken !== broken) {
        if (old) old.part.visible = false;
        const part = tornMetal(g, M, o, broken);
        part.position.z = (o.scar.z ?? 0.573) - 0.573;
        formed.set(o, { part, broken, fx: broken ? release(part, M, game, o, faceOf(o), reduce) : null });
      }
      formed.get(o).fx?.update();
    }
  }
  return { g, update, formed };
}

// A damped jolt is applied to the rendered lens only. The pointer ray, IK,
// grade and recorded camera remain fixed, even on a low-frame-rate phone.
const rest = new T.Quaternion(),
  kick = new T.Euler(),
  offset = new T.Quaternion();
export function recoil(camera, S, reduce = false) {
  if (!S.shake || reduce) return;
  rest.copy(camera.quaternion);
  const k = S.shake;
  kick.set(0.011 * k * sin(78 * S.t), 0.0068 * k * sin(111 * S.t + 2.13), 0.016 * k * cos(83 * S.t));
  camera.quaternion.multiply(offset.setFromEuler(kick));
  camera.updateMatrixWorld();
  return () => {
    camera.quaternion.copy(rest);
    camera.updateMatrixWorld();
  };
}
