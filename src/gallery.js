import { excavation, crossing, touchTime, pavementTime } from './dig-shot.js';
import { mkrng } from './simulation.js';
// Service galleries in the film cut. Foreground collars are hollow all
// the way through the sleeve. Ties and concrete saddles follow the runs
// into the street, on the same Z axis as the framing above them.
import * as T from 'three';
import { v, Batch, tint, rgb, PI, TAU, HALF, sin, cos, lerp, clamp, max, min } from './geometry.js';
import { hazeLights } from './illumination.js';

const down = [HALF, 0, 0],
  along = [0, 0, HALF];
const gas = 0xefad1d,
  water = 0x1874be,
  electric = 0xb32617,
  fiber = 0xcc410b;
const bronze = 0x805839,
  iron = 0x584c3d,
  brass = 0xb48547,
  clay = 0x483422;
const mains = [
  [51.68, 4.328, -2.67, 0.364, gas],
  [48.311, 7.656, -3.062, 0.339, gas],
  [42.783, 3.121, -2.854, 0.693, gas],
  [40.383, 4.551, -2.732, 0.319, iron],
  [38.461, 5.147, -2.45, 0.816, water],
  [34.412, 6.782, -2.421, 0.34, water],
  [32.604, 6.745, -2.489, 0.396, water],
  [4.553, 5.493, -2.164, 0.713, electric],
  [5.021, 6.95, -3.227, 0.41, electric],
  [5.121, 7.971, -3.64, 0.388, electric],
  [3.239, 4.116, -2.11, 0.559, bronze],
  [0.512, 2.412, -2.011, 0.329, iron],
  [0.928, 5.114, -2.51, 0.255, iron],
  [9.459, 3.891, 0.121, 0.581, electric],
  [11.084, 6.757, -1.96, 0.27, iron],
];

function coupling(b, x, y, z, r, c, flange = false) {
  const cr = flange ? 1.246 : 1.098;
  b.cyl(x, y, z, r * 1.063, 0.377, tint(c, 0.74), 32, down, r * 1.063, true);
  for (let side of [-1, 1]) {
    b.cyl(x, y, z + side * 0.127, r * cr, 0.143, tint(c, 0.847), 32, down, r * cr, true);
    b.ring(x, y, z + side * 0.176, r * (cr - 0.065), r * 0.072, tint(c, 1.04), null, 32, 7);
  }
  b.cyl(x, y, z, r * 1.087, 0.048, 0x302620, 32, down, r * 1.087, true);
  if (flange)
    for (let i = 0; i < 12; i++) {
      const a = (TAU * (i + 0.5)) / 12;
      const u = x + r * 1.135 * sin(a),
        w = y + r * 1.135 * cos(a);
      b.cyl(u, w, z, 0.051, 0.548, iron, 7, down);
      for (let s of [-1, 1]) b.cyl(u, w, z + s * 0.234, 0.079, 0.071, 0x7b6c56, 6, down);
    }
}

function tube(b, x, d, start, r, c, rand) {
  const y = -d,
    len = 55;
  b.cyl(x, y, start + len / 2, r, len, c, 32, down, r, true);
  b.cyl(x, y, start + 2.13 * r, r * 0.896, 4.187 * r, tint(c, 0.08), 32, down, r * 0.886, true);
  b.cyl(x, y, start + 4.12 * r, r * 0.89, 0.016, 0x0e0a08, 28, down);
  b.ring(x, y, start + 0.012, r * 0.951, r * 0.061, tint(c, 0.917), null, 36, 7);
  b.ring(x, y, start + 0.216, r * 0.999, 0.017, tint(c, 0.59), null, 32, 5);
  b.ring(x, y, start + 0.238, r * 0.998, 0.012, tint(c, 1.27), null, 32, 5);
  const z = start + 2.633 + rand() * 4.63;
  for (const a of [z, z + 8.472, z + 17.373, z + 28.933, z + 39.28])
    coupling(b, x, y, a, r, c, r > 0.49 && c !== gas);
  for (let j = 0; j < 16; j++) {
    const depth = start + 0.2 + rand() * 15,
      a = rand() * TAU;
    b.cyl(
      x + r * sin(a),
      y + r * cos(a),
      depth,
      0.009,
      0.097 + 0.688 * rand(),
      tint(c, 0.33 + rand() * 0.53),
      4,
      down,
    );
  }
}

function riser(b, x, d, z, r, c) {
  b.cyl(x, -d, z, r * 1.117, 1.823, c, 26, down, r * 1.117, true);
  b.cyl(x, -d * 0.5 - 0.27, z, r * 0.711, d - 0.54, c, 22);
  for (let y of [-d * 0.5 - 0.3, -d + 0.721]) {
    b.cyl(x, y, z, r * 0.968, 0.25, tint(c, 0.742), 22);
    for (let s of [-1, 1]) b.cyl(x, y + 0.117 * s, z, r * 1.052, 0.067, tint(c, 0.971), 22);
  }
  b.cyl(x, -0.734, z, r * 1.123, 0.771, iron, 16);
  b.cyl(x, -0.932, z, r * 1.26, 0.142, 0x251d18, 16);
}

function cableTrays(b, light, r) {
  // A heavy bank on the right is sectioned cleanly. The other side
  // carries braided fiber above the return route of the blue fire main.
  const x = 9.93,
    y = -7.19,
    z = -3.28;
  const tray = 0x54463b;
  b.box(x, y - 0.721, 16.71, 2.327, 0.121, 40.322, tray);
  for (let s of [-1, 1]) {
    b.box(x + 1.061 * s, y - 0.534, 16.71, 0.083, 0.431, 40.322, tray);
    b.box(x + 0.896 * s, y - 0.096, 16.73, 0.055, 1.321, 39.663, tray);
  }
  for (let j = 0; j < 12; j++) b.box(x, y - 0.603, -2.531 + 2.09 * j, 2.213, 0.104, 0.171, 0x947554);
  for (let j = 0; j < 9; j++) {
    const radius = 0.219,
      X = x + 0.455 * ((j % 3) - 1),
      Y = y + 0.455 * (1 - Math.floor(j / 3));
    b.cyl(X, Y, z + 20, radius, 40, fiber, 18, down);
    b.ring(X, Y, z - 0.021, 0.192, 0.024, fiber, null, 16, 6);
    b.cyl(X, Y, z - 0.037, 0.161, 0.051, 0x311606, 16, down);
    if (j % 3) light.cyl(X, Y, z - 0.065, 0.05, 0.027, 0xdd6624, 9, down);
  }
  const left = 33.877;
  b.box(left, -7.938, 16.91, 6.74, 0.211, 39.84, 0x56473a);
  b.box(left, -8.437, 17.1, 6.65, 0.186, 40.03, 0x3f352e);
  for (let i = 0; i < 12; i++) {
    const x = 31.571 + 0.311 * i;
    const y = -7.627 - 0.112 * (i % 2);
    const z = -3.257 + r() * 0.47;
    const c = i % 3 === 2 ? 0xdd803a : i % 3 === 1 ? 0x74351a : 0xb76728;
    b.cable(
      [
        v(x, y, z),
        v(x + 0.107, y + 0.042, 1.5),
        v(x + 0.61, y - 0.05, 7),
        v(x - 0.77, y + 0.363, 15),
        v(x - 0.48, y + 0.723, 26),
      ],
      0.109,
      c,
      27,
      9,
    );
    b.cyl(x, y, z - 0.043, 0.134, 0.087, 0x482918, 12, down);
    light.cyl(x, y, z - 0.114, 0.065, 0.074, 0xee8037, 10, down);
  }
  for (let i = 0; i < 5; i++) {
    const x = 34.741 + i * 0.447;
    b.box(x, -8.162, -2.776, 0.457, 0.46, 0.251, 0x655344);
    b.cyl(x, -8.172, -2.943, 0.174, 0.121, 0x21140d, 14, down);
    for (let j = 0; j < 3; j++)
      b.cyl(
        x + 0.087 * sin(j * 2.094),
        -8.172 + 0.087 * cos(j * 2.094),
        -3.044,
        0.041,
        0.123,
        0xae7040,
        7,
        down,
      );
  }
}

function supports(b, r) {
  const aged = 0x716251;
  for (let [start, end, y] of [
    [40.566, 56.66, -4.994],
    [36.763, 40.652, -6.412],
    [0, 7.326, -8.616],
    [8.478, 11.471, -8.277],
  ]) {
    const w = end - start,
      x = (end + start) / 2;
    b.box(x, y, 19.733, w, 0.549, 44.741, aged);
    b.box(x, y + 0.288, 19.733, w + 0.058, 0.068, 44.922, 0x594637);
    b.box(x, y - 0.181, -2.754, w - 0.183, 0.096, 0.156, 0x766257);
    for (let s of [-1, 1]) {
      const u = x + (w * 0.5 - 0.342) * s;
      b.box(u, (y - 9.141) * 0.5, 18.65, 0.718, 9.141 + y, 42.626, 0x453a30);
      b.box(u, (y - 9.14) * 0.5, -2.703, 0.607, 9.14 + y, 0.151, 0x625142);
    }
    for (let j = 0; j < 6; j++) {
      const z = -1.031 + 6.53 * j;
      b.box(x, y + 0.369, z, w + 0.212, 0.07, 0.293, 0x433932);
      b.box(x, y - 0.499, z, w + 0.079, 0.311, 0.184, 0x493b2a);
    }
  }
  // Split metal hangers under each line tie it to a transverse beam.
  for (let j = 0; j < 5; j++) {
    const z = 0.23 + j * 8.974;
    for (const [x, d, start, r, c] of mains) {
      const h = x > 40.5 ? 4.611 : x > 36.75 ? 6.021 : x > 29 ? 7.806 : x > 7.315 ? 7.987 : 8.298;
      const top = h - d - r;
      if (top > 0.1 && top < 4.41) {
        const brace = Math.max(0.107, r * 0.46);
        b.box(x, -h + 0.5 * top, z, brace, top, 0.337, 0x594932);
        b.cyl(x, -d, z, r + 0.07, 0.211, 0x53483c, 20, down, r + 0.07, true);
        b.box(x, -h + 0.061, z, r * 2 + 0.109, 0.121, 0.72, 0x4e4234);
      }
    }
    for (let [x, y, w] of [
      [46.96, 4.61, 15.5],
      [38.65, 6.05, 3.78],
      [33.299, 7.84, 6.416],
      [4.226, 8.24, 6.979],
      [9.633, 7.9, 4.64],
    ]) {
      b.box(x, -y, z, w, 0.146, 0.589, 0x5c4d3e);
    }
  }
  // Yellow branches cross a concrete duct and feed the street risers.
  b.cyl(47.34, -4.073, 0.013, 0.275, 5.21, gas, 24, along);
  b.cable(
    [
      v(44.841, -4.073, 0.013),
      v(44.417, -4.073, 0.013),
      v(44.011, -4.042, 0.432),
      v(44.02, -4.024, 1.63),
      v(44.018, -4.07, 18.313),
    ],
    0.276,
    gas,
    24,
    16,
  );
  b.oval(50.013, -4.087, 0.015, 0.297, 0.309, 0.312, gas);
  b.cyl(49.964, -4.081, -0.41, 0.314, 2.924, gas, 24, down);
  b.cyl(50.927, -4.269, -1.86, 0.277, 2.024, gas, 24, along);
  b.oval(49.943, -4.116, -1.873, 0.359, 0.342, 0.343, gas);
  b.cyl(46.13, -3.286, 2.518, 0.433, 2.06, iron, 16);
  b.cyl(46.13, -2.31, 2.518, 0.511, 0.246, 0x837252, 18);
  for (let x of [43.356, 43.819]) {
    b.cyl(x, -3.118, 0.803, 0.233, 2.214, 0x46351c, 16);
    b.cyl(x, -4.052, 0.803, 0.295, 0.137, brass, 16);
  }
  b.cyl(42.737, -3.119, 0.808, 0.784, 0.683, 0x915724, 28, down, 0.783, true);
  for (let z of [0.487, 1.102]) b.ring(42.737, -3.12, z, 0.756, 0.071, 0xd69941, null, 30, 6);
  b.cyl(48.418, -7.001, 0.051, 0.193, 1.449, brass, 16);
  b.cyl(48.403, -6.476, 0.026, 0.275, 0.177, 0x523914, 16);
  b.box(48.432, -5.746, 0.044, 0.229, 1.304, 0.522, 0x413221);
  for (let z of [3.451, 9.414, 15.173]) b.box(46.271, -8.171, z, 8.401, 0.315, 0.85, 0x574637);
  b.box(45.081, -5.413, -2.673, 1.013, 0.253, 0.651, 0x8d7556);
  b.box(45.091, -7.651, -2.696, 0.975, 0.228, 0.677, 0x755843);
  b.cyl(45.537, -7.586, -2.799, 0.162, 1.715, 0x8b5941, 12, along);
  b.cable(
    [
      v(46.347, -7.586, -2.799),
      v(46.676, -7.586, -2.691),
      v(46.916, -7.586, -2.368),
      v(46.872, -7.587, 6.313),
    ],
    0.162,
    0x865434,
    16,
    9,
  );
  for (let x of [44.92, 45.251]) {
    for (let h of [5.497, 7.38]) b.cyl(x, -h, -2.854, 0.149, 0.144, 0xba8153, 9);
    b.box(x, -6.251, -2.771, 0.189, 0.135, 0.251, 0x715338);
    b.cyl(x, -6.211, -2.854, 0.072, 2.912, brass, 12);
    b.cyl(x, -7.632, 3.779, 0.075, 13.22, bronze, 10, down);
    b.oval(x, -7.585, -2.82, 0.107, 0.122, 0.113, brass);
  }
  for (let y of [6.72, 7.212]) {
    b.cyl(38.92, -y, 2.101, 0.164, 12.381, iron, 18, along);
    b.cyl(36.56, -y, 2.093, 0.194, 5.613, water, 16, along);
  }
  for (let k = 0; k < 8; k++) {
    const x = 29.919 + 1.29 * k;
    b.cyl(x, -3.15 - 1.201 * (k % 2), 18.34, 0.12, 36.25, k % 3 === 0 ? water : 0x2a2927, 10, down);
  }
  riser(b, 34.412, 6.782, 3.765, 0.358, water);
  riser(b, 31.113, 6.558, 10.14, 0.568, water);
  riser(b, 9.459, 3.891, 14.81, 0.581, electric);
  riser(b, 42.783, 3.121, 28.112, 0.693, gas);
  for (let i = 0; i < 4; i++) {
    const x = 39.621 + (i % 2) * 0.283,
      y = -5.051 - (i >> 1) * 0.778;
    b.box(x, y, 8.47, 0.157, 0.318, 22.886, aged);
  }
  b.box(34.817, -1.897, 8.951, 2.176, 2.723, 1.321, 0x6a512d);
  b.box(34.817, -1.901, 8.164, 1.724, 2.162, 0.384, 0x352b26);
  b.box(34.817, -1.841, 7.841, 1.49, 1.923, 0.314, 0x72593f);
  for (let x of [34.391, 35.29]) b.cyl(x, -4.511, 8.171, 0.144, 2.639, 0x4b4540, 10);

  // Short flanged branches on the ends that rise into the access vault.
  for (let s of [1, -1]) {
    b.cyl(9.462, -3.893, 1.574 + s * 0.173, 0.711, 0.146, 0xa62d1d, 26, down, 0.711, true);
    b.cyl(9.457, -2.884 + s * 0.123, 1.571, 0.489, 0.145, 0xc23b26, 22);
    b.cyl(9.457, -1.386 + s * 0.091, 1.571, 0.414, 0.101, 0x6a462f, 18);
  }
  b.cyl(9.457, -2.03, 1.571, 0.341, 2.94, electric, 22);
  b.cyl(35.119, -2.229, 2.681, 0.192, 3.286, water, 17);
  b.cyl(35.109, -3.692, 2.681, 0.24, 0.376, 0x194779, 18);
  b.cable(
    [v(35.117, -3.637, 2.681), v(35.117, -4.399, 2.681), v(34.438, -4.469, 2.677), v(34.467, -4.529, 3.671)],
    0.2,
    water,
    15,
    12,
  );
  // Upper pipe crossing over the sewer and the vertical steam riser.
  // The casting at street level is directly above the far elbow.
  // Frame the cut ends against the wall that flanks the excavation.
  for (let j = 0; j < 4; j++) {
    const a = 16.37,
      h = -1.383 - 0.279 * j;
    b.cyl(a, h, 0.412 + j * 0.157, 0.079, 8.299, j === 0 ? 0xb16e2e : 0x77442a, 10, along);
    b.cyl(13.296, h, 0.412 + j * 0.157, 0.121, 0.135, 0xb58547, 12, along);
    for (let x of [13.471, 16.763, 18.882]) b.box(x, h, 0.353 + j * 0.14, 0.11, 0.226, 0.348, 0x24252a);
  }
  b.box(15.893, -1.828, 1.917, 5.349, 2.46, 0.476, 0x453021);
  b.box(13.657, -1.885, 0.437, 0.413, 2.518, 1.296, 0x614029);
  for (let i = 0; i < 5; i++)
    b.box(13.621, -0.879 - i * 0.444, -0.379, 0.783, 0.434, 0.446, i % 2 ? 0x765035 : 0x583d2b);
  b.cable(
    [
      v(19.434, -0.176, 3.14),
      v(19.433, -0.94, 3.14),
      v(19.381, -1.677, 3.156),
      v(19.109, -1.967, 3.157),
      v(17.487, -1.991, 3.14),
      v(15.682, -1.963, 3.12),
      v(15.21, -1.921, 5.091),
      v(15.21, -1.921, 16.34),
    ],
    0.356,
    0xc58c53,
    42,
    16,
  );
  b.cyl(19.41, -1.298, -0.239, 0.292, 2.107, water, 22);
  for (let y of [-1.03, -1.369, -2.272]) b.cyl(19.41, y, -0.239, 0.384, 0.155, 0x235780, 18);
  b.cyl(19.41, -2.549, -0.239, 0.189, 0.6, iron, 16);
  b.box(18.942, -2.891, -0.198, 6.418, 0.239, 1.476, 0x634a39);
  b.box(23.986, -0.978, -0.576, 9.448, 0.577, 1.752, 0x4f3929);
  b.box(24.322, -1.327, -0.187, 9.335, 0.861, 1.172, 0x44332c);
  for (let x of [19.695, 29.071]) {
    b.box(x, -5.101, -1.673, 1.13, 7.904, 0.381, 0x422c26);
    for (let k = 0; k < 19; k++)
      b.box(
        x,
        -0.862 - 0.39 * k,
        -1.949,
        1.21 + r() * 0.216,
        0.371,
        0.259,
        tint(0x904d31, 0.411 + r() * 0.474),
      );
  }
  b.cyl(30.667, -2.784, 7.281, 0.395, 4.061, 0x245e93, 18);
  for (let y of [-1.897, -3.164]) b.cyl(30.667, y, 7.281, 0.498, 0.212, 0x486582, 18);
  // Recessed runs in the roof give the side channels reflected detail.
  for (let i = 0; i < 9; i++) {
    const x = i < 5 ? 1.037 + i * 0.865 : 49.018 + (i - 5) * 0.682;
    const y = i < 5 ? 1.147 + i * 0.166 : 1.494 + (i - 5) * 0.194;
    const c = i < 5 ? (i % 2 ? bronze : iron) : i % 2 ? 0x7a653e : 0x705b35;
    b.cyl(x, -y, 16, 0.121, 32, c, 12, down);
    for (let k = 0; k < 5; k++) b.cyl(x, -y, k * 5.84, 0.143, 0.224, 0x4a3822, 12, down);
  }
  // Crumbling pavement and mixed stone along the two open edges.
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 212; i++) {
      const x = lerp(-7, 60, (i + r() * 0.41) / 212);
      const z = -1.243 + j * 1.364 + r() * 0.631;
      const rr = 0.274 + r() * 0.489;
      b.rock(
        x,
        -0.624 + r() * 0.101,
        z,
        rr * 1.286,
        rr * 0.664,
        rr * 1.123,
        tint(0x5b422e, 0.36 + 0.816 * r()),
        [r() * 0.94, r(), r() * 0.39],
        i % 3 ? 0 : 1,
      );
    }
  b.box(26, -0.423, 23.121, 92, 0.383, 50.507, 0x483529);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 179; i++) {
      const x = lerp(-7.72, 59.78, (i + r() * 0.35) / 179),
        z = -2.411 + 1.811 * j + r() * 0.572;
      const radius = 0.25 + r() * 0.636;
      b.rock(
        x,
        -9.21 + 0.316 * sin(x * 1.514) + 0.475 * (r() - 0.45),
        z - 0.117,
        radius * 1.482,
        radius * 1.071,
        radius * 1.45,
        tint(0x493729, 0.39 + 0.64 * r()),
        [r(), r(), r()],
        i % 4 ? 0 : 1,
      );
    }
  b.box(26, -9.62, 19.86, 92, 1.483, 42.953, 0x30261d);
  b.box(-9.56, -5.262, 5.329, 8.619, 10.143, 14.749, 0x473321);
  for (let i = 0; i < 314; i++) {
    const x = -5.217 - 5.668 * r(),
      y = -0.536 - 8.893 * r(),
      s = 0.184 + 0.593 * r();
    b.rock(x, y, -1.989 - r() * 0.34, s * 1.59, s * 0.92, s * 0.772, tint(0x533725, 0.316 + 0.648 * r()), [
      r(),
      r(),
      r(),
    ]);
  }
  for (const x of [55.781, 28.914, 12.34, -4.872]) {
    b.box(x, -4.74, 18.198, 1.402, 8.782, 39.981, 0x41372a);
    for (let j = 0; j < 13; j++)
      b.box(
        x,
        -1.322 - j * 0.592,
        -1.709,
        1.58 + r() * 0.116,
        0.571,
        0.998,
        tint(0x50382a, 0.612 + r() * 0.65),
      );
  }
}
const fixtures = [
  [48.426, 1.626, 0.212, 0xffba59, 1.23],
  [44.656, 1.297, 11.137, 0xffa232, 0.849],
  [37.816, 1.924, 9.842, 0xffb458, 1.118],
  [2.784, 1.798, -1.873, 0xffbf64, 0.97],
  [52.935, 1.514, 23.729, 0xffa855, 1.411],
  [9.109, 1.69, 18.514, 0xff9156, 1.011],
];
function lamps(parent, b, light) {
  const accents = [];
  for (let [x, d, z, c, strength] of fixtures) {
    const y = -d;
    b.cyl(x, y + 0.479, z, 0.068, 1.151, iron, 8);
    b.cyl(x, y + 0.293, z, 0.264, 0.144, brass, 14, null, 0.167);
    b.cyl(x, y - 0.232, z, 0.181, 0.082, iron, 14);
    for (let i = 0; i < 5; i++)
      b.cyl(x + 0.179 * sin(i * 1.257), y, z + 0.179 * cos(i * 1.257), 0.014, 0.476, iron, 6);
    light.oval(x, y, z, 0.167, 0.279, 0.167, 0xffefa6, null, 10, 7);
    accents.push({ x, y, z, size: 6.334, color: c, strength: strength * 1.28 });
  }
  return hazeLights(parent, accents, { haze: 0.019 });
}

function finish(M, service = false) {
  const paint = new T.ShaderMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    uniforms: {
      earth: { value: M.earth.map },
      tap: { value: 0 },
      second: { value: -10 },
      first: { value: -10 },
    },
    vertexShader: `
      varying vec3 p,n,pigment;
      void main(){
        p=position;n=normal;pigment=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 p,n,pigment;
      uniform sampler2D earth;
      uniform float tap,first,second;
      void taskLight(vec3 origin,vec3 col,vec3 N,vec3 V,inout vec3 diffuse,inout vec3 spec){
        vec3 d=origin-p;
        float att=26./(9.+dot(d,d));
        vec3 L=normalize(d);
        float nl=max(dot(L,N),0.);
        diffuse+=col*att*(.12+.94*nl);
        float nh=max(dot(N,normalize(L+V)),0.);
        spec+=col*att*(.096*pow(nh,9.)+.434*pow(nh,66.));
      }
      void main(){
        ${service ? '' : `if (p.x > ${excavation.lo} && p.x < ${excavation.hi} && p.y > -3.25 && p.z < ${excavation.far}) discard;`}
        vec2 uv=p.xy+p.z*vec2(.526,.207);
        float s=texture2D(earth,uv*.653,-.62).g;
        float mass=texture2D(earth,uv*.161).r;
        float scratches=texture2D(earth,uv*vec2(3.27,.814),-.47).g;
        float delta=(s-.43)*.347+(scratches-.4)*.131;
        vec3 N=normalize(n+vec3(delta,delta*.64,-delta*.51));
        vec3 V=normalize(cameraPosition-p);
        float wear=clamp(.22+1.18*s+.64*mass+.7*(scratches-.41),.136,1.5);
        vec3 coat=mix(pigment,vec3(.041,.024,.007),.47*(1.-smoothstep(.19,.299,mass*.39+.61*s)));
        vec3 lights=vec3(.116,.101,.084),spec=vec3(0.);
        taskLight(vec3(48.426,-1.626,.212),vec3(1.,.559,.221),N,V,lights,spec);
        taskLight(vec3(44.656,-1.297,11.137),vec3(1.,.484,.181),N,V,lights,spec);
        taskLight(vec3(36.128,-2.29,6.11),vec3(.28,.559,1.),N,V,lights,spec);
        taskLight(vec3(30.331,-.726,12.88),vec3(.13,.39,.867),N,V,lights,spec);
        taskLight(vec3(2.784,-1.798,-1.873),vec3(1.,.573,.246),N,V,lights,spec);
        taskLight(vec3(9.416,-1.361,9.92),vec3(.983,.128,.043),N,V,lights,spec);
        float facing=clamp(.82*N.y-.4*N.z+.126,0.,1.);
        float sat=max(max(pigment.x,pigment.y),pigment.z)-min(min(pigment.x,pigment.y),pigment.z);
        float pipe=smoothstep(.083,.311,sat);
        float ao=1.-.874*smoothstep(2.4,26.,p.z);
        float noSun=smoothstep(-2.1,.874,p.z);
        ao*=1.-noSun*.29;
        float plateShadow=smoothstep(3.52,5.41,-p.y)*max(smoothstep(32.,37.,p.x),1.-smoothstep(7.,12.,p.x));
        ao*=mix(1.,.392,plateShadow*(1.-pipe));
        lights+=vec3(.23,.611,.871)*exp(-length(vec3((p.x-32.26)*.446,(p.y+2.21)*.431,(p.z-7.2)*.111)));
        lights+=vec3(.84,.111,.03)*exp(-length(vec3((p.x-9.12)*.231,(p.y+2.1)*.496,(p.z-9.2)*.124)));
        float shoulder=abs(N.x*.57+N.y*.814);
        float polish=pow(shoulder,28.)*.211+pow(shoulder,136.)*.275;
        ao*=1.-.62*smoothstep(7.564,10.33,-p.y);
        float fresnel=pow(max(0.,1.-abs(dot(N,V))),2.25);
        vec3 sharp=vec3(.108,.116,.145)*fresnel+.47*polish;
        vec3 shade=(.057+.381*facing)*coat+.582*lights*coat;
        shade+=coat*.283*smoothstep(.133,.891,N.y)*pipe;
        float amount=.069+.93*pipe;
        vec3 outLight=(shade+amount*(spec*.77+sharp*(.37+coat)))*wear*ao;
        outLight*=1.-.263*(1.-smoothstep(.614,.993,wear));
        outLight+=spec*.139*amount;
        float joint=pow(max(0.,1.-abs(p.y+.679)*1.39),2.);
        outLight+=vec3(.191,.086,.028)*joint*.239*wear;
        outLight*=mix(1.,.261,smoothstep(8.16,10.38,-p.y));
        outLight*=.58+.84*min(mass,.75);
        float radius=length((p-vec3(11.53,-3.052,-2.514))*vec3(.91,1.,.49));
        float cone=exp(-abs(first*26.-radius)*.241)*exp(-radius*.062);
        float sweep=exp(-abs(second*17.3-radius)*.317);
        float rim=exp(-abs(second*17.3-radius-3.462)*.772);
        outLight+=(.38*cone*(coat*1.287+vec3(.17,.104,.068))+(.746*sweep+.276*rim)*coat)*(.088+pipe)*wear*ao;
        outLight+=coat*.221*pipe*ao;
        ${
          service
            ? `outLight+=vec3(.86,.085,.021)*(.12+.49*max(0.,N.y)+.93*tap)*wear*smoothstep(.047,.283,pigment.r);
        outLight*=1.-smoothstep(-1.22,1.779,p.z);
        if (p.z > 1.779) discard;`
            : ''
        }
        gl_FragColor=vec4(outLight,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  return paint;
}

export function gallery(root, M) {
  const b = new Batch(),
    light = new Batch(),
    rand = mkrng(54742);
  for (const args of mains) tube(b, ...args, rand);
  supports(b, rand);
  cableTrays(b, light, rand);
  const tint = lamps(root, b, light);
  const surface = finish(M);
  b.finish(root, surface, false, false);
  light.finish(root, M.lamps, false, false);
  const exposed = new Batch(),
    armour = finish(M, true);
  const { x, d, end, r } = crossing;
  tube(exposed, x, d, end, r, 0xf53821, rand);
  exposed.ring(x, -d, end + 0.066, r * 0.976, 0.032, 0x74432c, null, 28, 5);
  exposed.ring(x, -d, end + 0.166, r * 0.999, 0.028, 0xd37231, null, 28, 5);
  const wire = new Batch();
  wire.cyl(x, -d, end + 0.151, r * 0.882, 0.081, 0x1d1111, 24, down);
  for (let j = 0; j < 3; j++) {
    const u = x + 0.197 * sin((TAU * j) / 3),
      h = -d + 0.197 * cos((TAU * j) / 3);
    wire.cyl(u, h, end + 0.066, 0.146, 0.144, 0x49322a, 16, down);
    wire.ring(u, h, end - 0.008, 0.126, 0.031, 0x302224, null, 16, 6);
    for (let k = 0; k < 7; k++) {
      const rad = k ? 0.074 : 0;
      wire.cyl(
        u + rad * sin((TAU * k) / 6),
        h + rad * cos((TAU * k) / 6),
        end - 0.006,
        0.033,
        0.081,
        k ? 0xc57c42 : 0xf4cb96,
        8,
        down,
      );
    }
  }
  wire.finish(root, M.lamps, false, false);
  exposed.finish(root, armour, false, false);
  return (t, s) => {
    tint(t);
    for (const mat of [surface, armour]) {
      mat.uniforms.tap.value = s?.tap || 0;
      mat.uniforms.first.value = t >= pavementTime ? t - pavementTime : -10;
      mat.uniforms.second.value = t >= touchTime ? t - touchTime : -10;
    }
  };
}
