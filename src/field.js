// All spatial and volume quantities are in feet and cubic feet. The grid
// origin is a corner. A new shift owns a fresh, bounded chunk of pavement.
// A cell is 3¾″ (9.525 cm). There is room to tip spoil behind the tracks.
import { RIG, profile } from './machine.js';
import { clip } from './controls.js';

const { min, max, abs, sqrt, floor, ceil } = Math;
export const CELL = 5 / 16,
  AREA = CELL * CELL,
  CAPACITY = 0.11 / 0.3048 ** 3,
  X0 = 2.5,
  Z0 = -11.25,
  NX = 144,
  NZ = 148,
  X1 = X0 + CELL * NX,
  Z1 = Z0 + CELL * NZ;
export const TOL = 0.22;
export const BUCKET = 1,
  WAND = 2,
  SPOIL = 3,
  SLUMP = 4,
  PREP = 5;
export const cellX = (i) => X0 + ((i % NX) + 0.5) * CELL;
export const cellZ = (i) => Z0 + (floor(i / NX) + 0.5) * CELL;
export const column = (x) => floor((x - X0) / CELL);
export const row = (z) => floor((z - Z0) / CELL);
export function indexAt(x, z) {
  const c = column(x),
    r = row(z);
  return c < 0 || c >= NX || r < 0 || r >= NZ ? -1 : r * NX + c;
}
export const height = (f, x, z) => f.h[indexAt(x, z)] ?? 0;
export const insideBox = (b, x, z) => b && x >= b.x1 && x < b.x2 && z >= b.z1 && z < b.z2;
export const workArea = (x, z) => x > 15.66 && x < 40.48 && z > -9.18 && z < 7.74;

export function crown(o, x) {
  const d = abs(x - o.x);
  if (o.find || d > (o.r || o.w / 2)) return -Infinity;
  return -o.d + (o.r ? sqrt(max(0, o.r * o.r - d * d)) : o.h * 0.5);
}
export function field(box, objs = []) {
  const n = NX * NZ;
  const f = {
    box,
    objs,
    h: new Float32Array(n),
    by: new Uint8Array(n),
    cut: new Uint8Array(n),
    rake: new Float32Array(n),
    tops: new Float32Array(NX).fill(-Infinity),
    targets: [],
    changed: [],
    rows: new Uint32Array(NZ),
    stamp: new Uint32Array(n),
    revision: 0,
    opened: 0,
    deepest: 0,
    highest: 0,
    last: 0,
    net: 0,
    initialNet: 0,
    first: NZ,
    end: 0,
    report: null,
  };
  // A utility occupies grade area only where it physically intersects
  // the specified cut. All other cells, including unbroken asphalt, count.
  for (let c = 0; c < NX; c++) {
    const x = cellX(c);
    for (const o of objs) f.tops[c] = max(f.tops[c], crown(o, x));
    if (!box || x < box.x1 || x >= box.x2 || f.tops[c] > -box.grade) continue;
    for (let r = max(0, row(box.z1)); r <= min(NZ - 1, row(box.z2)); r++) {
      const i = r * NX + c;
      if (insideBox(box, x, cellZ(i))) f.targets.push(i);
    }
  }
  return f;
}

export function setHeight(f, i, value, by, rake = 0) {
  if (i < 0 || i >= f.h.length || !Number.isFinite(value)) return 0;
  const y = Math.fround(value),
    previous = f.h[i];
  if (y === previous) return 0;
  const r = floor(i / NX);
  if (!f.by[i]) f.changed.push(i);
  f.by[i] = by;
  if (!f.cut[i] && y < -0.001) {
    f.cut[i] = 1;
    f.opened++;
  }
  f.rake[i] = rake;
  f.h[i] = y;
  f.stamp[i] = f.rows[r] = ++f.revision;
  f.first = min(f.first, r);
  f.end = max(f.end, r + 1);
  f.deepest = min(f.deepest, y);
  f.highest = max(f.highest, y);
  f.net += (y - previous) * AREA;
  return (previous - y) * AREA;
}
export function soilVolume(f) {
  let v = 0;
  for (const y of f.h) v += y;
  return v * AREA;
}

const ids = new Uint16Array(1024);
const change = new Float64Array(1024);
const lateral = new Float64Array(1024);
// Find the low edge of the projected bucket above each grid center.
// At a steep entry the heel can contact the road before the teeth. The
// underside follows the same pin and wear runners as the pipe collider.
const fwd = new Float64Array(profile.length),
  vertical = new Float64Array(profile.length);
function bladeHeight(fore) {
  let y = Infinity;
  if (fore > -0.17 && fore < 0.776) y = vertical[0] + 0.074 * max(0, fore);
  for (let k = 1; k < fwd.length; k++) {
    const x = fwd[k - 1],
      z = fwd[k];
    if (fore < min(x, z) || fore > max(x, z) || abs(x - z) < 1e-7) continue;
    y = min(y, vertical[k - 1] + ((fore - x) / (z - x)) * (vertical[k] - vertical[k - 1]));
  }
  return y;
}
export function cut(f, p, room, probe = false) {
  if (room <= 0 || p.y > f.highest + 2.92) return 0;
  const s = Math.sin(p.pitch),
    c = Math.cos(p.pitch);
  let bottom = p.y,
    near = -0.17,
    far = 0.776;
  for (let k = 0; k < profile.length; k++) {
    const [u, v] = profile[k];
    const x = (fwd[k] = RIG.scoop * (u * c - v * s)),
      y = (vertical[k] = p.y + RIG.scoop * (u * s + v * c));
    near = min(near, x);
    far = max(far, x);
    bottom = min(bottom, y);
  }
  if (bottom >= f.highest) return 0;
  // Project the rotated footprint onto X and Z once. At rest the
  // loaded blade need only check around sixty of the 21k grid cells.
  const sx = p.sideX,
    sz = p.sideZ;
  const loX = max(0, column(p.x + min(near * sz, far * sz) - abs(sx) * RIG.half));
  const hiX = min(NX - 1, column(p.x + max(near * sz, far * sz) + abs(sx) * RIG.half));
  const loZ = max(0, row(p.z + min(-near * sx, -far * sx) - abs(sz) * RIG.half));
  const hiZ = min(NZ - 1, row(p.z + max(-near * sx, -far * sx) + abs(sz) * RIG.half));
  let count = 0,
    volume = 0;
  for (let r = loZ; r <= hiZ; r++) {
    const z = Z0 + (r + 0.5) * CELL,
      dz = z - p.z;
    for (let c = loX; c <= hiX; c++) {
      const x = X0 + (c + 0.5) * CELL,
        dx = x - p.x;
      const lat = dx * sx + dz * sz,
        fore = dx * sz - dz * sx;
      if (abs(lat) > RIG.half || fore > far || fore < near) continue;
      const i = r * NX + c,
        ground = f.h[i];
      if (ground < bottom) continue;
      const legal = workArea(x, z);
      if (ground <= 0 && !legal) continue;
      const to = max(bladeHeight(fore), f.tops[c], legal ? -7.8 : 0);
      const delta = ground - to;
      if (delta <= 0.000002) continue;
      ids[count] = i;
      change[count] = delta;
      lateral[count++] = lat;
      volume += delta * AREA;
    }
  }
  // Distribute the last fraction evenly across the width, independent
  // of whether we approached from the left or right side of the street.
  if (probe || !count) return volume;
  const fraction = min(1, room / volume);
  let removed = 0;
  for (let j = 0; j < count; j++) {
    const i = ids[j];
    removed += setHeight(f, i, f.h[i] - change[j] * fraction, BUCKET, lateral[j]);
  }
  return removed;
}

// Spread across the ground the teeth actually passed over. Bias toward
// low cells so that pouring back into a trench fills it and repeated
// misses at one point form a wider pile with a sloping shoulder.
export function spread(f, x, z, amount) {
  if (amount <= 0) return 0;
  x = clip(x, X0 + 0.01, X1 - 0.01);
  z = clip(z, Z0 + 0.01, Z1 - 0.01);
  const middle = height(f, x, z);
  const radius = clip(1.49 + 0.34 * middle, 1.017, 4.5);
  const cx = column(x),
    cz = row(z),
    n = ceil(radius / CELL);
  let count = 0,
    sum = 0;
  for (let r = max(0, cz - n); r <= min(NZ - 1, cz + n); r++) {
    for (let c = max(0, cx - n); c <= min(NX - 1, cx + n); c++) {
      const i = r * NX + c,
        dx = cellX(i) - x,
        dz = cellZ(i) - z;
      const distance = sqrt(dx * dx + dz * dz);
      if (distance >= radius) continue;
      const weight = (1 - distance / radius) ** 1.18 * clip(1 + 1.45 * (middle - f.h[i]), 0.017, 4);
      ids[count] = i;
      change[count++] = weight;
      sum += weight;
    }
  }
  let placed = 0;
  for (let j = 0; j < count; j++) {
    const i = ids[j];
    placed -= setHeight(f, i, f.h[i] + (amount * change[j]) / (sum * AREA), SPOIL);
  }
  return placed;
}
export function gradeReport(f) {
  if (f.report?.revision === f.revision) return f.report;
  const n = f.targets.length;
  const grade = f.box?.grade || 0;
  let high = 0,
    deep = 0,
    cut = 0,
    overdig = 0,
    graded = 0,
    uncut = 0;
  for (const i of f.targets) {
    const h = f.h[i],
      err = grade + h;
    if (h >= 0) uncut++;
    cut += clip(-h, 0, grade);
    if (err > TOL) high++;
    else if (err < -TOL) {
      deep++;
      overdig += -err * AREA;
    } else graded++;
  }
  const total = n * grade * AREA;
  return (f.report = {
    revision: f.revision,
    total,
    taken: cut * AREA,
    overdig,
    coverage: total ? (cut * AREA) / total : 0,
    accuracy: n ? graded / n : 0,
    graded,
    deep,
    high,
    uncut,
    n,
  });
}
