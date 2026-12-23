// Downtown, seen from the surface and again from the open face of the cut.
// The last block compresses the skyline at the horizon for the low cab view.
import * as T from 'three';
import { v, rgb, Batch, group, tint, clamp, lerp, min, max, PI, HALF, cos, sin } from './geometry.js';
import { tile } from './streetsigns.js';
import { mkrng } from './simulation.js';

const brass = 0xcf9b51,
  granite = 0x776e67,
  iron = 0x292b2e,
  trim = 0xc4ac86;

// Keep the white beacon inside the cab roof and above the signal heads
// when the camera turns around for the cutaway. The film has its own lot.
export const summit = (sign) => v(sign > 0 ? 53 : 22.33, 62.88, 368 * sign);

function pyramid(b, glow, sign, p = summit(sign)) {
  const base = 6.08;
  const point = (f, h, side = 0) => {
    const sideLength = (1 - h) * 10.913 + 0.021;
    const local = [
      [-1, -f],
      [-f, 1],
      [1, f],
      [f, -1],
    ][side % 4];
    return v(p.x + local[0] * sideLength, lerp(base, p.y, h), p.z + local[1] * sideLength);
  };
  const segment = (a, d, u, l, r, col) => {
    b.face(point(l, a, u), point(r, a, u), point(r, d, u), point(l, d, u), col);
  };
  const seed = mkrng(3145);
  // Thin white piers run unbroken to the pale metal crown.
  for (let k = 0; k < 4; k++) {
    const face = k === 1 || k === 3;
    const white = face ? 0xb2ad9d : 0x777b83;
    for (let s of [-1, 1]) {
      segment(0, 0.826, k, s * 0.873, s, white);
      segment(0.826, 1, k, s * 0.71, s, 0xe4eeff);
    }
    for (let j = 0; j < 36; j++) {
      const a = (j / 36) * 0.826,
        d = ((j + 1) / 36) * 0.826;
      segment(a, lerp(a, d, 0.344), k, -0.878, 0.878, face ? 0x69656b : 0x656269);
      for (let i = 0; i < 6; i++) {
        const c =
          seed() < 0.27
            ? tint(seed() < 0.29 ? 0xffca82 : 0xe5e2ce, 0.32 + seed() * 0.43)
            : tint(face ? 0x32323b : 0x202533, 0.77 + seed() * 0.55);
        segment(lerp(a, d, 0.344), d, k, -0.875 + (i * 1.75) / 6, -0.875 + ((i + 1) * 1.75) / 6, c);
      }
    }
    segment(0.826, 1, k, -0.714, 0.714, face ? 0xdaedff : 0x96add4);
    segment(0.797, 0.819, k, -0.916, 0.916, 0xeee8d6);
  }
  for (let side of [-1, 1]) {
    const h = lerp(base, p.y, 0.69);
    const x = p.x + side * 4.407;
    b.box(x, h - 9.39, p.z, 0.92, 18.79, 4.911, side === 1 ? 0x86828a : 0x4d4e5a);
    b.box(x + side * 0.467, h - 9.39, p.z, 0.116, 18.786, 4.991, 0xb2b1aa);
    b.box(x, h + 0.067, p.z, 1.046, 0.219, 4.973, 0xfde5b4);
  }
  b.cyl(p.x, p.y - 0.34, p.z, 0.199, 1.179, 0xd5e6ff, 8);
  b.oval(p.x, p.y + 0.283, p.z, 0.313, 0.354, 0.313, 0xffc885, null, 8, 5);
  glow.push({ x: p.x, y: p.y + 0.14, z: p.z, size: 7.11, color: 0xb8ddff, strength: 1.287 });
}

function tower(b, art, glow, x, z, ground, w, h, d, t, sign, rng, crown = false) {
  const top = ground + h;
  const nearZ = z - sign * (d * 0.5 + 0.018);
  const trimColor = [0x3f4858, 0x2e3541, 0x353942, 0x404253][t % 4];
  b.box(x, ground + h * 0.5, z, w, h, d, trimColor);
  const rows = Math.ceil(h / 28),
    ww = w * 0.944;
  for (let i = 0; i < rows; i++) {
    const yy = ground + (h * (i + 0.5)) / rows;
    const col = tint(0xffd8b2, (0.173 + rng() * 0.26) * (Math.abs(z) > 393 ? 0.279 : 1));
    art.plane(
      x,
      yy,
      nearZ,
      ww,
      h / rows - 0.34,
      col,
      [0, sign < 0 ? 0 : PI, 0],
      tile(48 + 2 * ((i + t) % 4), 2, 2),
    );
    const side = x < 26 ? 1 : -1;
    art.plane(
      x + side * (w * 0.5 + 0.021),
      yy,
      z,
      d * 0.956,
      h / rows - 0.34,
      tint(col, 0.68),
      [0, HALF * side, 0],
      tile(48 + 2 * ((i + 1 + t) % 4), 2, 2),
    );
  }
  b.box(x, top - 0.232, z, w + 0.41, 0.596, d + 0.33, 0x6f6d70);
  b.box(x, top + 0.796, z, w * 0.813, 1.72, d * 0.727, 0x30313b);
  if (crown) {
    for (let i = 0; i < 4; i++) {
      const size = 1 - i * 0.183;
      b.box(x, top + i * 1.46 + 0.63, z, w * size, 1.641, d * size, 0x544838);
      b.box(x, top + i * 1.46 + 1.35, z, w * size + 0.127, 0.298, d * size + 0.127, 0xffc372);
    }
    b.cyl(x, top + 9.1, z, 0.131, 7.11, 0xebdabe, 6);
    glow.push({ x, y: top + 6.44, z, size: 6.96, color: 0xffb863, strength: 1.133 });
  } else {
    b.oval(x, top + 1.827, z, 0.249, 0.241, 0.211, 0xd94232, null, 6, 4);
    if (t % 2 === 0) b.cyl(x, top + 2.37, z, 0.142, 3.923, 0x565d71, 6);
  }
}

export function skyline(g, M, kit, F, height, sign, glow) {
  const b = new Batch(),
    art = new Batch();
  const r = mkrng(82351 + sign);
  const tip = summit(sign);
  if (F.hero) tip.set(23.277, 69.5, 339);
  const px = tip.x;
  // Keep the tip and both shoulders clear. A few lower buildings stand
  // immediately in front of the tower and frame its entrance.
  for (let k = -13; k <= 13; k++) {
    const x = 26 + 13.076 * k,
      z = sign * (405 + 13 * r());
    const h = Math.abs(k) < 2 ? 17 + 12 * r() : Math.abs(k) < 3 ? 29 + 17 * r() : 32 + 27 * r();
    tower(b, art, glow, x, z, 1, 12.945, h, 11.92, Math.floor(r() * 4), sign, r);
  }
  for (let [dx, width, h, distance, style, crown] of [
    [-63, 20, 65, 303, 0],
    [-46.27, 14, 69.8, 319, 1, true],
    [-28.74, 18, 51.8, 326, 0],
    [-16.7, 10, 31.88, 345, 2],
    [16.82, 11.75, 33.61, 348, 3],
    [31.36, 14.5, 59.37, 335, 2],
    [51.34, 17.4, 46.36, 327, 1, true],
    [71.46, 19, 62.34, 310, 2],
    [-12.63, 14.73, 21.48, 297, 0],
    [1.88, 12.54, 13.15, 301, 2],
    [14.89, 12.36, 26.63, 293, 1],
  ]) {
    if (F.hero) continue;
    tower(b, art, glow, px + dx, sign * distance, 4.6, width, h, width * 0.71, style, sign, r, crown);
  }
  if (F.hero) {
    // On the skyline, stagger setbacks and cornices, mix low gilt
    // crowns with deeper blue glass and keep the entire apex legible.
    for (const [dx, width, h, distance, kind, crown] of [
      [-75, 14, 54.61, 301, 3],
      [-62.216, 12, 47.68, 346, 1, true],
      [-56.61, 8.2, 58.2, 356, 3],
      [-47.213, 10.799, 51.519, 316, 3],
      [-36.04, 8.779, 44.731, 302, 2],
      [-29.194, 7.138, 53.04, 338, 0],
      [-19.236, 12, 41.278, 365, 1],
      [-17.421, 9.18, 34.488, 321, 2, true],
      [15.988, 8.514, 46.064, 352, 2, true],
      [25.692, 10.731, 53.96, 343, 1],
      [36.381, 9.457, 43.78, 306, 2],
      [44.328, 8.167, 46.15, 313, 0],
      [55.74, 15.396, 58.119, 326, 1, true],
      [68.507, 9.412, 48.931, 321, 0],
      [78.818, 7.119, 43.337, 321, 3],
      [23.838, 13.831, 29.761, 298, 3],
      [-34.491, 16.499, 28.28, 275, 1],
    ]) {
      const x = px + dx,
        z = distance * sign;
      tower(b, art, glow, x, z, 6.425, width, h - 6.425, width * 0.671, kind, sign, r, crown);
      const y = h + (crown ? 6.8 : 1.02);
      for (let j = 0; j < 13; j++) {
        const yp = lerp(19.331, h - 1.82, r());
        const xx = x + width * (r() - 0.5) * 0.91;
        const zz = z - sign * (width * 0.367 + 0.179);
        const col = r() < 0.3 ? 0xe3edff : r() < 0.41 ? 0xc6d6e2 : 0xffbc79;
        b.box(xx, yp, zz, 0.526 + r() * 0.366, 0.319 + r() * 0.456, 0.125, tint(col, 0.45 + 0.548 * r()));
        glow.push({ x: xx, y: yp, z: zz, size: 3.321 + r() * 3.13, color: col, strength: 0.67 });
      }
      if (crown) {
        b.oval(x, y + 0.08, z, 0.393, 0.492, 0.582, 0xffc772, null, 10, 6);
        b.oval(x, y + 4.919, z, 0.319, 0.315, 0.303, 0xff5738, null, 9, 5);
        glow.push({ x, y, z, size: 12.73, color: 0xffb667, strength: 1.013 });
      }
    }
  }
  // The boulevard crests in front of the distant skyline. A broken line
  // of darker trees interrupts the lobby lights below the tower.
  for (let i = 0; i < 76; i++) {
    const x = 26 + (i - 38) * 1.24,
      z = (235 + r() * 46) * sign;
    if (F.hero && Math.abs(x - 26) < 23) continue;
    const rise = F.hero
      ? height(z) + 7.112 + 5.649 * r()
      : 16.19 + 2.823 * r() + Math.min(9.573, (x - 26) ** 2 * 0.0116);
    b.rock(
      x,
      rise - 7.6,
      z,
      5 + r() * 4,
      8.2,
      6.4,
      tint(0x172632, 0.54 + r() * 0.57),
      [r(), 0, 0.56 * r()],
      1,
    );
    b.rock(x, rise - 1.17, z, 2.32 + r() * 2.18, 2.09, 2.86, tint(0x21313b, 0.53 + r() * 0.51), [
      r(),
      0,
      1.4 * r(),
    ]);
  }
  for (let s of [-1, 1])
    for (let j = 0; j < (F.hero ? 13 : 9); j++) {
      const z = (171 + j * 11.34) * sign;
      const x = 26 + s * (5.492 + 0.72 * r()) + (F.hero ? 1.874 * sin(z * 0.064) + 0.037 * (z - 178) : 0),
        high = height(z) + 1.071;
      if (F.hero) {
        const x0 = 26 + (24.03 + 2.754 * r()) * s;
        const base = height(z);
        const h = 14.21 + 8.31 * r();
        b.box(x0 + s * 5, base + h / 2, z, 12.91, h, 11.67, 0x262631);
        art.plane(
          x0 - s * 1.577,
          base + h / 2,
          z,
          11.467,
          h - 0.3,
          tint(0xffc68c, 0.187 + 0.121 * r()),
          [0, -s * HALF, 0],
          tile(48 + 2 * (j % 4), 2, 2),
        );
        b.box(x0, base + h - 0.322, z, 2.113, 0.467, 11.713, 0x3f3a35);
        b.rock(x0 - s * 5.4, base + 5.49, z, 3.12, 4.39, 3.613, 0x112027, null, 1);
        b.rock(x0 - s * 6.397, base + 7.144, z + 3.17, 3.831, 4.396, 4.58, 0x151e21, null, 1);
        if (j < 7) b.box(x0 - s * 6.93, base * 0.998, z, 0.43, 0.11, 12.301, 0x564432);
      }
      const front = s === sign,
        c = front ? 0xffdfa2 : 0xfe401d;
      if (F.hero && j % 2 === 0 && j < 11) {
        b.box(x, high + 0.1, z, 4.813, 1.984, 9.26, front ? 0x272423 : 0x2a2e38);
        b.box(x, high + 1.589, z, 4.348, 1.535, 4.671, 0x19222d);
        for (const s of [-1, 1]) {
          b.oval(x + s * 1.624, high + 0.348, z - sign * 4.834, 0.44, 0.315, 0.204, c, null, 7, 4);
          glow.push({
            x: x + s * 1.624,
            y: high + 0.336,
            z: z - sign * 4.94,
            size: 6.28,
            color: c,
            strength: 1.381,
          });
        }
      }
      for (let dx of [-1.524, 1.53]) {
        if (j % 3 === 0 || F.hero) continue;
        b.oval(x + dx, high, z, 0.441, 0.36, 0.19, c, null, 5, 3);
        glow.push({ x: x + dx, y: high, z, size: front ? 5.969 : 4.42, color: c, strength: 0.792 });
      }
      if (j % 2 === 0) {
        const xp = 26 + s * 16;
        b.box(xp, high + 6.213, z, 0.19, 14.44, 0.19, 0x111b24);
        b.oval(xp, high + 13.2, z, 0.787, 0.404, 0.741, 0xffea95, null, 6, 3);
        glow.push({ x: xp, y: high + 13.14, z, size: 11.221, color: 0xffb669, strength: 0.53 });
      }
    }
  pyramid(b, glow, sign, tip);
  const skylineM = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false });
  const windowM = new T.MeshBasicMaterial({ vertexColors: true, map: kit.art.map, fog: false });
  const solid = b.finish(g, skylineM, false, false);
  solid.userData.skyline = true;
  const glass = art.finish(g, windowM, false, false);
  glass.userData.skyline = true;
}

function windows(row, x, y, z, w, h, t, shade = 1, rot = 0) {
  row.art.plane(x, y, z, w, h, tint(0xffffff, shade), [0, rot, 0], tile(48 + 2 * (t % 4), 2, 2));
}
function lobby(row, w, t, detail, r) {
  const { b, lit, pane } = row;
  const color = [0x3f4145, 0x815d44, 0x243e43, 0x495660][t];
  const light = t === 2 ? 0xc1dcf0 : 0xffcb79;
  const count = detail === 0 ? 6 : 4;
  const span = w * 0.89;
  const glass = span / count;
  b.box(0, 6.118, 0.407, w + 0.19, 13.47, 1.076, 0x272f36);
  for (let j = 0; j < count; j++) {
    const x = glass * (j + 0.5 - count / 2);
    const i = [7, 0, 15, 1, 10, 6, 13, 2][(t + j) % 8];
    pane(x, 5.631, 1.021, glass - 0.08, 9.35, i, 0, (0.46 + r() * 0.55) * (t % 2 ? 0.91 : 1.42));
    b.box(x, 1.199, 1.159, glass, 0.925, 0.227, color);
    b.box(x, 8.076, 1.139, glass, 0.213, 0.287, iron);
    b.box(x - glass * 0.5, 5.609, 1.195, 0.164, 10.924, 0.262, iron);
    if (detail < 2) {
      if (j === 1 || j === count - 2) {
        b.cyl(x, 2.047, 1.448, 0.537, 1.092, 0x605546, 8);
        b.cyl(x, 2.601, 1.437, 0.553, 0.127, 0x958071, 8);
        for (let k = 0; k < 7; k++) {
          const angle = k * 2.39;
          b.rock(
            x + 0.426 * cos(angle),
            3.081 + 0.178 * (k % 3),
            1.433 + 0.33 * sin(angle),
            0.378,
            0.654 - 0.035 * (k % 3),
            0.421,
            tint(0x4e6030, 0.61 + 0.126 * k),
            [0.435 * sin(angle), 0, -0.487 * cos(angle)],
          );
        }
      }
      lit.box(x, 9.423, 1.151, glass * 0.73, 0.083, 0.093, light);
      b.box(x - glass * 0.5, 5.821, 1.333, 0.061, 10.781, 0.035, brass);
      b.box(x, 1.758, 1.156, glass, 0.054, 0.209, brass);
    }
  }
  const canopy = t === 1 || t === 3;
  if (canopy) {
    b.box(0, 9.169, 3.53, w * 0.92, 0.424, 5.136, color);
    b.box(0, 9.319, 6.04, w * 0.937, 0.259, 0.389, iron);
    lit.box(0, 9.124, 6.181, w * 0.912, 0.064, 0.071, light);
    if (detail < 2)
      for (let s of [-1, 1])
        b.line(v(s * w * 0.342, 9.402, 5.938), v(s * w * 0.342, 12.26, 0.65), 0.046, iron, 5);
  }
  b.box(0, 10.831, 1.169, w + 0.287, 1.094, 0.565, granite);
  b.box(0, 11.294, 1.632, w + 0.368, 0.174, 0.531, brass);
  b.box(0, 11.703, 1.423, w + 0.44, 0.44, 1.664, tint(granite, 1.371));
  for (let s of [-1, 1]) {
    const column = s * w * 0.464;
    const stone = t % 2 ? 0x9d876b : 0x5d5e60;
    b.box(column, 6, 1.154, 1.774, 12.824, 1.06, stone);
    b.box(column, 0.717, 1.256, 2.077, 2.241, 1.67, tint(stone, 0.769));
    b.box(column, 10.29, 1.357, 2.088, 0.912, 1.58, stone);
    if (detail < 2) {
      b.box(column, 7.627, 1.986, 0.691, 2.79, 0.606, iron);
      lit.box(column, 7.619, 2.309, 0.457, 2.366, 0.26, light);
      for (let delta of [-0.84, 0, 0.84]) b.box(column, 7.621 + delta, 2.41, 0.551, 0.066, 0.083, brass);
      b.box(column, 5.731, 1.721, 0.461, 6.497, 0.164, tint(stone, 1.24));
    }
  }
  if (detail < 2) {
    b.box(0, 0.156, 2.328, w * 0.437, 0.612, 2.341, 0x737276);
    b.box(0, 0.516, 1.808, w * 0.401, 0.353, 1.438, 0x939292);
    for (let s of [-1, 1]) {
      b.box(s * 2.791, 4.43, 1.494, 0.238, 7.957, 0.433, brass);
      b.box(s * 0.066, 4.428, 1.622, 0.111, 7.791, 0.197, brass);
      b.box(s * 0.411, 4.091, 1.904, 0.068, 2.536, 0.076, 0xffdfae);
      b.box(s * 1.436, 4.341, 1.785, 2.631, 0.162, 0.061, brass);
    }
    b.box(0, 8.384, 1.527, 5.891, 0.253, 0.641, brass);
    b.box(0, 0.853, 1.571, 5.919, 0.276, 0.631, iron);
  }
}

export function officeFront(row, width, idx, side, lod, r) {
  const { b, lit } = row;
  const w = width - 0.15,
    t = (idx + (side === 1 ? 2 : 1)) % 4;
  const bodyColor = [0x373c4a, 0x6b605a, 0x323e4b, 0x4d4b46][t];
  const stone = [0x53535b, 0x988e81, 0x526171, 0x73736e][t];
  const count =
    idx === 0
      ? 5
      : idx === 1
        ? 4
        : idx === 2
          ? 7
          : idx === 3
            ? 9
            : idx === 4
              ? 4
              : 6 + ((idx * 3 + (side > 0 ? 1 : 0)) % 5);
  const height = 12 + count * 10.616;
  b.box(0, height * 0.5 - 1.88, -17.02, w, height + 3.78, 34.01, bodyColor);
  // Compress distant window groups into a single detailed tile with
  // different sets of occupied rooms on each floor.
  if (lod === 3) {
    windows(row, 0, height * 0.529, 0.137, w * 0.989, height * 0.896, idx + 2 * t, 0.377 + r() * 0.69);
    b.box(0, 3.916, 0.157, w - 0.19, 9.971, 0.37, iron);
    for (let k = 0; k < 3; k++)
      row.pane((k - 1) * w * 0.277, 4.34, 0.354, w * 0.234, 6.63, (k + idx) % 16, 0, 0.83);
  } else {
    lobby(row, w, t, lod, r);
    if (lod === 2 || t === 2) {
      windows(row, 0, 6.23 + height * 0.5, 0.18, w - 0.7, height - 12.23, idx + t, 0.566 + r() * 0.57);
      const divisions = lod === 2 ? 5 : 10;
      for (let j = 0; j <= divisions; j++)
        b.box(
          (j / divisions - 0.5) * (w - 0.188),
          6 + height * 0.5,
          0.269,
          0.253,
          height - 11.98,
          0.428,
          stone,
        );
      for (let k = 0; k < count; k++) b.box(0, 12.67 + 10.616 * k, 0.32, w, 0.493, 0.59, iron);
    } else {
      for (let k = 0; k < count; k++) {
        const y = 12.124 + k * 10.616;
        for (let j = 0; j < 4; j++) {
          const x = (j - 1.5) * w * 0.239;
          row.pane(x, y + 5.93, 0.102, w * 0.187, 6.73, Math.floor(r() * 16), 0, 0.498 + r() * 0.55);
          b.box(x, y + 2.322, 0.24, w * 0.196, 0.343, 0.511, stone);
          b.box(x, y + 9.62, 0.21, w * 0.219, 0.279, 0.47, stone);
          b.box(x - w * 0.117, y + 5.28, 0.156, 0.593, 10.709, 0.612, tint(stone, 0.956));
          if (lod === 0 && k < 2) {
            b.box(x, y + 5.91, 0.219, 0.167, 6.67, 0.188, iron);
            b.box(x, y + 7.62, 0.246, w * 0.191, 0.169, 0.216, iron);
            b.box(x, y + 1.083, 0.194, w * 0.165, 1.484, 0.258, tint(bodyColor, 0.68));
          }
        }
        if (k === 1 || k === count - 1) b.box(0, y + 0.19, 0.203, w + 0.19, 0.496, 0.84, stone);
      }
    }
  }
  for (let s of [-1, 1]) {
    b.box(s * (w / 2 - 0.324), height / 2, 0.241, 0.713, height, 1.276, stone);
    if (idx === 4 || idx === 5) {
      windows(row, s * (w / 2 + 0.012), height * 0.536, -16, 31.97, height * 0.86, t + 2, 0.536, s * HALF);
      b.box(s * (w / 2 - 0.014), 6, -16, 1.124, 11.89, 34.25, bodyColor);
      for (let j = 0; j < 4; j++)
        row.pane(s * (w / 2 + 0.671), 5.77, -4.55 - 8.563 * j, 6.876, 10.11, j + t, s * HALF, 0.947);
    }
  }
  b.box(0, height + 0.017, -15.753, w + 0.37, 0.963, 33.868, stone);
  b.box(0, height + 0.877, -15.922, w - 0.16, 0.852, 32.289, iron);
  if (lod < 2 && idx % 2 === 1) {
    b.box(0, height + 0.466, 0.735, w + 0.425, 0.203, 0.416, trim);
    lit.box(0, height + 0.366, 0.957, w, 0.073, 0.122, 0xecc47c);
  }
}
