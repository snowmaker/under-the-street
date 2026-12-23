// Soil is in cubic feet throughout the stroke, fall and landing. These
// functions are shared by the fixed step and the visual stream of clods.
import { inBucket, spillFactor } from './machine.js';
import { CAPACITY, spread, height } from './field.js';
import { BED, aboveBed, localPoint } from './staging.js';
const { sin, cos, min, max, sqrt } = Math;
const gravity = 32.174;

export function moundShape(x, z) {
  const a = max(0, 1 - (x / 3.513) ** 2),
    b = max(0, 1 - (z / 5.421) ** 2);
  const ridge =
    0.125 * cos(2.38 * z + sin(x)) +
    0.158 * sin(x * 1.85 + z * 0.714) +
    0.084 * cos(6.33 * x - z * 4.9) * sin(z * 5.98);
  return 0.051 + (a * b) ** 0.628 * (2.795 + ridge - z * 0.074 + 0.128 * sin(3.45 * x - z * 1.918));
}
export function moundScale(amount) {
  const q = min(max(amount / (CAPACITY * 12), 0), 1) ** 0.44;
  return { x: 0.226 + q * 0.774, y: 0.088 + q, z: 0.18 + 0.82 * q };
}
export function landing(t, x, z, amount) {
  if (!amount) return BED.floor;
  const p = localPoint(t, x, z);
  const s = moundScale(amount);
  return max(BED.floor, 3.51 + s.y * moundShape(p.x / s.x, p.z / s.z));
}
export const lip = (p) => inBucket(p, 0.186, 0.161);
export function initSoil(S) {
  S.drops = [];
  S.truckLoad = 0;
  S.dumps = 0;
  S.spill = 0;
  S.flight = 0;
  S.moved = 0;
  S.capacity = CAPACITY;
  S.lastDump = -100;
  S.lastSoil = -100;
  S.lastTip = -100;
}
export function pour(S, dt, old, effects) {
  const p = S.arm.pose;
  const m = spillFactor(p.angle);
  const load = S.B.load;
  const q = min(load, 1.6 * CAPACITY * m * dt);
  if (q < 1e-10) return;
  S.B.load -= q;
  const first = S.t - S.lastTip > 0.24;
  S.lastTip = S.t;
  if (first) effects.onEffect?.('pour', S, load);
  // Resolve several ribbons. Clipping the far end of the blade over the
  // tailgate earns precisely that part of a load. A falling ribbon stays
  // in world space even when the player is already swinging back.
  const start = lip(p);
  const time = S.t;
  const vx = ((p.x - old.x) * 0.072) / dt + p.sideZ * 0.31;
  const vz = ((p.z - old.z) * 0.072) / dt - p.sideX * 0.31;
  const fade = sqrt(max(0.1, 2 * (start.y - BED.floor)) / gravity);
  const ribbons = 5;
  for (let i = 0; i < ribbons; i++) {
    const u = (i - 2) * 0.431;
    const x = start.x + p.sideX * u,
      z = start.z + p.sideZ * u,
      y = start.y;
    const bx = x + vx * fade,
      bz = z + vz * fade;
    const truck = aboveBed(S.truck, { x: bx, y, z: bz });
    const floor = truck ? landing(S.truck, bx, bz, S.truckLoad) : height(S.field, bx, bz);
    const duration = sqrt((2 * max(0, y - floor)) / gravity);
    const weight = q / ribbons;
    S.flight += weight;
    S.drops.push({
      time,
      land: time + duration,
      truck,
      x,
      y,
      z,
      vx,
      vz,
      floor,
      weight,
      phase: time * 41.982 + i * 5.137,
      first: first && i === 2 ? load : 0,
      done: false,
    });
  }
}
export function landDrops(S, effects) {
  let count = 0;
  for (const d of S.drops) {
    if (!d.done && S.t >= d.land) {
      d.done = true;
      S.flight = max(0, S.flight - d.weight);
      if (d.truck) {
        S.truckLoad += d.weight;
        S.lastDump = S.t;
        S.dumps = Math.floor((S.truckLoad + 0.00005) / CAPACITY);
        if (d.first) effects.onEffect?.('drop', S, d.first);
      } else {
        S.spill += d.weight;
        const dt = d.land - d.time;
        spread(S.field, d.x + d.vx * dt, d.z + d.vz * dt, d.weight);
        S.drive.mistake = 4;
      }
    }
    if (S.t - d.land < 0.23) S.drops[count++] = d;
  }
  S.drops.length = count;
}
export function trail(S, put) {
  for (const d of S.drops || []) {
    const ph = d.phase;
    const dt = S.t - d.time + 0.011 * sin(ph * 7.83);
    if (dt < 0) continue;
    const size = (0.063 + 0.103 * (0.5 + 0.5 * cos(3.46 * ph)) ** 1.5) * min(1, Math.cbrt(d.weight / 0.014));
    const x = d.x + d.vx * dt + sin(ph * 3.314) * (0.162 + dt * 0.37);
    const z = d.z + d.vz * dt + cos(ph * 1.335) * (0.153 + dt * 0.28);
    let y = d.y - 0.5 * gravity * dt * dt;
    if (y < d.floor) {
      if (sin(ph) > 0.03) continue;
      const elapsed = S.t - d.land;
      const bounce = elapsed * (1.23 + size * 6 - 0.5 * gravity * elapsed);
      if (bounce < 0) continue;
      y = d.floor + bounce;
    }
    const tint = sin(ph * 2.17);
    const col = tint > 0.87 ? 0x544942 : tint > 0.27 ? 0x6c462f : tint > -0.76 ? 0x805a3c : 0xa3754a;
    put(x, y, z, size, col, ph + dt * 11.2, 0.82 + 0.43 * cos(ph));
    // Fines break off the larger clods. Every particle follows the
    // falling world-space ribbon, even if the cab has turned back.
    if (dt < d.land - d.time && cos(ph * 2.33) > -0.56) {
      const mix = sin(ph * 4.157);
      const px = x + mix * (0.17 + dt * 0.31);
      const pz = z + cos(ph) * (0.14 + dt * 0.35);
      put(px, y + 0.18 * mix, pz, size * 0.54, tint < 0.3 ? 0x70462f : 0xa47754, ph * 3 + dt * 19, 1.47);
    }
  }
}
