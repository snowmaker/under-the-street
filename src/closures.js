// The shift seed changes the far closure and the taper independently of
// the utility generator. All closures leave 18–40 ft free over the work.
import { mkrng } from './random.js';
import { localPoint } from './staging.js';

// Test each marker footprint in truck coordinates, including the
// mirrors, rear hoist and room for someone to walk around the cab.
export function roomFor(job, x, z, radius = 0.93) {
  if (!job) return true;
  for (const truck of [job.truck, job.vacTruck]) {
    if (!truck) continue;
    const p = localPoint(truck, x, z);
    if (Math.hypot(Math.max(0, Math.abs(p.x) - 4.32), Math.max(0, -14.14 - p.z, p.z - 6.35)) < radius)
      return false;
  }
  return true;
}
export function closurePlan(F, side, seed = 1, job) {
  const key = F.key ?? (F.hill ? 'russian' : F.hv ? 'chinatown' : 'sunset');
  const mix = Array.from(key).reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 0x51d47e);
  const roll = mkrng(seed ^ mix ^ Math.imul(side, 0x781397));
  const r = (lo, hi) => lo + roll() * (hi - lo);
  const flip = roll() > 0.5;
  const out = [];
  const piece = (kind, x, z, yaw = 0, size = 1, color) => out.push({ kind, x, z, yaw, size, color });
  const cone = (x, z, h) => piece('cone', x, z, r(-0.21, 0.43), h ?? r(0.927, 1.097));
  const barrel = (x, z) => piece('barrel', x, z, r(-0.32, 0.32));
  const stick = (x, z) => piece('stick', x, z, r(-0.212, 0.319));
  const rail = (x, z, w, c, yaw = r(-0.048, 0.04)) => piece('rail', x, z, yaw, w, c);
  const board = (x, z, w = 4.14, yaw = r(-0.216, 0.16)) => piece('board', x, z, yaw, w);
  const walk = (x, z, yaw = r(-0.134, 0.092)) => piece('diamond', x, z, yaw);
  const sand = 0xb8b3a3,
    red = 0xc75222,
    old = 0x827c71;
  if (side < 0) {
    // Keep the nearest markers clear of the pressure line. Night
    // Shift fits this arrangement to either side after the draw.
    cone(r(15.77, 16.17), r(-6.8, -5.2), r(1.002, 1.147));
    if (F.hv) piece('stick', 40.817, -1.339, r(-0.036, 0.04));
    else if (F.hill || key === 'chinatown') stick(41.136, r(-6.32, -5.88));
    else cone(41.284, r(-6.26, -5.863), 0.993);
    if (!F.hill) cone(41.259, r(6.61, 7.19), 0.966);
    if (!F.hv) rail(45.63, -12.83, 8.06, flip ? sand : red, 1.564);
    const z = r(-22.91, -20.61),
      offset = r(-0.86, 0.58);
    if (F.hill) {
      // The vehicle approaches on the other track. The light equipment
      // sits on the edge, with both slots and the cistern entirely clear.
      board(16.03, r(-18.45, -16.1), 3.19, r(-0.19, -0.05));
      stick(16.377, -12.2);
      cone(16.032, -22.26, 0.929);
      stick(35.94, -15.22);
      cone(35.723, -22.36, 1.03);
    } else if (F.sunset || key === 'sunset') {
      const center = flip ? r(29.35, 30.98) : r(19.05, 19.9);
      board(center, z + 1.04, 4.79);
      const begin = flip ? 17.4 : 24.62;
      for (let i = 0; i < 3; i++) cone(begin + i * (flip ? 3.61 : 4.26) + r(-0.48, 0.49), z + r(-0.35, 1.77));
      cone(r(15.79, 16.429), -13.72, 0.88);
      if (!F.hv) cone(36.153, -12.18, 1.14);
    } else if (key === 'mission') {
      // Leave the view downhill open above the taper.
      rail(flip ? 30.884 : 20.131, z - 0.431, 7.396, flip ? old : sand);
      walk(flip ? 17.072 : 33.375, z + 2.352);
      const slope = flip ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        const dx = (i - 1.5) * 4.01;
        cone(25.565 + offset + dx, z + 7.62 + 0.271 * slope * dx, r(0.958, 1.143));
      }
      if (!F.hv) cone(36.48, -10.524, 1.041);
    } else if (key === 'chinatown') {
      // Small pedestrian barricades between the lanterns and the stalls.
      const low = z + r(0.161, 0.638);
      rail(25.647 + offset, low, 7.85, flip ? red : sand);
      board(flip ? 17.57 : 32.969, low + 0.462, 3.701);
      for (const x of [17.012, 22.49, 28.424, 33.01]) {
        if (flip === x < 20 || x > 30) stick(x, z + 4.876 + r(-0.33, 0.317));
        else cone(x, z + r(4.056, 5.241));
      }
    } else if (key === 'dogpatch') {
      // Battered concrete, high drums and a single older folding stand.
      rail(20.147, z, 7.18, old);
      rail(29.252, z - 0.37, 9.652, flip ? sand : old);
      barrel(16.309, z + 5.229);
      barrel(r(30.14, 32.655), z + 4.349);
      board(r(21.041, 25.135), z + 4.661, 5.33);
    } else {
      // Reflectors and weighted drums on the downtown night closure.
      rail(19.97, z, 7.904, sand);
      rail(29.47, z - 0.31, 9.606, sand);
      const left = flip ? 17.4 : 21.138;
      barrel(left + offset, z + r(4.08, 5.178));
      barrel(r(31.194, 32.744), z + r(3.831, 4.334));
      stick(r(23.964, 25.211), z + 4.374);
      walk(flip ? 28.37 : 16.577, z + 3.076);
    }
  } else {
    // From the return side the bore is at z = -2.2 to 5.93.
    // Keep every foot of every stand on the intact pavement.
    const a = r(42.06, 43.16),
      b = r(15.22, 16.063),
      z = r(1.527, 3.387);
    const farZ = r(8.075, 8.603);
    if (F.hill) {
      cone(a, z, 1.16);
      stick(a - 4.053, farZ);
      stick(b, z + 0.5);
      board(16.302, 7.725, 2.74, -0.021);
    } else if (F.sunset || key === 'sunset') {
      cone(a, z, 1.087);
      cone(39.831, farZ, 0.891);
      cone(b, z + 0.1);
      cone(7.323, z + 0.2);
      if (flip) board(17.414, farZ, 4.142);
      else board(43.268, farZ, 4.339);
    } else if (key === 'mission') {
      cone(a, z, 1.186);
      cone(36.894, farZ, 0.981);
      cone(b, z + 0.7, 0.944);
      cone(8.73, z + 0.15);
      rail(flip ? 42.381 : 19.359, farZ, 6.934, flip ? red : old);
    } else if (key === 'dogpatch') {
      barrel(a, z);
      barrel(b, z - 0.323);
      rail(42.677, farZ, 7.546, old);
      board(18.967, farZ + 0.986, 5.33);
    } else if (key === 'chinatown') {
      stick(a, z);
      board(41.26, farZ, 4.262);
      cone(b, z, 0.965);
      cone(7.987, z + 1);
      rail(18.406, farZ + 0.4, 6.071, red);
    } else {
      barrel(a, z);
      stick(38.251, farZ - 0.59);
      cone(b, z, 0.921);
      barrel(7.376, z + 0.311);
      rail(42.919, farZ, 6.771, sand);
      rail(18.928, farZ, 6.435, old);
    }
  }
  if (side > 0 || !job?.base?.endless) return out;
  return out.filter((p) => {
    const radius = {
      cone: 0.97,
      stick: 0.62,
      barrel: 1.29,
      diamond: 1.99,
      rail: p.size * 0.5 + 0.33,
      board: p.size * 0.5 + 0.43,
    }[p.kind];
    if (!roomFor(job, p.x, p.z, radius)) return false;
    if (p.z > -9 && p.z < 7 && p.x > job.box.x1 - 2.5 && p.x < job.box.x2 + 2.5) return false;
    return true;
  });
}
