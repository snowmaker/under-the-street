import { moundShape as height, moundScale } from './spoil.js';
// Tandem truck body. The same wheel, frame and power unit also carry the vacuum tank.
import { PlaneGeometry } from 'three';
import { Batch, group, v, TAU, HALF, PI, cos, sin, tint } from './geometry.js';
import { hazeLights } from './illumination.js';
import { mkrng } from './simulation.js';

const iron = 0x24272a,
  rubber = 0x202225,
  chrome = 0x989d9b,
  glass = 0x264052,
  cream = 0xe5e1d1;
export function truckWheel(b, x, z, s) {
  const y = 1.32;
  b.cyl(x, y, z, 1.3, 1.02, rubber, 24, [0, 0, HALF]);
  b.ring(x + s * 0.415, y, z, 1.108, 0.197, 0x242426, [0, HALF, 0], 20, 6);
  b.cyl(x + s * 0.531, y, z, 0.797, 0.094, chrome, 20, [0, 0, HALF]);
  b.cyl(x + s * 0.595, y, z, 0.665, 0.058, 0x50555a, 18, [0, 0, HALF]);
  b.cyl(x + s * 0.627, y, z, 0.397, 0.144, 0x787574, 14, [0, 0, HALF]);
  b.cyl(x + s * 0.709, y, z, 0.194, 0.09, 0x454445, 12, [0, 0, HALF]);
  for (let k = 0; k < 8; k++) {
    const a = (TAU * k) / 8;
    b.cyl(x + s * 0.634, y + 0.515 * cos(a), z + 0.515 * sin(a), 0.103, 0.04, iron, 7, [0, 0, HALF]);
    b.cyl(x + s * 0.704, y + 0.284 * cos(a), z + 0.284 * sin(a), 0.045, 0.06, chrome, 6, [0, 0, HALF]);
  }
  for (let k = 0; k < 20; k++) {
    const a = (TAU * k) / 20;
    b.box(x, y + 1.3 * cos(a), z + 1.3 * sin(a), 0.84, 0.057, 0.244, 0x191a1c, [a, 0, 0]);
  }
}
export function chassis(g, M, accent = 0xd99a28, cab = cream) {
  const b = new Batch(),
    light = new Batch(),
    trim = new Batch();
  b.box(0, 1.98, -3.63, 5.45, 0.68, 19.03, iron);
  b.box(0, 2.715, 0.11, 6.53, 0.56, 11.44, 0x303236);
  b.box(0, 2.09, 5.75, 7.42, 0.61, 0.39, 0x5c6063);
  b.box(0, 1.71, 5.915, 2.01, 0.63, 0.18, iron);
  b.box(0, 1.66, 6.04, 1.473, 0.54, 0.058, chrome);
  b.box(0, 1.66, 6.086, 1.38, 0.468, 0.063, 0xc6c1ac);
  for (let s of [-1, 1]) b.cyl(s * 0.616, 1.744, 6.124, 0.035, 0.029, iron, 7, [HALF, 0, 0]);
  for (let j = -3; j <= 3; j++)
    b.box(j * 0.157, 1.64, 6.132, 0.079, 0.201 + 0.029 * (j % 2), 0.025, 0x414c56);
  // Engine hood, split windshield and curved cab roof.
  b.round(0, 3.45, -10.1, 6.13, 3.52, 6.73, 0.33, cab);
  b.round(0, 5.77, -8.71, 7.32, 5.9, 4.74, 0.24, cab);
  b.round(0, 8.91, -8.61, 7.51, 0.42, 4.94, 0.18, 0xf4ecda);
  b.box(0, 6.94, -6.304, 4.04, 1.82, 0.07, glass);
  b.box(0, 5.44, -6.29, 7.17, 0.22, 0.09, accent);
  b.box(0, 2.32, -13.51, 7.34, 0.77, 0.57, chrome);
  trim.round(0, 3.74, -13.543, 4.824, 2.91, 0.259, 0.118, chrome);
  b.box(0, 3.75, -13.691, 4.55, 2.49, 0.096, iron);
  for (let j = -15; j <= 15; j++) b.box(j * 0.142, 3.727, -13.75, 0.042, 2.404, 0.04, 0x41454b);
  trim.box(0, 4.94, -13.74, 4.51, 0.12, 0.13, chrome);
  trim.box(0, 2.344, -13.812, 6.298, 0.093, 0.092, 0x48494e);
  trim.box(0, 2.157, -13.891, 1.622, 0.642, 0.062, 0x16191c);
  trim.box(0, 2.146, -13.94, 1.433, 0.549, 0.044, 0xd4b77c);
  for (let j = -3; j <= 3; j++) b.box(j * 0.159, 2.147, -13.985, 0.091, 0.249, 0.044, 0x2a2b29);
  trim.box(0, 8.457, -11.223, 7.47, 0.159, 0.74, chrome, [0.22, 0, 0]);
  const wind = new Batch();
  wind.plane(0, 6.94, -6.246, 3.917, 1.702, glass, null, [1, 1, -4, 0]);
  for (let sign of [-1, 1]) {
    const x = sign * 1.761;
    // Split the quarter-light and the rolling window at the actual
    // divider. The rolled seal belongs to the door on each side.
    for (let [z, w] of [
      [-10.193, 0.691],
      [-8.398, 2.56],
    ]) {
      wind.plane(sign * 3.761, 6.912, z, w, 2.302, glass, [0, HALF * sign, 0], [1, 1, -4, 0]);
    }
    for (const y of [5.697, 8.128]) b.box(3.762 * sign, y, -8.815, 0.114, 0.094, 3.697, iron);
    for (const z of [-10.621, -7.009]) {
      b.box(sign * 3.761, 6.91, z, 0.075, 2.398, 0.085, iron);
      b.box(sign * 3.661, 4.827, z, 0.046, 1.638, 0.033, 0x635e56);
    }
    trim.box(3.76 * sign, 5.582, -8.751, 0.102, 0.067, 3.884, chrome);
    trim.box(3.822 * sign, 8.289, -8.765, 0.314, 0.067, 4.083, 0x9b9182);
    trim.box(3.661 * sign, 3.928, -8.81, 0.061, 0.052, 3.646, 0x5b5b52);
    trim.box(3.726 * sign, 5.345, -7.272, 0.109, 0.082, 0.567, chrome);
    for (const y of [5.089, 4.216]) b.box(3.717 * sign, y, -10.566, 0.132, 0.263, 0.133, 0xaca38d);
    for (const y of [2.479, 3.22])
      for (let k = -4; k <= 4; k++) {
        b.box(sign * (y > 3 ? 4.062 : 4.2), y, -8.083 + k * 0.301, 0.031, 0.087, 0.207, iron);
      }
    wind.plane(4.567 * sign, 6.942, -10.106, 0.554, 1.398, 0x8a98a2, null, [1, 1, -4, 0]);
    trim.box(4.579 * sign, 6.513, -10.082, 0.552, 0.074, 0.068, iron);
    // Slotted heat shield and a band at either end of the stack.
    for (let j = 0; j < 5; j++) b.cyl(3.35 * sign, 4.763 + j * 0.707, -6.15, 0.265, 0.056, iron, 10);
    trim.cyl(3.35 * sign, 8.902, -6.15, 0.171, 1.581, chrome, 14);
    wind.plane(x, 6.959, -11.224, 3.324, 2.483, 0x294458, [-0.044, PI, 0], [1, 1, -4, 0]);
    for (let top of [-1, 1])
      b.box(x, 6.945 + top * 1.262, -11.231 - top * 0.045, 3.497, 0.075, 0.098, 0x23272b);
    for (let side of [-1, 1])
      b.box(x + side * 1.688, 6.951, -11.237, 0.081, 2.502, 0.083, iron, [-0.044, 0, 0]);
    b.line(v(x + 1.118, 5.536, -11.293), v(x - 0.16, 6.007, -11.372), 0.052, iron, 6);
    b.box(x - 0.441, 6.081, -11.395, 2.139, 0.092, 0.071, 0x11151b, [0, 0, -0.068]);
    trim.line(v(sign * 2.573, 5.146, -13.303), v(sign * 3.11, 5.19, -11.712), 0.083, chrome);
    trim.round(sign * 3.127, 3.76, -12.282, 1.298, 1.696, 2.9, 0.327, cab);
    trim.box(sign * 2.936, 4.052, -13.771, 1.097, 0.224, 0.233, iron);
    light.box(sign * 2.941, 4.076, -13.907, 0.96, 0.157, 0.053, 0xffa832);
    trim.box(sign * 2.957, 3.561, -13.779, 0.042, 0.573, 0.073, 0x5f604f);
    b.box(sign * 2.372, 1.978, -13.83, 0.447, 0.316, 0.169, iron);
    trim.ring(sign * 2.363, 1.811, -13.961, 0.153, 0.06, 0x403b31, null, 10, 4);
    b.cyl(sign * 2.7, 9.417, -10.411, 0.231, 0.489, 0x4f4a43, 12);
    light.cyl(sign * 2.7, 9.667, -10.411, 0.19, 0.249, 0xffa426, 12);
  }
  wind.finish(g, M.vehicle || M.metal, false, false);
  trim.finish(g, M.chrome || M.metal);
  for (let i = -4; i <= 4; i++) b.box(0, 3.71 + i * 0.25, -13.807, 4.41, 0.053, 0.088, chrome);
  for (let s of [-1, 1]) {
    b.box(s * 1.76, 6.94, -11.133, 3.37, 2.55, 0.128, glass, [-0.044, 0, 0]);
    b.box(s * 3.68, 6.91, -8.8, 0.14, 2.48, 3.72, glass);
    b.box(s * 3.76, 6.94, -9.76, 0.06, 2.55, 0.097, iron);
    b.box(s * 3.679, 5.24, -8.7, 0.05, 0.61, 4.17, accent);
    b.box(s * 3.706, 5.34, -7.21, 0.071, 0.13, 0.74, iron);
    b.box(s * 3.88, 2.48, -8.11, 0.63, 0.21, 3.02, chrome);
    b.box(s * 3.58, 3.22, -8.05, 0.95, 0.23, 3.16, chrome);
    b.line(v(s * 3.76, 7.95, -10.45), v(s * 4.54, 7.52, -10.41), 0.064, iron);
    b.line(v(s * 3.75, 5.99, -10.5), v(s * 4.54, 6.4, -10.41), 0.064, iron);
    b.round(s * 4.57, 6.95, -10.36, 0.75, 1.69, 0.37, 0.14, iron);
    b.box(s * 4.57, 6.94, -10.15, 0.59, 1.48, 0.066, chrome);
    b.box(s * 2.96, 3.51, -13.25, 1.25, 0.91, 0.91, 0xa0a09b);
    light.box(s * 2.96, 3.54, -13.73, 0.93, 0.55, 0.102, 0xfff0c3);
    for (const z of [-10.84, 0.4, 3.26]) truckWheel(b, 3.184 * s, z, s);
    for (const z of [0.4, 3.26]) b.cyl(s * 2.12, 1.32, z, 1.31, 0.93, rubber, 16, [0, 0, HALF]);
    b.box(s * 3.16, 1.49, 4.731, 1.71, 2.24, 0.117, 0x242322, [0.07, 0, 0]);
    b.box(s * 3.12, 2.74, 5.927, 1.63, 0.74, 0.203, iron);
    for (const x of [2.75, 3.397]) {
      b.cyl(x * s, 2.74, 6.051, 0.274, 0.154, 0x671b13, 12, [HALF, 0, 0]);
      light.cyl(x * s, 2.74, 6.146, 0.209, 0.024, 0xef4022, 12, [HALF, 0, 0]);
    }
    b.cyl(s * 3.321, 2.135, -4.03, 0.76, 3.71, chrome, 18, [HALF, 0, 0]);
    for (const z of [-5.29, -2.75]) b.cyl(s * 3.32, 2.135, z, 0.788, 0.22, iron, 18, [HALF, 0, 0]);
    b.cyl(2.93 * s, 9.26, -7.08, 0.29, 0.22, iron, 12);
    light.cyl(2.93 * s, 9.49, -7.08, 0.22, 0.42, 0xffa31c, 12);
    b.cyl(3.35 * s, 6.59, -6.15, 0.16, 6.32, chrome, 14);
    b.cyl(3.35 * s, 6.03, -6.15, 0.25, 3.77, 0x5c5a59, 14);
    b.cyl(3.35 * s, 9.76, -6.15, 0.194, 0.16, iron, 12);
  }
  for (let k = -2; k <= 2; k++) light.box(1.18 * k, 9.16, -10.57, 0.24, 0.2, 0.27, 0xffa524);
  const shade = new Batch();
  shade.plane(0, 0.022, -3.66, 13.6, 29.8, 0xffffff, [-HALF, 0, 0]);
  for (let x of [-3.08, 3.08])
    for (let z of [-10.84, 0.4, 3.26]) shade.plane(x, 0.028, z, 4.24, 5.22, 0xffffff, [-HALF, 0, 0]);
  shade.finish(g, M.shade, false, false);
  b.finish(g, M.metal);
  light.finish(g, M.lamps, false, false);
}
// Material from successive bites banks up against the front of the box.
// Use one connected slope below the broken slab and smaller pieces of fill.
function loadBed(pile, M) {
  const r = mkrng(6561),
    gravel = new Batch();
  const field = new PlaneGeometry(7.026, 10.842, 26, 40);
  field.rotateX(-HALF);
  const p = field.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  field.computeVertexNormals();
  gravel.add(
    field,
    0xb1835c,
    0,
    0,
    0,
    1,
    1,
    1,
    null,
    null,
    (p, n) => 0.405 + 0.194 * p.y + 0.21 * n.y + 0.298 * (r() - 0.5),
  );
  field.dispose();
  for (let j = 0; j < 299; j++) {
    const s = 0.047 + 0.303 * r() ** 2.42,
      x = (r() - 0.5) * 6.375,
      z = (r() - 0.5) * 10.062;
    const y = height(x, z);
    const color = r() < 0.166 ? 0x696560 : r() > 0.53 ? 0xb79269 : 0x976945;
    const h = 0.472 + y * 0.173;
    gravel.rock(x, y - 0.153 * s, z, s * 1.23, s * 0.789, s, tint(color, h * (0.478 + r() * 0.75)), [
      r() * 1.327,
      TAU * r(),
      r() - 0.5,
    ]);
  }
  for (let k = 0; k < gravel.p.length; k += 3) {
    const x = gravel.p[k],
      y = gravel.p[k + 1],
      z = gravel.p[k + 2];
    gravel.uv[(k * 2) / 3] = x * 0.222 - 0.059 * y;
    gravel.uv[(k * 2) / 3 + 1] = z * 0.222 + 0.036 * y;
  }
  return gravel.finish(pile, M.earth ?? M.earthDetail, false);
}

function sideRail(b, s) {
  const r = mkrng(393 + 45 * s);
  // A rolled steel lip, timber extension and the straps holding it down.
  b.box(s * 3.784, 6.57, 0, 0.519, 0.037, 11.911, 0x888683);
  b.box(s * 3.78, 6.807, 0, 0.381, 0.025, 11.905, 0x976d48);
  for (let j = 0; j < 23; j++) {
    const z = (r() - 0.5) * 11.08;
    const side = r() < 0.37 ? -0.197 : 0.197;
    const w = 0.081 + r() ** 2 * 0.826;
    b.plane(
      s * (3.78 + side),
      6.644 + r() * 0.153,
      z,
      w,
      0.012 + r() * 0.06,
      r() < 0.424 ? 0xa78867 : 0x48352b,
      [0, s * Math.sign(side) * HALF, r() * 0.066 - 0.033],
    );
  }
  for (const z of [-5.463, -2.494, 2.494, 5.466]) {
    b.box(s * 3.779, 6.718, z, 0.451, 0.287, 0.207, 0x393c3b);
    b.box(s * 3.779, 6.853, z, 0.42, 0.025, 0.185, 0x7c7872);
    b.cyl(s * 4.025, 6.734, z, 0.057, 0.06, chrome, 6, [0, 0, HALF]);
  }
  for (let j = 0; j < 27; j++) {
    const x = s * (3.805 + r() * 0.183),
      z = (r() - 0.5) * 11.328;
    b.plane(x, 6.591, z, 0.028 + r() * 0.103, 0.088 + r() ** 2 * 0.526, r() < 0.33 ? 0x4f412f : 0xc1b097, [
      -HALF,
      r() * 0.266 - 0.133,
      0,
    ]);
  }
}

// These are crew unit colors, independent of the utility palette. The
// entire fleet takes the same load at the same height and coordinates.
const fleet = [
  { cab: 0xb9b7a9, accent: 0xa14a2e, bed: 0x85533c, brace: 0x684330, unit: 43, back: 1 },
  { cab: 0xb6ac90, accent: 0x4a5351, bed: 0x555f61, brace: 0x92928a, unit: 32, back: 2 },
  { cab: cream, accent: 0xce8e29, bed: 0x53635d, brace: 0x6e7b73, unit: 16, back: 0 },
  { cab: 0x874530, accent: 0xf4d8a6, bed: 0xb4a88e, brace: 0x96968c, unit: 21, back: 1 },
  { cab: 0xd7c6a2, accent: 0x484e53, bed: 0x625951, brace: 0xb89755, unit: 56, back: 2 },
  { cab: 0x5d6868, accent: 0xd4ba83, bed: 0xa5a5a0, brace: 0x787d7e, unit: 89, back: 0 },
];
export function fleetUnit(seed = 0) {
  const n = mkrng(seed ^ 0xb7ac78c)();
  return fleet[Math.floor(n * fleet.length)];
}
function hardware(b, sign, { bed, brace, back, unit }) {
  // Reflective stencil on the flat of the rear panel. Stencil pieces sit
  // in a single batch and follow the actual corrugated body.
  const tape = bed === 0xa5a5a0 || bed === 0xb4a88e ? 0x1c2427 : 0xe0d5bd;
  const glyph = [0x3f, 6, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 7, 127, 0x6f];
  const stroke = [
    [0, 1, 1],
    [0.5, 0.5, 0],
    [0.5, -0.5, 0],
    [0, -1, 1],
    [-0.5, -0.5, 0],
    [-0.5, 0.5, 0],
    [0, 0, 1],
  ];
  for (const [i, n] of String(unit).split('').entries()) {
    const center = 3.732 + sign * (0.31 - 0.62 * i);
    for (const [k, [u, y, h]] of stroke.entries()) {
      if (!(glyph[+n] & (1 << k))) continue;
      b.box(
        sign * 3.837,
        5.024 + 0.468 * y,
        center - 0.465 * u * sign,
        0.018,
        h ? 0.098 : 0.408,
        h ? 0.393 : 0.097,
        tape,
      );
    }
  }
  if (back === 1) {
    for (const z of [-3.735, -1.245, 1.245]) {
      b.beam(v(sign * 3.923, 3.59, z - 0.97), v(sign * 3.923, 6.356, z + 0.97), 0.137, 0.145, brace);
    }
  } else if (back === 2) {
    for (const z of [-3.735, -1.245, 1.245])
      for (const h of [4.318, 5.612]) {
        b.box(sign * 3.876, h, z, 0.093, 0.086, 1.98, tint(brace, 0.81));
        b.box(sign * 3.87, h - 0.04, z, 0.097, 0.054, 1.98, tint(bed, 0.614));
      }
  }
  // Recessed step and hand holds below the high side. Mud flaps behind
  // the last wheel catch the spill without interrupting the rim.
  for (const h of [4.12, 5.02, 5.91]) {
    b.box(sign * 3.996, h, -4.867, 0.26, 0.071, 0.89, iron);
    b.box(sign * 4.114, h + 0.04, -4.867, 0.061, 0.035, 0.83, 0x90857a);
  }
  b.box(sign * 3.16, 0.601, 4.741, 1.268, 0.1, 0.028, tint(cream, 0.5), [0.07, 0, 0]);
}

export function dumpTruck(parent, game, M) {
  const center = v(game.state.truck?.x ?? 11.64, 0, game.state.truck?.z ?? 6.44);
  const g = group(parent, ...center.toArray());
  const finish = fleetUnit(game.state.seed);
  chassis(g, M, finish.accent, finish.cab);
  const lamps = [];
  for (const s of [-1, 1]) {
    lamps.push({ x: s * 2.966, y: 3.548, z: -13.82, size: 5.427, color: 0xffdfb3, strength: 0.849 });
    lamps.push({ x: s * 2.703, y: 9.669, z: -10.472, size: 3.371, color: 0xff911c, strength: 1.146 });
    lamps.push({ x: s * 2.943, y: 4.078, z: -13.947, size: 2.854, color: 0xffac4c, strength: 0.412 });
  }
  const fx = group(g);
  const glow = hazeLights(fx, lamps, { haze: 0.004 });
  fx.visible = false;
  const b = new Batch();
  const { bed, brace } = finish,
    inner = 0x403d37,
    rust = 0x6a4c36;
  b.box(0, 3.29, 0, 7.62, 0.43, 11.67, iron);
  b.box(0, 3.55, 0, 7.31, 0.13, 11.48, inner);
  b.box(0, 5.46, -5.79, 7.88, 4.44, 0.24, bed, null, [0, 0, -8, 2]);
  b.box(0, 7.68, -6.79, 8.35, 0.24, 2.44, brace, [0.07, 0, 0]);
  b.box(0, 4.824, 5.657, 7.6, 3.21, 0.28, bed);
  for (const sign of [-1, 1]) {
    b.box(3.72 * sign, 4.89, 0, 0.2, 3.21, 11.61, bed, null, [0, 0, -8, 2], (p) => (p.y > 6 ? 0.761 : 0.544));
    for (let i = 0; i < 4; i++) {
      const z = -3.735 + i * 2.49;
      for (let edge of [-1, 1]) {
        const x = 3.826 * sign;
        const a = z + edge * 1.062,
          d = z + edge * 0.786;
        const shade = tint(bed, 0.263),
          center = tint(bed, 0.745);
        const lo = edge === sign ? 3.647 : 6.347,
          hi = edge === sign ? 6.347 : 3.647;
        b.face(
          v(x, lo, d),
          v(x, hi, d),
          v(x, hi, a),
          v(x, lo, a),
          shade,
          [-8, 2, -8, 2],
          [center, center, shade, shade],
        );
      }
    }
    b.box(3.59 * sign, 4.87, 0, 0.078, 3.07, 11.36, 0x514f46, null, [0, 0, -8, 2]);
    b.box(3.784 * sign, 6.46, 0, 0.51, 0.241, 11.97, brace);
    b.box(3.78 * sign, 6.68, 0, 0.39, 0.26, 11.91, rust);
    sideRail(b, sign);
    hardware(b, sign, finish);
    b.box(3.86 * sign, 3.45, 0, 0.42, 0.38, 11.94, brace);
    for (let k = -2; k <= 2; k++) {
      const z = k * 2.49;
      b.box(3.91 * sign, 4.96, z, 0.28, 2.91, 0.42, brace);
      b.box(4.063 * sign, 5.18, z, 0.039, 1.87, 0.25, bed);
      for (const y of [4.01, 6.218]) b.cyl(4.066 * sign, y, z, 0.057, 0.066, 0x393b3c, 6, [0, 0, HALF]);
    }
    for (let k = 0; k < 12; k++) {
      b.box(sign * 4.086, 3.64, -5.18 + k * 0.95, 0.034, 0.164, 0.87, k % 2 ? 0xdb3e29 : cream);
      b.box(sign * 4.035, 6.49, -5.18 + k * 0.95, 0.045, 0.137, 0.82, k % 2 ? cream : 0xdc5037);
    }
    for (const z of [5.56, -5.61]) {
      b.box(3.824 * sign, 5.02, z, 0.49, 3.28, 0.56, brace);
      b.cyl(sign * 4.12, 6.12, z, 0.17, 0.13, iron, 12, [0, 0, HALF]);
      b.box(sign * 3.848, 4.91, z, 0.57, 0.127, 1.08, iron);
    }
    for (const x of [0.24, 3.15]) b.box(x * sign, 4.91, 5.95, 0.32, 3.43, 0.21, brace);
    for (let i = 0; i < 3; i++)
      b.box((0.93 + i * 0.771) * sign, 4.87, 5.845, 0.47, 1.73, 0.085, i === 1 ? 0xbca550 : 0x3a4244, [
        0,
        0,
        0.366 * sign,
      ]);
  }
  b.box(0, 6.49, 5.87, 7.85, 0.26, 0.36, brace);
  for (let k = 0; k < 8; k++)
    b.box((k - 3.5) * 0.94, 3.69, 5.86, 0.92, 0.183, 0.109, k % 2 ? 0xbe3a2b : cream);
  b.finish(g, M.metal);
  const pile = group(g, 0, 3.51, 0);
  const load = loadBed(pile, M);
  function update() {
    const scene = game.state.scene;
    fx.visible = scene?.light === 'night' || scene?.light === 'dusk' || !!scene?.rain || !!scene?.fogLook;
    if (fx.visible) glow(game.state.t);
    const amount = game.state.truckLoad || 0;
    pile.visible = amount > 0.01;
    pile.scale.copy(moundScale(amount));
  }
  return { g, update, load };
}
