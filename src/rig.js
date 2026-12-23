import { RIG } from './machine.js';
import { jumper } from './hose.js';
import * as T from 'three';
import {
  Batch,
  v,
  mesh,
  group,
  tint,
  PI,
  TAU,
  HALF,
  cos,
  sin,
  hypot,
  clamp,
  smoothstep,
} from './geometry.js';
import { CAP, mkrng } from './simulation.js';
const yellow = 0xeaa420,
  side = 0xbf7111,
  steel = 0x525357,
  edge = 0xa5a3a0,
  iron = 0x282729,
  black = 0x1e2227;
const armBase = v(32.238, 4.04, 14.08);
const boomLen = 15.1,
  stickLen = 13.9;

function pin(b, x, y, len, r, col = steel) {
  b.cyl(x, y, 0, r, len, col, 16, [HALF, 0, 0]);
  for (const s of [-1, 1]) {
    b.cyl(x, y, s * len * 0.5, r * 1.18, 0.08, iron, 16, [HALF, 0, 0]);
    b.cyl(x, y, s * (len * 0.5 + 0.052), r * 0.76, 0.055, edge, 12, [HALF, 0, 0]);
    b.cyl(x, y, s * (len * 0.5 + 0.09), r * 0.44, 0.05, steel, 6, [HALF, 0, 0]);
  }
}
// The bucket, boom and polished lift rods use different wear patterns on
// the same material. Use the vacant UV field to select a factory finish.
function wearTag(batch, role) {
  for (let i = 0; i < batch.uv.length; i += 2) {
    batch.uv[i] = -12;
    batch.uv[i + 1] = role;
  }
}
function gland(b, r) {
  // Wiper, recessed seal and the retaining ring at the open end.
  b.cyl(0, 0.999, 0, r * 1.104, 0.009, 0x868580, 16);
  b.cyl(0, 1.008, 0, r * 0.879, 0.016, 0x202121, 16);
  b.cyl(0, 0.945, 0, r * 1.115, 0.013, 0x393531, 16);
  b.cyl(0, 0.933, 0, r * 1.046, 0.012, 0xf1b047, 16);
  for (let k = 0; k < 6; k++) {
    const a = (k * PI) / 3;
    b.cyl(r * sin(a) * 0.984, 1.004, r * cos(a) * 0.984, r * 0.101, 0.014, steel, 6);
  }
}
function rod(parent, M, radius, color = yellow, weathered = false) {
  const b = new Batch(),
    c = new Batch();
  b.cyl(0, 0.5, 0, radius, 1, color, 14);
  b.cyl(0, 0.025, 0, radius * 1.09, 0.05, side, 14);
  b.cyl(0, 0.973, 0, radius * 1.09, 0.054, steel, 14);
  c.cyl(0, 0.5, 0, radius * 0.62, 1, 0xb6bfcc, 14);
  if (weathered) {
    gland(b, radius);
    wearTag(b, 3);
    wearTag(c, 4);
  }
  const barrel = b.finish(parent, M.metal),
    piston = c.finish(parent, M.chrome);
  return (a, end, length) => {
    const d = end.clone().sub(a),
      l = d.length();
    const dir = d.normalize(),
      q = new T.Quaternion().setFromUnitVectors(v(0, 1, 0), dir);
    barrel.position.copy(a);
    barrel.quaternion.copy(q);
    barrel.scale.y = Math.min(length, l);
    piston.position.copy(a);
    piston.quaternion.copy(q);
    piston.scale.y = l;
  };
}
function bucket(parent, M, weathered) {
  const g = group(parent),
    b = new Batch(),
    metal = new Batch();
  const outline = [
    [0, 0.1],
    [1.66, 0.11],
    [2.01, 0.38],
    [2.17, 0.8],
    [2.2, 1.32],
    [2.01, 1.82],
    [1.65, 2.05],
    [0.92, 2.08],
    [0.55, 1.2],
    [0.31, 0.45],
  ];
  for (const z of [-1.27, 1.27]) {
    b.slab(outline, 0.1, 0x77685a, 0, 0, z, null, 0.028);
    metal.slab(
      [
        [0.2, 0.19],
        [1.57, 0.21],
        [1.54, 0.32],
        [0.58, 0.36],
      ],
      0.05,
      edge,
      0,
      0,
      z * 1.067,
    );
    for (let i = 7; i < 9; i++)
      metal.beam(v(...outline[i], z), v(...outline[i + 1], z), 0.055, 0.131, 0xcfc5ae);
  }
  for (let i = 0; i < 7; i++) {
    const a = v(...outline[i]),
      d = v(...outline[i + 1]);
    b.beam(a, d, 0.135, 2.55, i > 0 ? 0x4e4843 : steel);
  }
  for (const z of [-1.09, 1.09])
    for (let i = 1; i < 6; i++)
      metal.beam(v(...outline[i], z), v(...outline[i + 1], z), 0.163, 0.096, 0x756e64);
  for (let i = 1; i < 6; i++) {
    const [a, h] = outline[i];
    metal.box(a + 0.039, h, 0, 0.067, 0.044, 2.576, 0x756956);
    for (let z of [-1.063, -0.278, 0.278, 1.063])
      metal.cyl(a + 0.119, h, z, 0.06, 0.068, iron, 6, [0, 0, HALF]);
  }
  // The curved heel and the replaceable wear runners are visible
  // when looking back at the working face from under the asphalt.
  for (let z of [-1.028, -0.519, 0, 0.519, 1.028]) {
    b.slab(
      [
        [0.17, 0.072],
        [1.704, 0.048],
        [2.064, 0.337],
        [2.221, 0.802],
        [2.243, 1.116],
        [2.173, 1.122],
        [2.02, 0.467],
        [1.567, 0.212],
        [0.21, 0.203],
      ],
      0.153,
      0x5c5144,
      0,
      0,
      z,
      null,
      0.014,
    );
    for (let x of [0.541, 1.523]) {
      metal.cyl(x, 0.024, z, 0.062, 0.051, 0x756655, 8);
      metal.cyl(x, -0.003, z, 0.045, 0.022, 0x3e322a, 6);
    }
    b.box(1.006, 0.078, z, 1.31, 0.069, 0.104, 0x554738);
  }
  const grime = mkrng(713);
  for (let j = 0; j < 113; j++) {
    const x = 0.163 + grime() * 1.482,
      z = (grime() - 0.5) * 2.451;
    const dr = 0.013 + 0.119 * grime();
    b.line(
      v(x, 0.026, z),
      v(x + dr, 0.025, z + 0.021 * grime()),
      0.007 + 0.011 * grime(),
      tint(0x9a7954, grime() * 0.69 + 0.32),
      4,
    );
  }
  b.box(0.26, 0.165, 0, 0.39, 0.112, 2.62, 0x89857b);
  b.box(0.718, 0.151, 0, 0.11, 0.163, 2.45, 0x635142);
  metal.line(v(0.681, 0.224, -1.191), v(0.681, 0.224, 1.191), 0.037, 0xbcb1a0, 7);
  const wear = mkrng(673);
  for (let i = 0; i < 23; i++) {
    const z = (wear() - 0.5) * 2.33,
      w = 0.008 + 0.042 * wear(),
      c = tint(0xb2a697, 0.383 + wear() * 0.684);
    const a = v(0.29, 0.182, z),
      d = v(0.878 + wear() * 0.681, 0.186, z + 0.033 * wear());
    metal.beam(a, d, 0.014, w, c);
  }
  metal.box(0.103, 0.189, 0, 0.117, 0.109, 2.685, 0xbab5a5);
  for (let k = -2; k <= 2; k++) {
    const z = k * 0.565;
    metal.slab(
      [
        [0.54, 0.046],
        [0, 0.001],
        [-0.108, 0.124],
        [0.19, 0.264],
        [0.61, 0.325],
      ],
      0.273,
      0xcac5b2,
      0,
      0,
      z,
      null,
      0.012,
    );
    metal.box(-0.078, 0.095, z, 0.042, 0.094, 0.229, 0xf2e4bb, [0, 0, 0.328]);
    metal.box(0.33, 0.247, z, 0.32, 0.09, 0.27, 0x675948);
    b.cyl(0.39, 0.285, z, 0.056, 0.045, 0x343332, 6);
  }
  for (const s of [-1, 1])
    b.slab(
      [
        [0.77, 1.99],
        [0.72, 2.32],
        [0.93, 2.55],
        [1.65, 2.55],
        [1.94, 2.25],
        [1.91, 1.9],
      ],
      0.122,
      metalColor(),
      0,
      0,
      s * 0.41,
      null,
      0.03,
    );
  pin(b, 1, 2.29, 1.16, 0.155);
  pin(b, 1.63, 2.29, 1.16, 0.14);
  // Mark the local contact faces in the otherwise unused panel UV. This
  // keeps the painted boom, the scoured scoop and the worn teeth in their
  // existing draw calls. Film equipment has its own optical finish.
  if (weathered)
    for (const batch of [b, metal]) for (let i = 0; i < batch.uv.length; i += 2) batch.uv[i] = -21;
  b.finish(g, M.metal);
  metal.finish(g, M.chrome);
  const dirt = group(g, 1.23, 0.25, 0),
    d = new Batch(),
    rn = mkrng(2675);
  d.oval(0.05, 0.45, 0, 0.89, 0.59, 1.19, 0x815b41, null, 12, 6);
  for (let i = 0; i < 36; i++)
    d.rock(
      (rn() - 0.5) * 1.43,
      0.34 + rn() * 0.53,
      (rn() - 0.5) * 2.12,
      0.28,
      0.32,
      0.28,
      tint(0x8e6442, 0.54 + rn() * 0.45),
      [rn(), rn(), rn()],
    );
  if (weathered && M.earth) {
    for (let j = 0; j < 59; j++) {
      const x = rn() - 0.5,
        z = rn() - 0.5,
        top = 1.036 - 0.53 * (x * x + z * z);
      const r = 0.048 + rn() ** 2 * 0.131;
      d.rock(x * 1.56, top, z * 2.106, r * 1.37, r * 0.762, r, tint(0x996d49, 0.52 + rn() * 0.52), [
        rn(),
        rn(),
        rn(),
      ]);
    }
    for (let j = 0; j < d.p.length; j += 3) {
      d.uv[(2 * j) / 3] = (d.p[j] - 0.477 * d.p[j + 1]) * 0.281;
      d.uv[(2 * j) / 3 + 1] = (d.p[j + 2] + 0.314 * d.p[j + 1]) * 0.281;
      for (let k = j; k < j + 3; k++) d.c[k] *= 1.71;
    }
  }
  d.finish(dirt, weathered && M.earth ? M.earth : M.solid);
  return { g, dirt };
}
function metalColor() {
  return 0x5c5145;
}
// The main hinge and the two lift cylinders share a split, welded
// cradle at the front of the turntable. It yaws with the working plane.
function cradle(g, M) {
  const b = new Batch();
  b.cyl(-0.077, -1.198, 0, 1.499, 0.831, 0x272727, 20);
  b.cyl(-0.077, -0.888, 0, 1.542, 0.151, 0x80643b, 20);
  b.cyl(-0.077, -1.532, 0, 1.597, 0.152, side, 20);
  b.round(0.25, -0.817, 0, 2.27, 0.487, 2.187, 0.134, yellow);
  for (let s of [-1, 1]) {
    b.slab(
      [
        [-0.72, -0.883],
        [-0.623, 0.15],
        [-0.32, 0.493],
        [0.186, 0.443],
        [0.841, -0.631],
        [0.99, -0.942],
      ],
      0.214,
      yellow,
      0,
      0,
      s * 0.63,
      null,
      0.038,
    );
    b.slab(
      [
        [0.263, -0.96],
        [0.463, -0.62],
        [0.937, -0.276],
        [1.206, -0.282],
        [1.423, -0.633],
        [1.367, -0.994],
      ],
      0.153,
      side,
      0,
      0,
      s * 1.069,
      null,
      0.028,
    );
    b.slab(
      [
        [0.351, -0.883],
        [0.54, -0.621],
        [1.046, -0.348],
        [1.274, -0.514],
        [1.226, -0.857],
      ],
      0.045,
      yellow,
      0,
      0,
      s * 1.156,
    );
  }
  pin(b, 1.04, -0.53, 2.36, 0.16);
  for (let j = 0; j < 9; j++)
    b.cyl(1.412 * sin((j * TAU) / 9), -0.772, 1.412 * cos((j * TAU) / 9), 0.064, 0.148, steel, 6);
  b.finish(g, M.metal);
}
function constructBoom(g, M, weathered) {
  const b = new Batch();
  const outline = [
    [-0.26, -0.51],
    [6.6, 0.51],
    [8.2, 0.67],
    [14.78, -0.36],
    [15.32, -0.31],
    [15.44, 0.05],
    [15.2, 0.41],
    [8.01, 2.26],
    [6.7, 2.32],
    [0.08, 0.62],
    [-0.38, 0.31],
  ];
  b.slab(outline, 0.91, yellow, 0, 0, 0, null, 0.055);
  for (const s of [-1, 1]) {
    b.slab(
      [
        [0.1, -0.35],
        [6.68, 0.68],
        [8.14, 0.83],
        [14.82, -0.22],
        [14.97, 0.27],
        [7.83, 2.05],
        [6.87, 2.1],
        [0.1, 0.46],
      ],
      0.025,
      0xd5890e,
      0,
      0,
      s * 0.503,
    );
    b.slab(
      [
        [10, 1.15],
        [12.9, 0.43],
        [13.68, 0.48],
        [10.07, 1.48],
      ],
      0.019,
      0x383434,
      0,
      0,
      s * 0.532,
    );
    // The weld around the web plate and the half-round reinforcement
    // around the lift pin catch the raking light above the truck.
    for (let [a, d] of [
      [
        [0.22, 0.44],
        [6.87, 2.087],
      ],
      [
        [0.12, -0.34],
        [6.68, 0.686],
      ],
      [
        [8.14, 0.836],
        [14.84, -0.222],
      ],
      [
        [7.833, 2.039],
        [14.916, 0.279],
      ],
    ]) {
      b.line(v(...a, s * 0.515), v(...d, s * 0.515), 0.019, 0xf7b942, 6);
    }
    b.cyl(7.3, 0.78, 0.556 * s, 0.512, 0.094, side, 20, [HALF, 0, 0]);
    b.cyl(7.3, 0.78, 0.603 * s, 0.45, 0.04, 0xeea62e, 20, [HALF, 0, 0]);
    for (let j = 0; j < 6; j++) {
      const x = 7.3 + 0.368 * sin((j * PI) / 3),
        h = 0.78 + 0.368 * cos((j * PI) / 3);
      b.cyl(x, h, 0.644 * s, 0.049, 0.042, 0x886532, 6, [HALF, 0, 0]);
    }
    b.cable(
      [
        v(0.27, 0.85, 0.36 * s),
        v(6.78, 2.53, 0.36 * s),
        v(8.1, 2.49, 0.38 * s),
        v(13, 0.96, 0.41 * s),
        v(14.161, 0.816, 0.417 * s),
      ],
      0.057,
      0x28272a,
      17,
    );
    b.cable(
      [
        v(0.32, 0.98, 0.25 * s),
        v(6.77, 2.64, 0.22 * s),
        v(8.2, 2.61, 0.26 * s),
        v(13.2, 1.06, 0.26 * s),
        v(14.161, 0.812, 0.39 * s),
      ],
      0.045,
      steel,
      15,
    );
    b.box(6.99, 2.45, s * 0.27, 0.28, 0.4, 0.4, iron);
    for (let j = 0; j < 3; j++) {
      const x = 13.922 + j * 0.135;
      b.cyl(x, 0.835 - j * 0.018, 0.417 * s, j === 1 ? 0.113 : 0.094, 0.14, j === 1 ? 0x686464 : iron, 8, [
        0,
        0,
        HALF - 0.096,
      ]);
    }
    for (let x of [2.1, 4.96, 9.43, 12.06]) {
      const y = x < 6 ? 0.715 + x * 0.242 : 2.36 - (x - 8.01) * 0.263,
        a = x < 6 ? 0.238 : -0.258;
      b.round(x, y + 0.067, s * 0.321, 0.19, 0.281, 0.414, 0.027, iron, [0, 0, a]);
      b.box(x - 0.031, y + 0.18, s * 0.321, 0.142, 0.123, 0.329, 0x7d7972, [0, 0, a]);
      b.cyl(x - 0.03, y + 0.262, s * 0.314, 0.041, 0.046, 0xb7b3a5, 6, [0, 0, a]);
    }
  }
  pin(b, 0, 0, 1.54, 0.39);
  pin(b, boomLen, 0, 1.52, 0.35);
  pin(b, 7.3, 0.78, 1.91, 0.24);
  pin(b, 7.94, 2.26, 1.27, 0.19);
  if (weathered) wearTag(b, 1);
  b.finish(g, M.metal);
}
function constructStick(g, M, weathered) {
  const b = new Batch();
  b.slab(
    [
      [-1.56, -0.13],
      [-1.21, -0.46],
      [0.19, -0.65],
      [2.9, -0.47],
      [13.99, -0.24],
      [14.1, 0.052],
      [13.84, 0.29],
      [1.51, 0.81],
      [0.13, 0.73],
      [-1.52, 0.28],
    ],
    0.72,
    yellow,
    0,
    0,
    0,
    null,
    0.042,
  );
  for (let s of [-1, 1]) {
    b.slab(
      [
        [0.79, -0.51],
        [1.54, 0.68],
        [13.55, 0.23],
        [13.53, -0.19],
      ],
      0.04,
      0xd9971e,
      0,
      0,
      s * 0.419,
    );
    b.cyl(2.812, 0.905, s * 0.424, 0.097, 0.323, steel, 8, [0, 0, HALF]);
    b.cable([v(2.8, 0.91, s * 0.435), v(9, 0.54, s * 0.435), v(12, 0.4, s * 0.397)], 0.055, iron, 17);
    for (let x of [3, 6.7, 10.4]) b.box(x, 0.96 - x * 0.045, 0.434 * s, 0.12, 0.23, 0.16, steel);
    b.line(v(1.28, -0.85, s * 0.23), v(10.74, -0.56, s * 0.23), 0.047, iron);
    b.box(8, 0.127, s * 0.46, 0.77, 0.2, 0.049, 0x1e2020, [0, 0, -0.055]);
    b.box(7.88, 0.126, s * 0.49, 0.34, 0.14, 0.03, 0xcad3cd, [0, 0, -0.055]);
  }
  // The lamp rides behind the dipper, protected by two steel cheeks.
  b.slab(
    [
      [9.47, -0.26],
      [9.75, -1.28],
      [10.27, -1.461],
      [10.76, -0.37],
    ],
    0.523,
    iron,
    0,
    0,
    0,
    null,
    0.039,
  );
  b.round(10.078, -1.266, 0, 0.458, 0.567, 0.85, 0.069, 0x202425, [0, 0, 0.102]);
  for (let side of [-1, 1]) {
    b.cyl(9.892, -1.151, side * 0.351, 0.081, 0.239, steel, 9, [HALF, 0, 0]);
    b.cable(
      [v(9.734, -1.111, 0.29 * side), v(9.373, -1.061, 0.273 * side), v(9.038, -0.719, 0.261 * side)],
      0.027,
      black,
      7,
    );
  }
  for (let j = -2; j <= 2; j++) b.box(9.852, -1.282, j * 0.144, 0.091, 0.386, 0.046, 0x434549, [0, 0, 0.102]);
  for (let z of [-0.334, 0.334])
    for (let dy of [-0.177, 0.177]) b.cyl(9.831, -1.289 + dy, z, 0.033, 0.104, steel, 6, [0, 0, HALF]);
  const pane = new Batch();
  pane.box(10.307, -1.244, 0, 0.071, 0.431, 0.739, 0xffe2a3, [0, 0, 0.102]);
  for (let j = 0; j < 4; j++)
    b.box(10.39, -1.239, (j - 1.5) * 0.17, 0.03, 0.493, 0.022, steel, [0, 0, 0.102]);
  pane.finish(g, M.lamps || M.metal, false, false);
  pin(b, -1.28, 0, 1.22, 0.183);
  pin(b, 2.04, 0.7, 1.05, 0.21);
  pin(b, 12.71, 0.1, 1.112, 0.175);
  if (weathered) wearTag(b, 2);
  b.finish(g, M.metal);
}
export function excavator(parent, game, M) {
  const rig = group(parent, ...armBase.toArray()),
    boom = group(rig),
    stick = group(rig);
  const scoop = bucket(rig, M, !!game);
  const lines = [-1, 1].map((s) => jumper(rig, M.metal, s));
  const mount = group(rig);
  cradle(mount, M);
  constructBoom(boom, M, !!game);
  constructStick(stick, M, !!game);
  const lifts = [rod(rig, M, 0.192, yellow, !!game), rod(rig, M, 0.192, yellow, !!game)],
    crowd = rod(rig, M, 0.195, yellow, !!game),
    curl = rod(rig, M, 0.144, 0xcc8d23, !!game);
  const link1 = rod(rig, M, 0.102, steel),
    link2 = rod(rig, M, 0.101, steel);
  const local = (obj, x, y, z = 0) =>
    v(x, y, z).multiply(obj.scale).applyQuaternion(obj.quaternion).add(obj.position);
  // The film and the geological section have their own staged viewpoint.
  // The playable rig uses the joint pose directly, including the wrist pin.
  function articulate(S) {
    const p = S.arm.pose;
    rig.position.copy(p.hinge);
    rig.rotation.y = HALF + p.yaw;
    mount.scale.set(0.79, 0.82, 0.81);
    boom.scale.set(RIG.boom / boomLen, 0.697, 0.782);
    stick.scale.set(RIG.stick / stickLen, 0.754, 0.812);
    scoop.g.scale.setScalar(RIG.scoop);
    boom.rotation.z = p.boom;
    stick.rotation.z = p.stick;
    stick.position.copy(local(boom, boomLen, 0));
    scoop.g.position.set(p.fore - RIG.forward, p.y - RIG.height, 0);
    scoop.g.rotation.z = p.pitch;
    scoop.dirt.scale.y = maxLoad(S.B.load);
    scoop.dirt.visible = S.B.load > 0.1;
    updateHydraulics(0.65);
    return v(p.x, p.y, p.z);
  }
  function pose(B, override) {
    if (game) {
      rig.position.copy(armBase);
      for (const part of [mount, boom, stick, scoop.g]) part.scale.setScalar(1);
    }
    // Both staged shots supply an explicit point in scene coordinates.
    const tip = override;
    const distToCab = armBase.z;
    const dx = tip.x - armBase.x,
      dz = tip.z - distToCab;
    rig.rotation.y = -Math.atan2(dz, dx);
    const pitch = tip.pitch ?? 0;
    scoop.g.position.set(hypot(dx, dz), tip.y - armBase.y, 0);
    scoop.g.rotation.z = pitch;
    scoop.dirt.scale.y = maxLoad(B.load);
    scoop.dirt.visible = B.load > 0.5;
    let pin = local(scoop.g, 1, 2.29);
    let reach = hypot(pin.x, pin.y);
    // A full, curled bucket reaches a little farther than empty teeth on
    // the swing to the truck. Keep the wrist inside the arm's workspace.
    const reachable = clamp(reach, boomLen - stickLen + 0.02, boomLen + stickLen - 0.045);
    if (reach !== reachable) {
      const correction = pin.clone().multiplyScalar(reachable / reach - 1);
      scoop.g.position.add(correction);
      tip.add(correction.applyQuaternion(rig.quaternion));
      pin = local(scoop.g, 1, 2.29);
      reach = reachable;
    }
    const elev =
      Math.atan2(pin.y, pin.x) +
      Math.acos(clamp((boomLen ** 2 + reach ** 2 - stickLen ** 2) / (2 * boomLen * reach), -1, 1));
    boom.rotation.z = elev;
    const elbow = local(boom, boomLen, 0);
    stick.position.copy(elbow);
    stick.rotation.z = Math.atan2(pin.y - elbow.y, pin.x - elbow.x);
    updateHydraulics(1);
    return tip;
  }
  function updateHydraulics(length) {
    for (let line of lines) line.update(boom, stick);
    for (let i = 0; i < 2; i++) {
      const z = i ? -0.77 : 0.77;
      lifts[i](local(mount, 1.04, -0.53, z), local(boom, 7.3, 0.78, z), 4.07 * length);
    }
    crowd(local(boom, 7.94, 2.26), local(stick, -1.28, 0), 5.5 * length);
    const shank = local(stick, 12.71, 0.1),
      lug = local(scoop.g, 1.63, 2.29);
    const rocker = shank
      .clone()
      .lerp(lug, 0.5)
      .add(v(0.69, 0.58, 0));
    curl(local(stick, 2.04, 0.7), rocker, 7.62 * stick.scale.x);
    link1(shank, rocker, 2);
    link2(rocker, lug, 2);
  }
  function maxLoad(load) {
    return Math.max(0.05, load / CAP);
  }
  return {
    g: rig,
    pose,
    boom,
    stick,
    scoop,
    update() {
      return articulate(game.state);
    },
  };
}

// A single physical light occupies the housing above. Keep it in the
// scene when the arm is parked so tool changes reuse the same programs.
export function dipperLight(scene) {
  const lamp = new T.SpotLight(0xffc97a, 0, 12.55, 0.707, 0.64, 2);
  lamp.name = 'Bucket light';
  scene.add(lamp, lamp.target);
  return (rig, tip, F, on, section = false) => {
    if (section) {
      // Temporary task light across the section from the street lamp.
      // Keep the low face of the teeth distinct from the dark cut.
      lamp.position.copy(tip).add(v(5.63, 6.784, -6.223));
      lamp.target.position.copy(tip).add(v(-0.67, 1.147, 0.651));
      lamp.intensity = F.dark ? 567 : 224;
      lamp.distance = 21.95;
      return;
    }
    lamp.distance = 12.55;
    const lowered = 1 - smoothstep(tip.y, 3.417, 8.38);
    lamp.intensity = on
      ? (F.dark ? 238 : F.rain || F.hill || F.dusk ? 157 : 39) * (0.321 + 0.679 * lowered)
      : 0;
    if (!on) return;
    lamp.position.set(10.45, -1.312, 0);
    rig.stick.localToWorld(lamp.position);
    lamp.target.position.copy(tip);
    lamp.target.position.y -= 0.451;
    lamp.target.position.z += 0.278;
  };
}
