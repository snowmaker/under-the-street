import { workwear, sweatshirt, ratchet, jacketSleeve } from './workwear.js';
import { hazeLights } from './illumination.js';
import { wiper } from './wiper.js';
import { joysticks, driveGrip } from './joysticks.js';
import * as T from 'three';
import { Batch, v, group, mesh, PI, TAU, HALF, cos, sin, lerp, tint, clamp, rgb } from './geometry.js';

const boot = 0x211d19,
  cloth = 0x383738,
  vest = 0xccbe2d,
  reflect = 0xc3c5b0,
  band = 0xd65d17;
const black = 0x181c1f,
  cap = 0xede9d9,
  trim = 0x525454,
  hair = 0x281f1b,
  skin = 0x966644;

// Loft elliptical rings with individual offsets for cloth, a curved shell
// and a seated pose. There is one seam on the front.
function loft(rows, n = 20, fold = 0, phase = 0) {
  const g = new T.BufferGeometry(),
    pos = [],
    uv = [],
    idx = [];
  for (let j = 0; j < rows.length; j++) {
    const [y, rx, rz, cz = 0, cx = 0] = rows[j];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU,
        df = fold * (0.63 * sin(a * 6 + phase) + 0.37 * cos(a * 4 + y * 7) + 0.42 * sin(3 * a - y * 12));
      pos.push(
        cx + rx * sin(a) * (1 + df),
        y + fold * 0.19 * sin(2 * a + phase),
        cz - rz * cos(a) * (1 + df),
      );
      uv.push(i / n, y * 0.5);
      if (j && i) {
        const k = j * (n + 1) + i;
        idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function stripe(b, c, rows, width) {
  for (let i = 1; i < rows.length; i++) {
    const [x, y, z] = rows[i - 1],
      [xx, yy, zz] = rows[i];
    b.face(
      v(x - width / 2, y, z),
      v(x + width / 2, y, z),
      v(xx + width / 2, yy, zz),
      v(xx - width / 2, yy, zz),
      c,
    );
  }
}

export function vestBody(b, near = false) {
  const torso = [
    [0.02, 0.515, 0.37, 0.05],
    [0.26, 0.566, 0.398, 0.03],
    [0.38, 0.538, 0.361, 0],
    [0.56, 0.525, 0.371, -0.03],
    [0.8, 0.578, 0.407, -0.05],
    [1.21, 0.642, 0.428, -0.104],
    [1.41, 0.694, 0.378, -0.12],
    [1.53, 0.58, 0.331, -0.14],
    [1.67, 0.254, 0.237, -0.15],
  ];
  const shirt = torso.map(([y, x, z, o]) => [y, x - 0.029, z - 0.025, o]);
  b.add(loft(shirt, 24, 0.032), cloth, 0, 0, 0);
  b.add(loft(torso, 32, 0.03), vest, 0, 0, 0);
  for (let s of [-1, 1]) {
    const path = torso
      .slice(0, -1)
      .map(([y, rx, rz, oz], i) => [s * rx * 0.651, y, oz + rz * 0.801 + 0.021 + 0.006 * cos(i * 3.2)]);
    path.push(
      [s * 0.402, 1.58, -0.05],
      [s * 0.422, 1.542, -0.314],
      [s * 0.405, 1.42, -0.45],
      [s * 0.372, 1.26, -0.49],
      [s * 0.347, 0.77, -0.389],
      [s * 0.334, 0.42, -0.346],
    );
    stripe(b, band, path, 0.233);
    stripe(
      b,
      reflect,
      path.map(([x, y, z], i) => [x, y + 0.006, z + (i < 8 ? 0.012 : -0.013)]),
      0.134,
    );
  }
  for (let d of [0.445, 0.73]) {
    const radius = d < 0.6 ? 0.558 : 0.59,
      dep = d < 0.6 ? 0.372 : 0.407;
    b.add(
      loft(
        [
          [d - 0.096, radius + 0.03, dep + 0.047, -0.022],
          [d + 0.094, radius + 0.029, dep + 0.041, -0.022],
        ],
        28,
        0.02,
      ),
      band,
      0,
      0,
      0,
    );
    b.add(
      loft(
        [
          [d - 0.063, radius + 0.047, dep + 0.053, -0.022],
          [d + 0.062, radius + 0.046, dep + 0.051, -0.022],
        ],
        28,
        0.02,
      ),
      reflect,
      0,
      0,
      0,
    );
  }
  // Folded hood, collar seam and neckline.
  if (near) sweatshirt(b, loft);
  else {
    b.add(
      loft(
        [
          [1.017, 0.179, 0.062, 0.313],
          [1.12, 0.344, 0.127, 0.287],
          [1.27, 0.486, 0.194, 0.239],
          [1.42, 0.537, 0.245, 0.185],
          [1.54, 0.57, 0.299, 0.134],
          [1.653, 0.553, 0.295, 0.104],
          [1.744, 0.461, 0.263, 0.059],
          [1.775, 0.344, 0.194, 0.049],
          [1.706, 0.269, 0.191, -0.024],
        ],
        24,
        0.055,
      ),
      cloth,
      0,
      0,
      0,
    );
    b.cable(
      [
        v(-0.49, 1.49, 0.205),
        v(-0.364, 1.28, 0.375),
        v(-0.158, 1.14, 0.412),
        v(0.12, 1.114, 0.415),
        v(0.35, 1.262, 0.388),
        v(0.47, 1.445, 0.295),
      ],
      0.018,
      0x464548,
      14,
      5,
    );
  }
  b.oval(0, 1.612, -0.123, 0.431, 0.151, 0.39, cloth, null, 16, 8);
  b.cyl(0, 1.81, -0.174, 0.228, 0.42, skin, 16);
}
export function head(b, finish, helmet = cap) {
  b.add(
    loft(
      [
        [-0.41, 0.13, 0.16, -0.157],
        [-0.35, 0.223, 0.243, -0.11],
        [-0.18, 0.279, 0.337, -0.032],
        [0.035, 0.321, 0.345, 0],
        [0.189, 0.322, 0.346, 0],
        [0.33, 0.26, 0.284, 0.018],
        [0.43, 0.113, 0.164, 0.01],
      ],
      24,
    ),
    skin,
    0,
    0,
    0,
  );
  b.oval(0, 0.012, 0.058, 0.331, 0.399, 0.332, hair, null, 22, 13);
  b.oval(0, -0.047, -0.359, 0.068, 0.102, 0.081, skin, null, 10, 7);
  b.oval(0, -0.211, -0.342, 0.072, 0.013, 0.01, 0x562e21, null, 9, 5);
  for (let s of [-1, 1]) {
    // Safety glasses wrap around the temples under the ear defenders.
    finish.oval(s * 0.141, 0.051, -0.318, 0.156, 0.083, 0.058, 0x242c2f, [0.06, -s * 0.4, -0.02], 16, 8);
    finish.line(v(s * 0.246, 0.073, -0.272), v(s * 0.334, 0.059, 0.06), 0.027, black);
    b.oval(s * 0.312, -0.037, 0.02, 0.069, 0.129, 0.077, skin);
    finish.oval(s * 0.361, -0.026, 0.041, 0.117, 0.226, 0.181, 0x1e1d1d, null, 16, 12);
    finish.oval(s * 0.418, -0.019, 0.041, 0.102, 0.194, 0.181, 0xd99631, null, 16, 12);
    finish.oval(s * 0.478, -0.021, 0.046, 0.046, 0.157, 0.143, 0x313235, null, 16, 10);
    finish.cable(
      [
        v(0.357 * s, 0.243, 0.031),
        v(0.469 * s, 0.222, 0.052),
        v(0.483 * s, 0.104, 0.034),
        v(0.512 * s, -0.006, 0.073),
      ],
      0.023,
      black,
      9,
      5,
    );
    finish.line(v(0.48 * s, 0.118, 0.035), v(0.533 * s, -0.018, 0.114), 0.016, trim);
    finish.cyl(0.527 * s, -0.009, 0.101, 0.031, 0.029, 0x736851, 9, [0, 0, HALF]);
  }
  finish.box(0, 0.06, -0.378, 0.12, 0.043, 0.04, black);
  finish.add(
    loft(
      [
        [0.046, 0.367, 0.414],
        [0.134, 0.373, 0.419],
        [0.2, 0.362, 0.412],
      ],
      24,
    ),
    black,
    0,
    0,
    0,
  );
  finish.round(0, 0.088, 0.411, 0.376, 0.108, 0.068, 0.022, 0x444241);
  finish.round(0, 0.099, 0.449, 0.143, 0.066, 0.043, 0.013, black);
  // Shell, slightly extended front peak, rolled rim, reinforcing ribs.
  finish.add(
    loft(
      [
        [0.157, 0.418, 0.462, -0.029],
        [0.191, 0.433, 0.487, -0.037],
        [0.235, 0.418, 0.463, -0.028],
        [0.36, 0.389, 0.427, -0.023],
        [0.494, 0.319, 0.338, -0.014],
        [0.581, 0.224, 0.242, -0.006],
        [0.621, 0.11, 0.125, -0.005],
        [0.628, 0.005, 0.006],
      ],
      32,
    ),
    helmet,
    0,
    0,
    0,
  );
  finish.add(
    loft(
      [
        [0.119, 0.44, 0.529, -0.087],
        [0.154, 0.461, 0.555, -0.095],
        [0.183, 0.439, 0.531, -0.078],
        [0.191, 0.399, 0.4],
      ],
      32,
    ),
    tint(helmet, 0.92),
    0,
    0,
    0,
  );
  for (const x of [-0.15, 0.15])
    finish.cable(
      [
        v(x, 0.277, 0.401),
        v(x, 0.492, 0.282),
        v(x, 0.606, 0.073),
        v(x, 0.596, -0.125),
        v(x, 0.485, -0.307),
        v(x, 0.271, -0.429),
      ],
      0.028,
      helmet,
      18,
      6,
    );
  for (let s of [-1, 1]) finish.box(s * 0.404, 0.192, 0.027, 0.082, 0.096, 0.212, tint(helmet, 0.74));
}
export function glove(b, p, s) {
  const { x, y, z } = p;
  b.oval(x + 0.01 * s, y + 0.048, z - 0.084, 0.146, 0.141, 0.209, 0x5c5142, [-0.26, 0, 0], 16, 10);
  b.oval(x + 0.103 * s, y + 0.066, z - 0.093, 0.063, 0.117, 0.164, 0x403c35, null, 12, 8);
  for (let k = 0; k < 4; k++) {
    b.oval(
      x,
      y + 0.164 - k * 0.061,
      z - 0.221,
      0.123,
      0.042,
      0.067,
      0x332e28,
      [-0.08, 0.21 * s, 0.13 * s],
      10,
      6,
    );
  }
  b.oval(x - 0.112 * s, y + 0.14, z - 0.096, 0.067, 0.072, 0.142, 0x6c5c48, [0.56, -0.26 * s, 0]);
}
// The glove and grip share a pivot above the rubber boot. Solve the
// elbow from the moving shoulder to the back of that glove in seat space.
function leverArm(g, body, chair, material, s) {
  const x = s * 0.716,
    z = -1.113;
  chair.round(x, -0.264, z, 0.506, 0.59, 0.67, 0.07, 0x272a2c);
  for (let i = 0; i < 6; i++)
    chair.cyl(
      x,
      0.007 + 0.065 * i,
      z,
      0.282 - i * 0.029,
      0.08,
      i % 2 ? 0x232221 : 0x141414,
      16,
      null,
      0.247 - i * 0.03,
    );
  const axis = group(g, x, 0.317, z),
    b = new Batch();
  b.cyl(0, 0.209, 0, 0.063, 0.467, 0x8d8985, 12);
  b.oval(0, 0.546, -0.017, 0.138, 0.29, 0.134, black, [0.174, 0, 0], 16, 10);
  b.oval(0, 0.769, -0.044, 0.164, 0.074, 0.129, 0x222322, [0.28, 0, 0], 16, 8);
  for (const k of [-1, 1])
    b.oval(k * 0.069, 0.825, 0, 0.049, 0.024, 0.054, k === 1 ? 0x924934 : 0x797269, [0.31, 0, 0], 9, 6);
  const hand = v(0, 0.5, 0.161);
  glove(b, hand, s);
  b.finish(axis, material);
  const upper = jacketSleeve(g, material, false, s, loft);
  const fore = jacketSleeve(g, material, true, s, loft);
  const shoulder = v(),
    elbow = v(),
    wrist = v(),
    reach = v();
  const basis = new T.Matrix4(),
    dx = v(),
    dy = v(),
    dz = v(),
    out = v(1, 0, 0);
  function place(part, a, b) {
    part.position.copy(a);
    dy.subVectors(b, a);
    part.scale.y = dy.length();
    dy.normalize();
    dz.crossVectors(out, dy).normalize();
    dx.crossVectors(dy, dz);
    part.quaternion.setFromRotationMatrix(basis.makeBasis(dx, dy, dz));
  }
  const humerus = 0.837,
    forearm = 0.712;
  function update(S) {
    driveGrip(axis, S, s);
    shoulder
      .set(0.655 * s, 1.339, -0.108)
      .applyQuaternion(body.quaternion)
      .add(body.position);
    wrist.copy(hand).applyQuaternion(axis.quaternion).add(axis.position);
    reach.subVectors(wrist, shoulder);
    const d = reach.length(),
      u = (humerus * humerus - forearm * forearm + d * d) / (2 * d);
    reach.multiplyScalar(1 / d);
    elbow.set(0.221 * s, -0.754, -0.199);
    elbow
      .addScaledVector(reach, -elbow.dot(reach))
      .setLength(Math.sqrt(Math.max(0, humerus * humerus - u * u)));
    elbow.add(shoulder).addScaledVector(reach, u);
    place(upper, shoulder, elbow);
    place(fore, elbow, wrist);
  }
  return { update, axis, shoulder, elbow, wrist };
}

export function operator(parent, M) {
  const g = group(parent, 23.74, 5.78, 14.61);
  const body = group(g),
    neck = group(body, 0, 2.181, -0.213);
  const b = new Batch(),
    c = new Batch(),
    helmet = new Batch(),
    pants = new Batch(),
    chair = new Batch();
  const jacket = workwear(M.fabric),
    hat = workwear(M.metal, true);
  vestBody(b, true);
  head(c, helmet);
  ratchet(helmet);
  const arms = [];
  for (let s of [-1, 1]) {
    const hip = v(0.298 * s, 0.012, -0.077),
      knee = v(0.423 * s, 0.034, -1.22),
      ankle = v(0.44 * s, -1.144, -1.464);
    pants.line(hip, knee, 0.258, 0x363a3e, 14, 0.213);
    pants.line(knee, ankle, 0.204, 0x2f3437, 14, 0.16);
    pants.oval(knee.x, knee.y, knee.z, 0.203, 0.21, 0.211, 0x353a3c);
    pants.round(ankle.x, ankle.y - 0.043, ankle.z - 0.19, 0.379, 0.343, 0.699, 0.107, boot);
    arms.push(leverArm(g, body, chair, jacket, s));
    chair.round(s * 0.885, 0.206, -0.167, 0.319, 0.181, 1.099, 0.07, 0x29282a);
    chair.box(s * 0.887, -0.104, -0.183, 0.233, 0.553, 0.662, 0x313032);
  }
  chair.round(0, -0.186, 0, 1.7, 0.413, 1.792, 0.19, black);
  chair.round(0, 0.36, 0.512, 1.526, 1.293, 0.321, 0.131, 0x292a28, [0.123, 0, 0]);
  chair.round(0, 0.384, 0.637, 1.413, 1.128, 0.162, 0.078, 0x17191b, [0.124, 0, 0]);
  chair.cyl(0, -0.798, 0, 0.464, 0.962, black, 14);
  chair.finish(g, M.metal);
  pants.finish(g, M.fabric);
  b.finish(body, jacket);
  c.finish(neck, jacket);
  helmet.finish(neck, hat);
  const update = (S) => {
    const t = S.t;
    body.rotation.x = -0.061 - 0.051 * clamp(S.B.vy / 174, -1, 1) + 0.006 * sin(t * 2.43);
    body.position.y = 0.006 * sin(t * 1.98);
    for (const arm of arms) arm.update(S);
    neck.rotation.y = clamp(-(S.B.x / 20 - 24.7) * 0.043 - g.rotation.y * 0.89, -0.724, 0.59);
    neck.rotation.x = -0.237 - 0.058 * clamp(S.B.y / 160, 0, 1);
  };
  return { g, update, arms };
}

export function cabin(root, camera, M, field = false) {
  const g = group(root),
    carrier = group(g, 28.22, 0, 14.61),
    tracks = group(carrier),
    house = group(carrier),
    exterior = group(house);
  const b = new Batch(),
    trimB = new Batch(),
    lamps = new Batch(),
    track = new Batch();
  const yellow = 0xdc9619,
    worn = 0xb47a16;
  const L = 4.31,
    pads = new Batch();
  for (let side of [-1, 1]) {
    const x = side * L;
    if (field) {
      pads.plane(x, 0.041, -0.385, 5.113, 14.917, 0xffffff, [-HALF, 0, 0]);
      pads.plane(x, 0.053, -0.157, 3.12, 14.479, 0xffffff, [-HALF, 0, 0]);
    }
    track.round(x, 1.062, 0, 1.96, 2.055, 10.653, 0.782, 0x2c2a27);
    track.box(x, 1.101, 0, 1.994, 1.624, 8.195, 0x17191a);
    for (let z of [-4.166, -2.354, -0.772, 0.783, 2.345, 4.167]) {
      const big = Math.abs(z) > 4,
        radius = big ? 0.912 : 0.663;
      const y = big ? 1.062 : 0.899;
      track.cyl(x, y, z, radius, 2.062, 0x433c32, 18, [0, 0, HALF]);
      track.cyl(x + side * 1.04, y, z, radius * 0.76, 0.15, 0x242321, 16, [0, 0, HALF]);
      track.cyl(x + side * 1.14, y, z, radius * 0.37, 0.23, worn, 12, [0, 0, HALF]);
    }
    for (let sign of [-1, 1]) {
      for (let j = 0; j <= 16; j++) {
        track.box(x, 1.123 + sign * 1.034, (j - 8) * 0.495, 2.235, 0.164, 0.443, 0x373432);
        track.box(x, 1.123 + sign * 1.105, (j - 8) * 0.495, 2.157, 0.081, 0.118, 0x53504b);
      }
      for (let j = -3; j <= 3; j++) {
        const a = j * 0.447;
        track.box(x, 1.112 + 1.04 * sin(a), sign * (4.177 + 1.034 * cos(a)), 2.235, 0.407, 0.164, 0x383532, [
          -a * sign,
          0,
          0,
        ]);
        track.box(
          x,
          1.112 + 1.137 * sin(a),
          sign * (4.177 + 1.14 * cos(a)),
          2.17,
          0.099,
          0.064,
          field ? 0x776c60 : 0x5a5449,
          [-a * sign, 0, 0],
        );
        // Raised grousers, recessed links and two dirty bolt heads either
        // side of the drive chain. Only the nose is seen from the cut.
        if (field && sign === -1)
          for (const s of [-1, 1]) {
            const y = 1.112 + 1.126 * sin(a),
              z = -(4.177 + 1.126 * cos(a));
            const ry = y + 0.118 * cos(a),
              rz = z + 0.118 * sin(a);
            track.box(x + 0.526 * s, ry, rz, 0.279, 0.119, 0.036, 0x1c1c1c, [a, 0, 0]);
            track.cyl(x + 0.521 * s, ry, rz, 0.049, 0.083, 0x928573, 6, [a + HALF, 0, 0]);
            track.box(x + 0.891 * s, y - 0.106 * cos(a), z - 0.106 * sin(a), 0.215, 0.193, 0.061, 0x504536, [
              a,
              0,
              0,
            ]);
            track.box(x + 0.997 * s, y - 0.161 * cos(a), z - 0.161 * sin(a), 0.093, 0.096, 0.077, 0x92897b, [
              a,
              0,
              0,
            ]);
          }
      }
    }
  }
  track.box(0, 1.63, 0, 7.619, 1.37, 6.321, 0x282825);
  track.cyl(0, 2.44, 0, 3.91, 0.59, black, 32);
  b.round(0, 3.143, 0.08, 10.819, 1.023, 9.159, 0.176, yellow);
  b.round(0, 4.58, 2.574, 10.72, 2.53, 4.84, 0.449, worn);
  b.round(0, 5.773, 2.632, 10.63, 0.541, 4.814, 0.17, yellow);
  b.round(1.75, 4.52, -1.604, 6.526, 2.188, 4.851, 0.238, yellow);
  b.box(0, 4.13, 5.03, 8.529, 0.923, 0.136, 0x242828);
  if (field) {
    // The intake grill, recessed service door and reflective corners sit
    // in the chase camera's foreground. Batch them into the steel shell.
    b.round(1.29, 6.067, 2.58, 6.717, 0.078, 3.651, 0.031, 0xb57718);
    b.round(1.29, 6.119, 2.58, 6.598, 0.081, 3.552, 0.032, 0xe49c29);
    b.round(1.81, 6.182, 2.57, 3.814, 0.088, 2.715, 0.041, 0x493b29);
    b.box(1.81, 6.232, 2.57, 3.539, 0.056, 2.498, 0x211f1e);
    for (let j = 0; j < 14; j++) {
      b.box(0.196 + j * 0.247, 6.29, 2.57, 0.136, 0.075, 2.504, 0x565049, [0, 0, -0.41]);
    }
    for (let x of [-1.577, 4.159])
      for (let z of [1.204, 3.977]) b.cyl(x, 6.182, z, 0.069, 0.043, 0x514837, 6);
    b.round(-0.991, 6.188, 2.054, 0.437, 0.076, 0.968, 0.037, 0x372f28);
    b.box(-0.991, 6.243, 2.054, 0.081, 0.036, 0.701, 0x847c6b);
    for (let sign of [-1, 1]) {
      b.round(sign * 5.37, 4.587, 2.551, 0.047, 1.944, 3.627, 0.021, 0x80541c);
      b.round(sign * 5.398, 4.587, 2.551, 0.058, 1.874, 3.501, 0.027, 0xbb741a);
      b.box(sign * 5.432, 4.6, 2.342, 0.053, 1.35, 2.136, 0x2f2b24);
      for (let j = 0; j < 6; j++)
        b.box(sign * 5.484, 4.068 + 0.206 * j, 2.342, 0.127, 0.111, 2.197, 0x64481f, [0, 0, 0.37 * sign]);
      b.round(4.29 * sign, 4.97, 5.02, 1.179, 0.422, 0.151, 0.068, 0x181a19);
      lamps.box(4.18 * sign, 4.97, 5.112, 0.76, 0.224, 0.046, 0xef4331);
      lamps.box(4.68 * sign, 4.97, 5.112, 0.207, 0.224, 0.046, 0xffb347);
      for (let j = 0; j < 4; j++)
        b.box(sign * (0.613 + j * 0.89), 4.14, 5.106, 0.392, 0.797, 0.031, 0xecaf34, [0, 0, -sign * 0.522]);
    }
  }
  b.box(0.43, 4.579, -4.078, 3.066, 0.985, 0.146, black);
  for (let j = 0; j < 11; j++) b.box(0.43 + (j - 5) * 0.239, 4.579, -4.157, 0.115, 0.899, 0.19, 0x41413f);
  for (let s of [-1, 1]) {
    b.round(3.912 + s * 1.166, 4.22, -2.002, 0.39, 1.803, 3.712, 0.114, worn);
    b.cyl(3.912 + s * 1.39, 4.053, -2.21, 0.391, 0.137, steelColor(), 16, [0, 0, HALF]);
  }
  b.cyl(0.91, 6.534, 1.767, 0.183, 2.546, 0x34302c, 16);
  b.cyl(0.91, 6.219, 1.767, 0.272, 1.66, 0x524f49, 16);
  b.cyl(0.91, 7.833, 1.767, 0.267, 0.131, black, 16, [0.28, 0, 0]);
  b.box(-3.11, 4.014, -1.785, 4.62, 0.764, 5.203, black);
  b.round(-3.11, 4.429, -3.92, 4.49, 0.569, 0.823, 0.116, yellow);
  for (let x of [-4.783, -1.428]) {
    b.box(x, 4.301, -4.403, 0.861, 0.404, 0.179, ironColor());
    lamps.box(x, 4.301, -4.509, 0.728, 0.22, 0.057, 0xffdfa4);
  }
  for (let x of [-5.19, -0.794])
    for (let z of [-4.08, 1.469]) {
      const start = v(x, 4.339, z),
        end = v(x, 9.403, z + (z < 0 ? 0.486 : -0.12));
      trimB.beam(start, end, 0.174, 0.17, 0x232729);
      trimB.beam(v(x + 0.094, 4.33, z), v(x + 0.094, 9.403, end.z), 0.093, 0.093, 0x42403b);
    }
  trimB.round(-3.017, 9.542, -1.114, 4.983, 0.41, 5.593, 0.128, 0x242629);
  trimB.round(-3.017, 9.746, -1.114, 4.856, 0.19, 5.448, 0.074, yellow);
  trimB.cyl(-4.626, 9.926, 0.536, 0.258, 0.212, black, 12);
  trimB.cyl(-4.626, 10.183, 0.536, 0.211, 0.382, 0xffab2a, 14);
  for (let x of [-4.79, -1.228]) {
    trimB.round(x, 9.434, -3.933, 0.782, 0.597, 0.496, 0.098, 0x2f3335);
    trimB.box(x, 9.434, -4.199, 0.635, 0.431, 0.093, 0xfde1ab);
    trimB.cyl(x, 9.393, -4.273, 0.157, 0.054, 0xfff9d6, 12, [HALF, 0, 0]);
  }
  // Protective cowl, grab rails, wiper, hinges and service hatch.
  trimB.box(-3.007, 4.651, -4.31, 4.314, 0.761, 0.262, 0x333637);
  trimB.box(-3.007, 4.637, -4.459, 4.086, 0.528, 0.093, 0xca891c);
  for (let i = 0; i < 7; i++) trimB.box(-4.747 + i * 0.631, 4.539, -4.518, 0.311, 0.079, 0.039, 0x593d22);
  for (let s of [-1, 1]) {
    const x = -3.016 + s * 2.021;
    trimB.line(v(x, 4.816, -4.29), v(x, 9.347, -3.831), 0.072, 0x0c1112, 9);
    trimB.line(v(x, 4.816, -4.387), v(x, 9.347, -3.894), 0.025, 0x8c8a79, 6);
    for (let y of [5.271, 7.37, 8.761])
      trimB.cyl(x, y, -4.484 + (y - 4.783) * 0.108, 0.091, 0.065, 0xa79787, 6, [HALF, 0, 0]);
    trimB.box(-3.009, 6.011, -4.222, 4.079, 0.103, 0.162, 0x121619, [-0.101, 0, 0]);
  }
  trimB.line(v(-4.633, 5.73, -4.423), v(-3.808, 7.621, -4.228), 0.041, black);
  trimB.line(v(-3.663, 6.402, -4.352), v(-3.931, 8.774, -4.098), 0.065, 0x222428);
  trimB.line(v(-5.159, 8.644, -3.852), v(-5.869, 8.46, -4.292), 0.067, 0x8a928d);
  trimB.round(-5.891, 8.257, -4.343, 0.539, 0.956, 0.225, 0.089, black);
  trimB.line(v(-5.113, 8.338, -3.86), v(-5.871, 8.131, -4.282), 0.042, 0x333331);
  trimB.line(v(-4.966, 5.684, -4.434), v(-5.52, 5.398, -4.448), 0.064, 0xe6a525);
  trimB.line(v(-5.52, 5.398, -4.448), v(-5.52, 3.578, -4.448), 0.064, 0xe6a525);
  trimB.line(v(-5.52, 3.578, -4.448), v(-4.97, 3.476, -4.43), 0.064, 0xe6a525);
  for (let j = 0; j < 5; j++) {
    trimB.box(1.211 + j * 0.589, 4.637, -4.159, 0.069, 1.313, 0.108, 0x1d2226);
    trimB.box(1.193 + j * 0.589, 4.635, -4.213, 0.016, 1.247, 0.094, 0xa76d20);
  }
  trimB.round(-3.088, 6.479, 0.926, 2.25, 2.72, 0.483, 0.176, 0x293036, [-0.153, 0, 0]);
  trimB.round(-3.088, 8.023, 1.127, 1.438, 0.738, 0.421, 0.154, 0x313235);
  trimB.box(-3.081, 5.467, 1.245, 4.446, 2.313, 0.254, 0x352e22);
  if (field) {
    trimB.round(-3.061, 4.57, -1.793, 4.162, 0.244, 3.782, 0.076, 0x313236);
    trimB.round(-3.069, 4.702, -0.034, 1.688, 0.974, 1.23, 0.093, 0x242428);
    for (let sign of [-1, 1]) {
      const x = -3.046 + sign * 0.61;
      trimB.box(x, 4.767, -2.123, 0.703, 0.223, 1.123, 0x191b1b, [0.437, 0, 0]);
      for (let j = 0; j < 5; j++)
        trimB.box(x, 5.057 - 0.089 * j, -2.429 + 0.18 * j, 0.684, 0.035, 0.047, 0x675d4f, [0.437, 0, 0]);
    }
  }
  trimB.finish(exterior, M.metal);
  const fx = group(exterior);
  const glow = hazeLights(
    fx,
    [
      ...[-4.79, -1.228].map((x) => ({
        x,
        y: 9.419,
        z: -4.301,
        size: 3.061,
        color: 0xffdb9b,
        strength: 0.651,
      })),
      { x: -4.626, y: 10.189, z: 0.529, size: 3.374, color: 0xff9636, strength: 1.092 },
    ],
    { haze: 0.004 },
  );
  b.finish(house, M.metal);
  if (field) {
    for (let i = 0; i < track.uv.length; i += 2) track.uv[i] = -31;
    pads.finish(tracks, M.shade, false, false);
  }
  track.finish(tracks, field ? M.metal : M.solid);
  lamps.finish(house, M.lamps, false, false);
  const seat = operator(g, M);
  // The shoulder camera sits outside the open side of the cab. A cut-away
  // floor, seat mount and hydraulic controls hold the driver above the tracks.
  const foot = group(seat.g, -0.53, 0, 1.38),
    deck = new Batch();
  foot.scale.x = 0.78;
  deck.round(0, -1.449, -0.18, 3.72, 0.32, 5.88, 0.091, 0x292e30);
  deck.round(-0.138, -1.654, -0.13, 4.11, 0.246, 6.24, 0.092, 0xc7861f);
  deck.round(0.07, -1.18, 0.093, 1.68, 0.34, 1.83, 0.072, 0x343638);
  for (let i = 0; i < 4; i++) deck.box(0.832, -1.044 + i * 0.12, 0.03, 0.143, 0.064, 1.79, 0x131718);
  deck.box(1.51, -1.322, -0.09, 0.087, 0.093, 5.72, 0x6a695d);
  deck.box(1.235, -0.94, -1.057, 0.31, 0.83, 1.79, 0x17191a);
  deck.round(1.214, -0.538, -1.034, 0.332, 0.096, 1.84, 0.042, 0x3f413e);
  for (let i = 0; i < 6; i++)
    deck.box(1.236, -0.46, -1.7 + i * 0.18, 0.17, 0.072, 0.141, i === 2 ? 0xa1422d : 0x202221);
  for (let i = 0; i < 14; i++) deck.box(0.235, -1.27, -2.8 + i * 0.11, 1.75, 0.034, 0.062, 0x0d1012);
  deck.line(v(-0.83, -1.29, 1.3), v(-0.83, 1.67, 1.3), 0.076, 0x1a1f22);
  deck.line(v(0.91, -1.29, 1.3), v(0.91, 1.67, 1.3), 0.076, 0x1a1f22);
  deck.line(v(-0.83, 1.67, 1.3), v(0.91, 1.67, 1.3), 0.076, 0x24272b);
  deck.finish(foot, M.metal, false, true);
  // Through a tall screen the eye can see below both armrests. Connect
  // the exposed bearing, step and floor without blocking the grade plane.
  const platform = group(g, 28.09, 0, 12.44);
  const base = new Batch();
  base.round(0, 1.967, 0.83, 11.45, 0.792, 5.781, 0.268, 0x292a2b);
  for (const side of [-1, 1]) {
    base.round(4.441 * side, 1.176, 0.67, 2.472, 1.989, 6.721, 0.586, 0x202022);
    for (let j = 0; j < 7; j++)
      base.box(4.441 * side, 2.164, -1.618 + 0.44 * j, 2.46, 0.091, 0.233, 0x46433f);
  }
  base.round(-0.229, 2.421, 1.67, 12.021, 0.362, 6.68, 0.144, 0xce8610);
  base.round(-0.36, 2.68, 1.97, 11.68, 0.25, 5.29, 0.091, 0x473829);
  base.round(4.096, 2.58, 0, 3.462, 0.31, 3.83, 0.135, 0xd89724);
  base.cyl(4.063, 2.73, -0.055, 1.794, 0.29, 0x373435, 32);
  base.cyl(4.063, 2.844, -0.055, 1.74, 0.127, 0x14191b, 32);
  base.round(-4.927, 3.675, 1.184, 2.739, 2.129, 3.468, 0.193, 0x282b2c);
  base.round(-0.575, 3.022, 2.324, 6.02, 0.748, 4.388, 0.173, 0x353336);
  base.round(-0.364, 3.35, 2.198, 6.191, 0.23, 4.293, 0.113, 0xdd991c);
  base.round(-0.719, 3.45, 2.102, 4.531, 0.166, 3.544, 0.078, 0x343639);
  for (let j = 0; j < 9; j++) {
    base.box(-0.706, 3.537, 0.737 + j * 0.322, 4.014, 0.073, 0.094, 0x555654);
  }
  for (let side of [-1, 1]) {
    const x = -0.663 + side * 2.603;
    base.line(v(x, 3.42, 0.491), v(x, 3.962, 0.491), 0.061, black);
    base.line(v(x, 3.962, 0.491), v(x, 3.962, 3.947), 0.061, black);
    for (let j = 0; j < 4; j++) base.cyl(x, 3.47, 0.48 + j * 0.534, 0.083, 0.043, trim, 6);
  }
  base.box(-0.681, 2.632, -1.158, 6.882, 0.058, 0.211, 0x37383a);
  base.box(-0.678, 2.718, -0.986, 6.89, 0.148, 0.11, 0x615e52);
  for (let s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = -0.62 + s * (1.64 + j * 0.549);
      base.cyl(x, 2.659, -0.734, 0.094, 0.113, 0x22262a, 10);
      base.cyl(x, 2.72, -0.734, 0.071, 0.064, 0x928a79, 6);
    }
  }
  for (let i = 0; i < 19; i++) {
    const dx = 0.641 * Math.sin(i * 5.52) + 0.52 * Math.cos(i * 3.374);
    base.box(dx - 0.425, 2.617, -1.477, 0.032 + 0.25 * Math.abs(dx), 0.051, 0.066, 0x867557, [
      0,
      0.34 * dx,
      0,
    ]);
  }
  for (let k = 0; k < 5; k++) base.box(-4.931, 4.718, k * 0.187 + 0.442, 2.09, 0.093, 0.09, 0x141516);
  base.finish(platform, M.metal, false, true);
  const frame = group(camera);
  frame.matrixAutoUpdate = false;
  const glass = group(frame);
  const housing = new Batch();
  // A camera-space windshield keeps the usable work area free on short screens.
  for (let s of [-1, 1]) {
    housing.line(v(s * 1.284, -1.25, -2.02), v(s * 1.676, 1.14, -1.96), 0.059, 0x242525, 12);
    housing.line(v(s * 1.221, -1.28, -2.02), v(s * 1.607, 1.14, -1.96), 0.017, 0x575851, 9);
    housing.line(v(s * 1.727, -1.16, -2.02), v(s * 1.868, 1.2, -1.96), 0.076, black, 10);
    // Rounded side consoles sit under the joystick gaiters. Recess the
    // defogger slots and rim so the silhouette clears the far stake.
    housing.round(s * 1.47, -1.162, -2.018, 1.059, 0.494, 0.527, 0.067, black);
    housing.round(s * 1.46, -0.956, -2.033, 1.065, 0.134, 0.52, 0.063, 0x494945);
    for (let j = 0; j < 6; j++) {
      const x = s * (1.005 + 0.029 * j);
      housing.box(x, -0.888, -2.025, 0.017, 0.007, 0.271, 0x141719, [0, s * 0.075, 0]);
      housing.box(x + s * 0.008, -0.887, -2.024, 0.004, 0.004, 0.27, 0x857f6f, [0, s * 0.075, 0]);
    }
    for (let dz of [-0.174, 0.174]) {
      housing.cyl(s * 1.11, -0.89, -2.033 + dz, 0.016, 0.008, 0x1d1f1d, 9);
      housing.cyl(s * 1.11, -0.884, -2.033 + dz, 0.011, 0.004, 0x918577, 6);
    }
  }
  housing.box(0, -1.03, -2.118, 3.63, 0.14, 0.192, 0x202425);
  housing.box(0, 1.13, -1.969, 3.91, 0.207, 0.359, black);
  housing.line(v(-1.803, 1.016, -1.992), v(1.797, 1.016, -1.992), 0.029, 0x454746, 12);
  const windscreen = housing.finish(glass, M.metal, false, false);
  const sticks = joysticks(glass, M),
    wipe = wiper(glass);
  const edge = group(frame);
  const rails = new Batch();
  for (let s of [-1, 1])
    rails.line(
      v((s > 0 ? 1.849 : 1.72) * s, -1.13, -2.052),
      v((s > 0 ? 1.91 : 1.81) * s, 1.189, -2.047),
      0.063,
      0x262423,
      12,
    );
  rails.box(0, 1.125, -2.01, 3.95, 0.162, 0.33, black);
  rails.finish(edge, M.metal, false, false);
  function update(S, preset, reduce = false) {
    const view = preset.name;
    const cab = view === 'cab',
      third = view === 'operator';
    // Angle the seat toward the truck. The right control must stay clear
    // of the trench all the way to the left flag, even at full depth.
    // For a job close to the truck, sit a little lower and turn the
    // seat toward that end. Lock the slide for the entire shift.
    const left = S.box ? clamp((21.1 - S.box.x1) / 2.74, 0, 1) : 0;
    if (third) {
      seat.g.position.set(21.973 - 0.756 * left, 6.283 - 0.641 * left, 11.602 + 0.513 * left);
      seat.g.rotation.y = 0.434 + 0.418 * left;
    } else {
      seat.g.position.set(25.14, 5.78, 14.61);
      seat.g.rotation.y = 0;
    }
    if (S.arm && !['xray', 'deep'].includes(view)) {
      // Tracks stay planted. The counterweight, seat and boom swing
      // together around the center of the bearing.
      const { base, pose: p } = S.arm;
      const yaw = (house.rotation.y = p.yaw);
      carrier.position.set(base.x, 0, base.z);
      // Apply non-uniform dimensions in the rotating frame, not in world space.
      house.scale.set(0.653, 0.91, 0.78);
      tracks.scale.set(0.653, 0.91, 0.78);
      seat.g.position.set(base.x - 1.96 * cos(yaw), 5.26, base.z + 1.96 * sin(yaw));
      seat.g.rotation.y = yaw;
      seat.g.scale.setScalar(0.91);
    } else {
      carrier.position.set(28.22, 0, 14.61);
      house.rotation.y = 0;
      for (const o of [house, tracks, seat.g]) o.scale.setScalar(1);
    }
    seat.update(S);
    seat.g.visible = !cab && view !== 'grade' && view !== 'wand' && (!third || S.started || S.i !== 0);
    foot.visible = third;
    platform.visible = !S.arm && (third || cab) && camera.aspect < 1.47;
    carrier.visible = !cab && !third && view !== 'grade' && view !== 'wand';
    exterior.visible = !third;
    fx.visible = S.scene?.light === 'night' || S.scene?.light === 'dusk' || !!S.scene?.rain;
    if (fx.visible) glow(S.t);
    glass.visible = cab;
    edge.visible = third;
    // Keep the hands, window seal and wiper fixed when the lens rises.
    const lens = camera.projectionMatrix.elements;
    frame.matrix.elements[9] = -lens[9] / lens[5];
    frame.matrixWorldNeedsUpdate = true;
    const sz = Math.tan((camera.fov * PI) / 360) * 2;
    for (let part of [glass, edge]) part.scale.set((sz * camera.aspect) / 1.77778, sz, 1);
    if (cab) {
      // Preserve the view down the left jamb to the truck on a tall phone.
      windscreen.scale.x = 1 + clamp((1.58 - camera.aspect) * 0.087, 0, 0.084);
      sticks(S, camera.aspect);
      wipe(S, reduce);
    }
  }
  return { g, glass, edge, seat, update };
}
function steelColor() {
  return 0x827e73;
}
function ironColor() {
  return 0x343536;
}
