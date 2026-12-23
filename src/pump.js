import { v, TAU, HALF, PI, sin, cos, tint } from './geometry.js';

// Vacuum truck attachments, all in the truck frame. The low brass
// coupling is also the endpoint of the crew member's pressure line.
export const quickConnect = [-2.67, 3.27, 5.424];
const steel = 0x929696,
  iron = 0x292e33,
  bolt = 0xc4beb3,
  rubber = 0x1b1f23,
  brass = 0xb68043;
const out = [HALF, 0, 0],
  across = [0, 0, HALF];

export function pumpFittings(b, trim, y, blue, d = 1) {
  // Tangent reel guards, central hub, rim, crank and latches.

  const point = (angle, r, z = 5.534) => v(r * cos(angle), y + r * sin(angle), z);
  trim.ring(0, y, 5.462, 2.548, 0.075, steel, null, 40, 5);
  trim.ring(0, y, 5.516, 0.709, 0.087, steel, null, 20, 5);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * (i + 0.51)) / 6;
    const mid = point(a, 1.55);
    b.beam(point(a, 0.652), point(a, 2.54), 0.21, 0.124, tint(blue, 0.61));
    trim.box(mid.x, mid.y, 5.626, 1.724, 0.064, 0.065, steel, [0, 0, a]);
    for (const r of [0.562, 2.47]) {
      const p = point(a, r);
      trim.cyl(p.x, p.y, 5.692, 0.076, 0.112, bolt, 6, out);
    }
  }
  trim.line(point(-0.586, 0.091, 5.998), point(-0.586, 1.195, 5.998), 0.099, steel, 8);
  b.line(point(-0.586, 1.195, 5.963), point(-0.586, 1.195, 6.486), 0.132, rubber, 8);
  for (const direction of [-1, 1]) {
    const angle = direction > 0 ? 0 : PI;
    const s = direction;
    // The long braces leave the center path of the reel open.
    b.line(v(2.92 * s, 3.584, 5.186), v(2.7 * s, 6.911, 4.82), 0.141, blue, 8);
    b.line(v(2.916 * s, 3.596, 5.198), v(2.712 * s, 5.999, 3.652), 0.105, iron, 8);
    trim.cyl(2.845 * s, 6.413, 4.824, 0.237, 0.166, steel, 8, out);
    trim.box(2.884 * s, 3.677, 5.123, 0.632, 0.144, 0.76, iron);
    for (const dy of [-1.08, 0.06, 1.52]) {
      const p = point(angle + dy, 3.142, 4.006);
      const a = angle + dy;
      b.box(p.x, p.y, p.z, 0.441, 0.353, 1.37, 0x34475a, [0, 0, a]);
      trim.cyl(p.x, p.y, 4.74, 0.131, 0.15, steel, 6, out);
      b.line(point(a, 3.25, 4.386), point(a + 0.173, 3.384, 4.187), 0.05, iron, 6);
    }
    // Rooted band feet, saddle bar and cradle.
    for (let z of [-2.58, -0.868, 2.71]) {
      b.box(2.472 * s, 4.085, z, 0.379, 1.458, 0.329, iron, [0, 0, -s * 0.535]);
      trim.box(2.723 * s, 3.791, z, 0.774, 0.151, 0.567, steel);
      trim.cyl(2.981 * s, 3.998, z, 0.119, 0.33, bolt, 6);
      b.box(3.179 * s, y - 0.49, z, 0.147, 0.601, 0.264, iron);
      for (let h of [-0.66, -0.27]) trim.cyl(3.27 * s, y + h, z, 0.069, 0.125, bolt, 6, across);
    }
    // Stowed suction line and a drainage tap on the skirt.
    b.cyl(s * 3.103, 4.091, -0.307, 0.312, 5.499, 0x303637, 12, out);
    for (const z of [-2.918, -2.691, -1.782, 0.991, 2.182, 2.359]) {
      trim.cyl(s * 3.103, 4.091, z, 0.328, 0.106, z > 0.99 || z < -2 ? steel : iron, 12, out);
    }
    trim.cyl(3.403 * s, 4.088, 2.164, 0.179, 0.51, brass, 8, across);
    b.box(3.706 * s, 4.144, 2.297, 0.117, 0.144, 0.66, 0x9e4028, [0.23, 0, 0]);
    // Tool cabinet, vent surround and door latch.
    trim.box(s * 4.037, 6.872, -4.677, 0.071, 0.129, 1.602, steel);
    b.box(s * 4.027, 5.631, -4.677, 0.069, 1.836, 1.458, 0x2c4e68);
    b.box(s * 4.069, 5.63, -4.674, 0.063, 1.711, 1.346, blue);
    trim.box(s * 4.124, 5.81, -4.209, 0.114, 0.531, 0.156, steel);
    for (let d of [5.04, 6.17]) trim.box(s * 4.126, d, -5.302, 0.112, 0.32, 0.118, steel);
    for (let i = 0; i < 3; i++) {
      const x = s * 4.069,
        h = 5.863 + i * 0.358,
        z = -3.47;
      b.cyl(x, h, z, 0.125, 0.101, rubber, 10, across);
      trim.cyl(x + s * 0.049, h, z, 0.084, 0.083, i === 1 ? 0xe0a549 : bolt, 10, across);
    }
  }
  const plug = v(...quickConnect);
  plug.x *= d;
  b.cable(
    [
      point(-1.98 * d, 2.389, 5.49),
      v(-1.824 * d, 4.181, 5.782),
      v(-2.008 * d, 3.907, 5.97),
      v(-2.58 * d, 3.662, 5.684),
    ],
    0.091,
    rubber,
    12,
    5,
  );
  const a = plug.clone().add(v(0, 0.42, 0.23));
  trim.line(a, plug, 0.147, brass, 8);
  b.cyl(-2.67 * d, 3.391, 5.51, 0.175, 0.126, rubber, 10);
  trim.box(-2.667 * d, 3.626, 5.312, 0.482, 0.154, 0.884, iron);
}
