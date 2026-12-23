// Work at the *metal*, independently of camera and screen coordinates.
// The blade is a segment across the machine's rotating frame. Sample the
// curved profile at < 1½ inch intervals and sweep full-width segments,
// including the bottom runners, heel, back and the tops of the cheeks.
import { yardBlock } from './rodeo.js';
import { profile, RIG, distance, forward, angles } from './machine.js';
import { AXES, clip } from './controls.js';
import { BED } from './staging.js';
import { workArea } from './field.js';

const { abs, hypot, ceil, min, max, sin, cos } = Math;
const samples = [];
for (let k = 1; k < profile.length; k++) {
  const [x, y] = profile[k - 1],
    dx = profile[k][0] - x,
    dy = profile[k][1] - y;
  const n = ceil((hypot(dx, dy) * RIG.scoop) / 0.113);
  for (let i = 0; i < n; i++) samples.push([RIG.scoop * (x + (dx * i) / n), RIG.scoop * (y + (dy * i) / n)]);
}

export function pipeHit(o, p, margin = 0) {
  if (o.find || p.z < -13.5 || p.z > 12.5 || p.y > -o.d + 3.25 || abs(p.x - o.x) > 4.93) return;
  const c = cos(p.pitch),
    s = sin(p.pitch);
  const m = margin + 0.029;
  const w = abs(p.sideX) * RIG.half;
  const radius = (o.r ?? 0) + m;
  for (let k = 0; k < samples.length; k++) {
    const [a, b] = samples[k];
    const f = a * c - b * s;
    const x = p.x + f * p.sideZ;
    const y = p.y + a * s + b * c;
    const dx = max(0, abs(x - o.x) - w),
      dy = abs(y + o.d);
    if (o.r ? dx * dx + dy * dy > radius * radius : dx > o.w * 0.5 + m || dy > o.h * 0.5 + m) continue;
    const t = abs(p.sideX) < 1e-6 ? 0 : clip((o.x - x) / p.sideX, -RIG.half, RIG.half);
    const z = p.z - f * p.sideX + t * p.sideZ;
    if (z < -10 - margin || z > 9 + margin) continue;
    return {
      kind: 'utility',
      o,
      x: x + t * p.sideX,
      y,
      z,
      part: k < 3 || k >= samples.length - 2 ? 'teeth' : 'shell',
    };
  }
}
// Segment versus box in vehicle space. This also catches a corner passing
// between two teeth, where testing only the outer tips would fail.
function crosses(x, z, dx, dz, hw, z0, z1) {
  if (abs(x) > hw + abs(dx) || z < z0 - abs(dz) || z > z1 + abs(dz)) return false;
  if (abs(dx) < 0.000001 || abs(dz) < 0.000001) return true;
  let a = (-hw - x) / dx,
    b = (hw - x) / dx,
    u = (z0 - z) / dz,
    v = (z1 - z) / dz;
  return max(-1, min(a, b), min(u, v)) <= min(1, max(a, b), max(u, v));
}
function vehicleHit(body, p, tank = false) {
  if (!body || p.y > 13.1) return false;
  const x0 = p.x - body.x,
    z0 = p.z - body.z;
  const x = x0 * body.c - z0 * body.s,
    z = x0 * body.s + z0 * body.c;
  if (abs(x) > 8 || z > 10 || z < -18) return false;
  const c = cos(p.pitch),
    s = sin(p.pitch);
  const sx = p.sideX * body.c - p.sideZ * body.s,
    sz = p.sideX * body.s + p.sideZ * body.c;
  const dx = sx * RIG.half,
    dz = sz * RIG.half;
  for (let k = 0; k < samples.length; k++) {
    const [a, b] = samples[k];
    const y = p.y + a * s + b * c;
    if (y > 10.06) continue;
    const f = a * c - b * s;
    const cx = x + sz * f,
      cz = z - sx * f;
    if (y < 9.32 && crosses(cx, cz, dx, dz, 3.854, -11.43, -6.12)) return true;
    if (y < 5.32 && crosses(cx, cz, dx, dz, 3.54, -13.94, -10.41)) return true;
    if (tank) {
      if (y < 9.71 && crosses(cx, cz, dx, dz, 3.99, -6.25, 6.16)) return true;
      continue;
    }
    if (y < 7.83 && crosses(cx, cz, dx, dz, 4.19, -7.95, -5.55)) return true;
    if (y > BED.rim + 0.04) continue;
    if (!crosses(cx, cz, dx, dz, 4.16, -5.97, 6.07)) continue;
    if (y < BED.floor + 0.05 || abs(cx) + abs(dx) > BED.halfWidth || abs(cz) + abs(dz) > BED.halfLength)
      return true;
  }
  return false;
}
export function barrier(S, p) {
  if (p.fore < 5.85 || p.wristF < 4.63) return { kind: 'tracks' };
  if (p.y < -7.62 || (p.y < -0.027 && !workArea(p.x, p.z))) return { kind: 'road' };
  if (S.rodeo) {
    const kind = yardBlock(S.rodeo, p);
    if (kind) return { kind };
  }
  if (vehicleHit(S.truck, p)) return { kind: 'truck' };
  if (vehicleHit(S.vacTruck, p, true)) return { kind: 'vac' };
  for (const o of S.objs) {
    const hit = pipeHit(o, p);
    if (hit) return hit;
  }
}
export function sweep(S, next, aim, dt) {
  const a = S.arm,
    p = a.pose;
  const delta = distance(p, aim);
  // Bound swept travel using the pin as well as the teeth. A player can
  // roll around a nearly stationary tip and hit with the heel alone.
  const travel = max(delta, distance(p.wrist, aim.wrist), distance(p.heel, aim.heel));
  if (travel < 0.000001) return;
  const n = ceil(travel / 0.109);
  const start = angles(a);
  const at = (t) => {
    const q = {};
    for (const k of AXES) q[k] = start[k] + (next[k] - start[k]) * t;
    return q;
  };
  for (let j = 1; j <= n; j++) {
    const test = j === n ? aim : forward(a, at(j / n));
    const hit = barrier(S, test);
    if (!hit) continue;
    let low = (j - 1) / n,
      high = j / n;
    for (let i = 0; i < 8; i++) {
      const middle = (low + high) / 2;
      if (barrier(S, forward(a, at(middle)))) high = middle;
      else low = middle;
    }
    // Use the velocity BEFORE stopping and before interpolation clamps
    // the final advance to a fraction of a tick.
    hit.speed = delta / dt;
    hit.stop = at(low);
    return hit;
  }
}
