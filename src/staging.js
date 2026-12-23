// Rigid transforms used by collision, load accounting, HUD and meshes.
// The truck points down local -Z. Its origin is the center of the bed.
import { mkrng } from './random.js';
import { polar, RIG } from './machine.js';
const { sin, cos, abs } = Math;
export const BED = { halfWidth: 3.55, halfLength: 5.48, floor: 3.615, rim: 6.81 };
export function vehicle(x, z, yaw = 0) {
  return { x, z, yaw, c: cos(yaw), s: sin(yaw) };
}
export function localPoint(body, x, z) {
  const dx = x - body.x,
    dz = z - body.z;
  return { x: dx * body.c - dz * body.s, z: dx * body.s + dz * body.c };
}
export function globalPoint(body, x, z, y = 0) {
  return { x: body.x + x * body.c + z * body.s, z: body.z - x * body.s + z * body.c, y };
}
export function aboveBed(t, p, margin = 0) {
  if (!t || p.y < BED.rim - 0.06) return false;
  const v = localPoint(t, p.x, p.z);
  return abs(v.x) < BED.halfWidth - margin && abs(v.z) < BED.halfLength - margin;
}
// The truck side also determines where there is room to paint the box.
// Its stream is independent of weather, camera and utility placement.
const apronSeed = (seed, shift) => seed ^ Math.imul(shift, 0x4ef462c9) ^ 0x852b43a3;
export const truckSide = (seed, shift) => (mkrng(apronSeed(seed, shift))() < 0.5 ? -1 : 1);
const sideName = (side) => (side < 0 ? 'left' : 'right');

// A bent approach at the far end keeps mirrors on the paving. Reserve
// lane width around both survey stakes and the worker at the far lip.
const outline = [
  [6.07, 4.2],
  [-6.3, 4.2],
  [-10.52, 4.68],
  [-14, 3.74],
];
function clear(body, side, box) {
  for (const sign of [-1, 1])
    for (const [z, w] of outline) {
      const q = globalPoint(body, sign * w, z);
      if (q.x < 5.26 || q.x > 46.74 || q.z < -25.615) return false;
      if (q.z > -14 && (side > 0 ? q.x < 31.982 : q.x > 18.231)) return false;
    }
  const edge = side > 0 ? box.x2 : box.x1;
  for (const z of [-1.54, box.z1 - 0.37, box.z2 + 0.37]) {
    const q = localPoint(body, edge + side * 1.81, z);
    if (abs(q.x) < 4.31 && q.z > -14.2 && q.z < 6.32) return false;
  }
  return true;
}
export function stage(s) {
  const base = s.arm.base;
  const left = vehicle(11.64, 6.44, 0.126);
  const right = vehicle(42.143, -10.184);
  let side = -1,
    truck = left,
    vac = right;
  if (s.base?.endless) {
    side = truckSide(s.seed, s.shift);
    const rng = mkrng(apronSeed(s.seed, s.shift) ^ 0x657648);
    const draw = (a, b) => a + (b - a) * rng();
    // Both fallback bays are inside the swing envelope. Draw fresh
    // angle, reach and wheel station together so the tip can pass the
    // high front shield before coming down over the box.
    if (side > 0) {
      truck = vehicle(38.13, 7.47, -0.203);
      vac = vehicle(10.62, -8, 0);
    }
    for (let i = 0; i < 96; i++) {
      const z = side < 0 ? draw(1.7, 6.12) : draw(4.33, 8.25);
      const reach = side < 0 ? draw(13.56, 14.6) : draw(14.08, 14.6);
      const x = base.x + side * Math.sqrt(reach * reach + RIG.right ** 2 - (z - base.z) ** 2);
      const yaw = side < 0 ? 0.035 + (z - 3.68) * 0.077 + draw(0, 0.105) : draw(-0.324, -0.155);
      const candidate = vehicle(x, z, yaw);
      if (clear(candidate, side, s.box)) {
        truck = candidate;
        break;
      }
    }
    for (let i = 0; i < 96; i++) {
      const x = side < 0 ? draw(38.95, 42.04) : draw(9.86, 11.98);
      const candidate = vehicle(x, draw(-10.2, -4.68), draw(-0.147, 0.147));
      if (clear(candidate, -side, s.box)) {
        vac = candidate;
        break;
      }
    }
  }
  s.truck = truck;
  truck.side = sideName(side);
  truck.target = polar(base, truck.x, truck.z);
  if (s.spec?.tools.includes(2)) {
    s.vacTruck = vac;
    vac.side = sideName(-side);
  }
}

// Inner vehicle edges at an actual street station. The crew can walk
// behind the tailgate but neither a boot nor the cart enters the bed.
export function aisle(s, z) {
  let lo = 15.66,
    hi = 40.48;
  for (const body of [s.truck, s.vacTruck]) {
    if (!body) continue;
    const left = body.side === 'left';
    const x = body.x + ((left ? 4.28 : -4.28) + (z - body.z) * body.s) / body.c;
    const p = localPoint(body, x, z);
    if (p.z < -15.64 || p.z > 7.57) continue;
    if (left) lo = Math.max(lo, x);
    else hi = Math.min(hi, x);
  }
  return { lo, hi };
}
