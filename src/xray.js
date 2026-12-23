import { openingSoil } from './uncover.js';
import { channel } from './cable-channel.js';
import { wreck } from './wreck.js';
import { undergroundWater } from './underground-water.js';
import { streetSection, lateral } from './section-street.js';
import { steamJacket } from './steam-jacket.js';
import * as T from 'three';
import {
  Batch,
  v,
  group,
  mesh,
  tint,
  rgb,
  PI,
  HALF,
  TAU,
  sin,
  cos,
  min,
  max,
  clamp,
  lerp,
  smoothstep,
} from './geometry.js';
import { INK, soils, LABEL, SOIL_TAG, sectionData, strataFace } from './geology.js';
import { mkrng, CS, GX, R0, PX, SURF } from './simulation.js';
import { icon } from './icons.js';

const along = [0, 0, -HALF],
  out = [HALF, 0, 0],
  washer = [0, HALF, 0],
  front = [0, PI, 0];
const iron = 0x333333,
  rust = 0x563324;
const vivid = {
  electric: 0xda3124,
  gas: 0xffcc18,
  water: 0x1767bf,
  awss: 0x185399,
  deadduct: 0x917161,
  fiber: 0xee5c12,
  steam: 0xc79a48,
};

function cutEnd(b, light, x, y, z, r, color, n = 24, collar = r * 1.052) {
  const outer = min(collar, r * 1.049);
  b.cyl(x, y, z + 0.04, r, 0.48, tint(color, 0.53), n, out, r, true);
  b.ring(x, y, z - 0.191, outer - r * 0.093, r * 0.093, tint(color, 0.61), null, n, 6);
  b.cyl(x, y, z - 0.195, r * 0.882, 0.016, tint(color, 0.044), n, out);
  b.ring(x, y, z - 0.214, r * 0.81, r * 0.025, tint(color, 0.34), null, n, 5);
  light.ring(x, y, z - 0.216, outer - r * 0.023, r * 0.018, tint(color, 0.88), null, n, 4);
}
function flange(b, x, y, z, r, c, bolts = true) {
  b.cyl(x, y, z, r * 1.118, 0.36, tint(c, 0.65), 24, along);
  for (const s of [-1, 1]) {
    b.cyl(x + s * 0.098, y, z, r * 1.235, 0.112, tint(c, 0.78), 24, along);
    b.ring(x + s * 0.135, y, z, r * 1.213, 0.018, tint(c, 1.13), washer, 24, 5);
  }
  b.cyl(x, y, z, r * 1.19, 0.06, 0x26292b, 24, along);
  if (bolts)
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10,
        h = r * 1.146;
      b.cyl(x, y + h * cos(a), z + h * sin(a), r * 0.074, 0.454, tint(c, 0.47), 6, along);
      for (const s of [-1, 1])
        b.cyl(x + s * 0.204, y + h * cos(a), z + h * sin(a), r * 0.098, 0.074, 0x6a706f, 6, along);
    }
}
// Paired cast collars with exposed tie rods pick out the heavier
// fire system without departing from water's blue locate color.
function pressureJoint(b, x, y, z, r, c) {
  const dark = tint(c, 0.341),
    steel = 0x737371;
  b.cyl(x, y, z, r * 1.054, 0.911, dark, 28, along);
  for (let side of [-1, 1]) {
    b.cyl(x + side * 0.381, y, z, r * 1.139, 0.132, tint(c, 0.676), 28, along);
    b.cyl(x + side * 0.229, y, z, r * 1.272, 0.194, tint(c, 0.82), 28, along);
    b.ring(x + side * 0.338, y, z, r * 1.206, 0.031, 0x535957, washer, 28, 5);
    b.ring(x + side * 0.123, y, z, r * 1.219, 0.041, tint(c, 0.67), washer, 28, 6);
    b.cyl(x + side * 0.472, y, z, r * 1.078, 0.068, 0x39322a, 26, along);
  }
  b.cyl(x, y, z, r * 1.087, 0.247, 0x202529, 28, along);
  for (let j = 0; j < 10; j++) {
    const a = ((j + 0.54) * TAU) / 10,
      dy = y + sin(a) * r * 1.197,
      dz = z - cos(a) * r * 1.197;
    b.cyl(x, dy, dz, r * 0.074, 0.934, steel, 8, along);
    for (let side of [-1, 1]) {
      b.cyl(x + side * 0.392, dy, dz, r * 0.116, 0.13, 0x4c5456, 6, along);
      b.cyl(x + side * 0.476, dy, dz, r * 0.067, 0.069, 0x938579, 8, along);
    }
  }
}
function pressureFace(b, light, x, y, r, c, collar) {
  const pad = min(r, collar / 1.185);
  b.cyl(x, y, -1.905, pad * 1.142, 0.421, tint(c, 0.772), 34, out);
  b.ring(x, y, -2.108, pad * 1.13, pad * 0.052, 0x494b48, null, 32, 6);
  b.ring(x, y, -2.167, r * 0.822, 0.128, 0x51677c, null, 32, 8);
  b.cyl(x, y, -2.193, r * 0.706, 0.016, tint(c, 0.023), 28, out);
  light.ring(x, y, -2.229, r * 0.711, 0.018, tint(c, 0.921), null, 26, 5);
  for (let i = 0; i < 10; i++) {
    const a = (TAU * (i + 0.5)) / 10;
    b.cyl(x + pad * 1.061 * sin(a), y + pad * 1.061 * cos(a), -2.164, pad * 0.09, 0.111, 0x8d8276, 6, out);
  }
}
function cylinder(b, light, p, rand) {
  const { d, id, anchor, o } = p,
    c = vivid[id];
  const r = p.r || o.r || 0.55,
    y = -d,
    z = -1.18;
  const [a, end] = lateral(p);
  const x = 0.5 * (a + end),
    size = end - a;
  if (id === 'gas' && size > 3.42) {
    for (const side of [-1, 1]) {
      const start = anchor + (side === 1 ? 1.199 : -1.209);
      for (let i = 0; i < 6; i++) {
        const xx = start + side * 0.134 * i;
        if (xx < a + 0.265 || xx > end - 0.265) break;
        b.cyl(xx, y, z, r * 1.028, 0.017, tint(c, 0.54), 26, along);
      }
    }
  }
  if (size > 0.11) {
    const pad = p.real ? 0.171 : 0.955;
    const left = a - (p.stopA ? 0 : pad),
      right = end + (p.stopB ? 0 : pad);
    b.cyl((left + right) * 0.5, y, z, r, right - left, c, 32, along);
  }
  // Radial wear, gasket, bolts and steel clamp bands.
  const n = id === 'steam' ? 0 : Math.ceil(size / 5.8);
  for (let i = 0; i < n; i++) {
    const xx = lerp(a, end, (i + 0.5) / n);
    const f = absGap(xx, anchor) > r + 0.3 ? xx : xx + (xx < x ? -1 : 1) * r * 1.56;
    if (f < a + 0.42 || f > end - 0.42) continue;
    if (id === 'gas' || id === 'deadduct') {
      b.cyl(f, y, z, r * 1.174, 0.26, 0x4b4131, 20, along);
      for (let s of [-1, 1]) b.cyl(f + s * 0.13, y, z, r * 1.17, 0.079, 0x8c7c59, 20, along);
    } else if (id === 'awss') {
      if (f - a > 0.521 && end - f > 0.521 && (!p.real || absGap(f, anchor) > r + 0.48))
        pressureJoint(b, f, y, z, r, c);
    } else flange(b, f, y, z, r, c, true);
  }
  if (p.real) {
    // Cross-street barrel and its service tee, cut at the near section face.
    b.cyl(anchor, y, 2.074, r, 8.051, c, 28, out);
    b.cyl(anchor, y, 4.22, min(p.collar, r * 1.14), 0.21, tint(c, 0.64), 24, out);
    b.cyl(anchor, y, -1.36, min(p.collar, r * 1.14), 0.29, tint(c, 0.75), 24, out);
    if (id === 'steam') steamJacket(b, light, p);
    else if (id === 'awss') pressureFace(b, light, anchor, y, r, c, p.collar);
    else cutEnd(b, light, anchor, y, -1.94, r, c, 24, p.collar);
    if (id === 'deadduct') {
      light.ring(anchor, y, -2.16, r * 0.917, r * 0.049, 0xc8b29a, null, 24, 5);
      b.cyl(anchor, y, -1.74, min(p.collar, r * 1.15), 0.258, 0x927d66, 22, out);
    }
    if (id === 'water') {
      light.ring(anchor, y, -2.159, r * 0.899, r * 0.038, 0x72b9f4, null, 28, 6);
      b.ring(anchor, y, -2.158, r * 0.84, r * 0.029, 0x475761, null, 28, 6);
    }
    // Light and ribs run down the one true crossing. Do not return
    // a second or third barrel through the excavated space.
    if ((p.stopA || p.stopB) && id !== 'steam') {
      const width = min(p.collar, r * 1.083);
      for (const [pos, len] of [
        [0.07, 0.061],
        [0.473, 0.102],
        [3.787, 0.151],
      ]) {
        b.cyl(anchor, y, pos, width, len, tint(c, 0.52), 26, out);
      }
      light.cyl(anchor - r * 0.27, y + r * 0.963, 2.103, 0.021, 7.253, tint(c, 0.662), 6, out);
    }
    if (id === 'gas') {
      b.box(anchor, y, -2.154, r * 1.42, r * 0.183, 0.047, tint(c, 0.68));
      b.ring(anchor, y, -2.16, r * 0.59, r * 0.073, tint(c, 0.48), null, 24, 5);
    }
  }
  for (let i = 0; i < size * 1.6; i++) {
    const f = rand();
    if (f > 0.67) continue;
    const xx = a + rand() * size;
    const a0 = rand() * TAU;
    b.line(
      v(xx, y + sin(a0) * r, z - cos(a0) * r),
      v(xx + rand() * 0.46, y + sin(a0) * r, z - cos(a0) * r),
      0.008,
      tint(c, 0.33 + rand() * 0.69),
      4,
    );
  }
  // A narrow colored edge on the upper shoulder survives the dark view.
  if (size > 0.163) light.cyl(x, y + r * 0.887, z - r * 0.47, 0.018, size - 0.16, tint(c, 0.94), 5, along);
}
function absGap(a, b) {
  return Math.abs(a - b);
}
function duct(b, light, p, optical) {
  const { x, d, a, b: end, anchor } = p,
    y = -d,
    w = end - a;
  const n = optical ? 3 : 2,
    c = optical ? vivid.fiber : vivid.electric,
    r = optical ? 0.154 : 0.279;
  const step = r * 2.21,
    hw = step * n * 0.5,
    h = step * (optical ? 1 : 1.5);
  // In a narrow crossing take the fibers through a compact round
  // casing. Their coordinates and the opened tray stay at the same depth.
  const crossing = p.stopA && p.stopB;
  const tight = optical && p.real && (crossing || p.collar < Math.hypot(hw, h));
  const outlet = p.real ? anchor : clamp(p.b - 1.53, a + hw + 0.23, end - hw - 0.23);
  if (crossing && !optical && p.real) {
    // The daylighted bank has three columns by two rows, running
    // front to back. Preserve its world dimensions and orientation.
    b.box(outlet, y, 1.958, p.o.w, p.o.h, 8.103, 0x73685f);
    for (const s of [-1, 1]) {
      light.box(outlet + s * 0.521, y + p.o.h * 0.5 + 0.004, 1.963, 0.119, 0.014, 8.1, tint(c, 0.82));
      b.box(outlet, y + s * 0.676, -2.112, p.o.w, 0.055, 0.107, 0x4d4643);
    }
    for (let col = -1; col <= 1; col++)
      for (const row of [-1, 1]) {
        const tx = outlet + col * 0.56,
          ty = y + row * 0.31;
        cutEnd(b, light, tx, ty, -2.179, 0.218, c, 16);
        light.cyl(tx, ty, -2.396, 0.079, 0.049, 0xff6841, 9, out);
      }
    return;
  }
  if (tight) {
    const shell = min(p.collar, 0.443);
    b.cyl(outlet, y, -1.42, shell, 1.57, 0xbf5524, 22, out);
    b.cyl(outlet, y, -2.211, shell * 0.89, 0.047, 0x242223, 22, out);
    for (let i = 0; i < 6; i++) {
      const t = (i * TAU) / 6;
      const xx = outlet + shell * 0.576 * sin(t),
        yy = y + shell * 0.576 * cos(t);
      cutEnd(b, light, xx, yy, -2.109, shell * 0.236, c, 10);
      light.cyl(xx, yy, -2.335, shell * 0.063, 0.039, 0xff8e2d, 7, out);
    }
    if (crossing) {
      b.cyl(outlet, y, 2.463, p.o.r, 7.294, c, 22, out);
      for (const pos of [-0.674, 0.731, 3.116, 4.978]) b.cyl(outlet, y, pos, shell, 0.18, 0x703621, 20, out);
      light.cyl(outlet, y + p.o.r, 2.519, 0.018, 6.947, tint(c, 0.77), 6, out);
      return;
    }
  } else b.box(outlet, y, -1.65, hw * 2, 2 * h, 0.95, 0x242223);
  b.box(x, y, 0.22, w + 0.41, h * 2 + 0.24, 0.44, 0x282728);
  for (const s of [-1, 1]) {
    b.box(x, y + s * (h + 0.108), -0.51, w + 0.37, 0.18, 1.77, 0x544743);
    light.box(x, y + s * (h + 0.08), -1.416, w - 0.07, 0.022, 0.064, tint(c, 0.82));
  }
  if (!optical) {
    for (const s of [-1, 1]) b.box(outlet + s * (hw + 0.1), y, -1.23, 0.19, 2 * h + 0.33, 2.15, 0x6a6059);
    for (const s of [-1, 1]) b.box(outlet, y + s * (h + 0.073), -1.22, hw * 2 + 0.39, 0.16, 2.16, 0x5c5654);
  }
  for (let k = 0; k < n; k++)
    for (let j = 0; j < (optical ? 2 : 3); j++) {
      const oy = y + step * (j - (optical ? 0.5 : 1));
      const xx = outlet + step * (k - (n - 1) * 0.5);
      const z = -0.46 - step * k;
      b.cyl(x, oy, z, r, w + (p.real ? 0.317 : 1.51), tint(c, 1 - 0.079 * j), 16, along);
      if (tight) continue;
      b.cyl(xx, oy, -1.52, r, 1.67, c, 16, out);
      cutEnd(b, light, xx, oy, -2.18, r, c, 16);
      if (optical) {
        const s = xx > x ? -1 : 1;
        const dest = s === 1 ? end - 0.24 : a + 0.24;
        b.cable(
          [
            v(xx, oy, -1.95),
            v(xx + 0.13 * s, oy + 0.02, -1.52),
            v(xx + 0.54 * s, oy * 0.994, -1.22),
            v(dest, oy + 0.107 * cos(j + 2), z),
          ],
          0.036,
          tint(c, 1.37),
          9,
          5,
        );
        light.cyl(xx, oy, -2.4, r * 0.29, 0.035, 0xff8735, 9, out);
      }
    }
  if (optical) {
    // Exposed tails from a cut bundle sag between the back tray and
    // the splice. Leave a loop of slack in front of the orange sleeves.
    const sign = outlet > x ? -1 : 1;
    const tail = sign < 0 ? a + 0.15 : end - 0.15;
    for (let j = 0; j < 5; j++) {
      const aa = v(tail, y - 0.22 + 0.102 * j, -1.386);
      const bb = v(outlet + sign * 0.118 * (j % 2), y + (j % 2 ? 0.171 : -0.167), -2.13);
      const cc = aa.clone().lerp(bb, 0.31);
      const dd = aa.clone().lerp(bb, 0.813);
      cc.y += 0.175 + 0.075 * (j % 2);
      dd.y -= 0.116 - 0.05 * j;
      b.cable([aa, cc, dd, bb], 0.036, j % 2 ? 0xf7964d : 0xad3010, 12, 7);
    }
    for (let i = 0; i < w; i++) b.box(a + i, y, -0.124, 0.077, 2 * h, 0.454, 0x534236);
  }
  for (const z0 of [a + 0.78, end - 0.78]) {
    if (Math.abs(z0 - outlet) < hw + 0.43) continue;
    b.box(z0, y, -1.35, 0.14, 2 * h, 0.065, 0x272626);
    for (const s of [-1, 1]) b.cyl(z0, y + s * (h - 0.095), -1.4, 0.058, 0.12, 0x8b7561, 6, out);
  }
}

function findModel(b, light, p) {
  const x = p.x,
    y = -p.d,
    z = p.face;
  switch (p.o.card) {
    case 'soda':
    case 'champagne': {
      const wine = p.o.card === 'champagne';
      b.cyl(x, y - 0.09, z, 0.155, 0.56, wine ? 0x5b7843 : 0x1eaf93, 16);
      b.cyl(x, y - 0.34, z, 0.171, 0.092, 0x0b553f, 16);
      light.line(v(x + 0.093, y + 0.19, z - 0.137), v(x + 0.093, y - 0.265, z - 0.137), 0.018, 0xb4f0ed, 5);
      light.line(
        v(x - 0.14, y + 0.157, z - 0.076),
        v(x - 0.14, y - 0.326, z - 0.077),
        0.013,
        wine ? 0x9aa55a : 0x57e2cc,
        5,
      );
      light.line(v(x + 0.093, y + 0.19, z - 0.137), v(x + 0.037, y + 0.31, z - 0.059), 0.016, 0xecf1df, 5);
      light.line(v(x + 0.037, y + 0.31, z - 0.059), v(x + 0.031, y + 0.419, z - 0.059), 0.012, 0xc4e8d1, 5);
      b.cyl(x, y + 0.246, z, 0.153, 0.152, wine ? 0x6a845b : 0x479b89, 16, null, 0.062);
      b.cyl(x, y + 0.392, z, 0.057, 0.162, wine ? 0x4a5830 : 0x569e86, 12);
      b.cyl(x, y + 0.465, z, 0.079, 0.061, wine ? 0xd0ab65 : 0x88b59a, 12);
      b.cyl(x, y - 0.027, z, 0.161, 0.195, wine ? 0xecc881 : 0xe4dbc6, 16);
      b.cyl(x, y - 0.034, z - 0.163, 0.053, 0.017, wine ? 0x652b1b : 0x067071, 10, out);
      break;
    }
    case 'horseshoe': {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const a = lerp(-2.21, 2.21, i / 16);
        pts.push(
          v(x + 0.314 * sin(a) + 0.178 * cos(a), y + 0.157 * sin(a) - 0.458 * cos(a), z - 0.063 * sin(a)),
        );
      }
      b.cable(pts, 0.085, 0x805a3e, 20, 8);
      // Old iron wears silver at the inner rim and the two raised heels.
      light.cable(
        pts.map((p) => v(x + (p.x - x) * 0.841, y + (p.y - y) * 0.876, p.z - 0.074)),
        0.016,
        0xc19259,
        20,
        4,
      );
      for (const point of [pts[0], pts.at(-1)])
        b.box(point.x, point.y, point.z, 0.14, 0.157, 0.189, 0xd19353, [0.12, 0.28, 0.436]);
      for (let i = 2; i < 16; i += 2)
        b.cyl(pts[i].x, pts[i].y, pts[i].z - 0.092, 0.025, 0.018, 0x28221c, 7, out);
      break;
    }
    case 'rail':
      for (const yy of [-0.23, 0.23]) {
        b.box(x, y + yy, z, 0.6, 0.093, 0.84, 0x806552, [0, 0.3, 0]);
        light.box(x - 0.129, y + yy, z - 0.407, 0.559, 0.037, 0.041, 0xc78746, [0, 0.3, 0]);
      }
      b.box(x, y, z, 0.104, 0.47, 0.84, 0x5d4634, [0, 0.3, 0]);
      break;
    default:
      b.box(x, y, z, 0.71, 0.33, 0.44, p.o.card === 'brick' ? 0xb75732 : 0x998c76, [0.31, 0.5, -0.38]);
  }
}

export function makeSection(parent, game, M) {
  const S = game.state;
  const g = group(parent);
  const data = sectionData(S);
  strataFace(g, S, M, data);
  streetSection(g, game, M, data, INK, soils);
  const b = new Batch(),
    light = new Batch(),
    glow = new Batch(),
    contact = new Batch();
  const runs = new Batch(),
    span = [];
  const rn = mkrng(S.seed ^ 0x190605);
  let rope;
  const flow = undergroundWater(g, M, data, b, light, glow, rn);
  for (const p of data.pockets) {
    if (p.id === 'sewer' || p.id === 'cistern') continue;
    else if (p.id === 'ship') wreck(g, M, b, glow, p, rn);
    else if (p.id === 'vault') rope = channel(g, M, b, light, glow, p, data.profile);
    else if (p.id === 'find') {
      findModel(b, light, p);
      // A find can fall over a bright utility in projection. Cast a soft
      // shadow on the surface immediately behind it, keeping its true center.
      contact.plane(p.x - 0.012, -p.d - 0.031, p.face + 0.08, 1.38, 1.84, 0xffffff, front);
      glow.plane(p.x, -p.d, p.face - 0.251, 1.28, 1.72, tint(p.color, 0.195), front);
    } else {
      if (p.id === 'electric' || p.id === 'fiber') duct(runs, light, p, p.id === 'fiber');
      else cylinder(runs, light, p, rn);
      // Store limits on the run, not distances computed at the two ends.
      // These interpolate correctly even across a long one-piece barrel.
      const open = (pt) => data.profile[clamp(Math.floor(pt * 4), 0, 199)] > p.d - (p.o?.r || 0.49);
      const lo = open(p.a) ? p.a - 2 : p.a,
        hi = open(p.b) ? p.b + 2 : p.b;
      while (span.length < runs.p.length) span.push(lo, hi, p.anchor ?? p.x);
      glow.plane(p.x, -p.d, -2.85, p.hw * 2.52, p.hh * 2.693, tint(p.color, 0.57), front);
      if (p.o?.hit) {
        const x = p.o.x,
          y = -p.d,
          z = -2.73;
        for (const sign of [-1, 1])
          light.line(v(x - 0.38, y - 0.38 * sign, z), v(x + 0.38, y + 0.38 * sign, z), 0.078, 0xff4226, 9);
      }
    }
  }
  const exposed = runs.finish(g, servicePaint(M, true), false, false);
  exposed?.geometry.setAttribute('ends', new T.Float32BufferAttribute(span, 3));
  b.finish(g, servicePaint(M), false, false);
  light.finish(g, M.lamps, false, false);
  contact.finish(g, M.shade, false, false);

  const bloom = new T.MeshBasicMaterial({
    vertexColors: true,
    map: M.shade.map,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const flares = glow.finish(g, bloom, false, false);
  flares.renderOrder = 2;
  let open;
  return {
    g,
    data,
    update(t, depth) {
      if (depth != null) open ??= openingSoil(g, M.earth, data.resting);
      open?.(depth);
      rope?.(t);
      flow(t);
      bloom.opacity = 0.235 + 0.025 * sin(t * 2.6) + (depth != null ? 0.163 : 0);
    },
  };
}

// Local work lights let the wet metal read in day or night. Cast and
// rolled surfaces pick up different mixtures of grit and specular light.
export function servicePaint(M, buried = false) {
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.18,
    roughness: 0.54,
    side: T.DoubleSide,
    normalMap: M.earth.normalMap,
    normalScale: new T.Vector2(0.238, 0.238),
    fog: false,
  });
  metal.customProgramCacheKey = () => (buried ? 'utility-shadow' : 'section-finish');
  metal.onBeforeCompile = (shader) => {
    shader.uniforms.uSediment = { value: M.earth.map };
    const fields = 'varying vec3 sectionPos;' + (buried ? 'varying vec3 limits;' : '');
    shader.vertexShader =
      fields +
      (buried ? 'attribute vec3 ends;' : '') +
      '\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsectionPos=position;' + (buried ? 'limits=ends;' : ''),
      );
    shader.fragmentShader =
      fields +
      'uniform sampler2D uSediment;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 p=sectionPos;
      vec2 uvDirt=p.xy+p.z*vec2(.422,.778);
      float flecks=texture2D(uSediment,uvDirt*.57,-.91).g;
      float buildup=texture2D(uSediment,uvDirt*.182,-.63).r;
      float scratch=texture2D(uSediment,uvDirt*vec2(.54,2.81),-.46).g;
      float dirtMask=smoothstep(.199,.317,.63*flecks+.37*buildup);
      float ao=1.-smoothstep(-1.97,.68,p.z)*.77;
      vec3 enamel=diffuseColor.rgb;
      float lifted=normal.y+.16*normal.x+.078*(scratch-.5);
      float key=smoothstep(-.38,.81,lifted);
      float glint=exp(-abs(.58-lifted)*24.)+.45*exp(-abs(-.71-lifted)*26.);
      float linearTop=clamp(key*.77+.143+.04*normal.x,.09,1.);
      float high=max(enamel.x,max(enamel.y,enamel.z));
      float highlight=glint*smoothstep(.037,.255,high);
      float grate=clamp(.133+flecks*.871+buildup*.772+scratch*.303,.23,1.33);
      float scale=1.-.586*smoothstep(.61,.87,buildup+.28*flecks);
      vec3 edgeTint=vec3(.711,.743,.812)+enamel*.516;
      vec3 faceLight=enamel*linearTop*(.693+.46*buildup)+edgeTint*highlight*(.167+.234*scratch);
      outgoingLight=(outgoingLight*.352+faceLight)*ao*grate*scale;
      outgoingLight=mix(outgoingLight,vec3(.041,.022,.009)*ao,.563*(1.-dirtMask));
      ${
        buried
          ? `
      float socket=min(p.x-limits.x,limits.y-p.x)+(flecks-.422)*.17;
      float sleeve=1.-smoothstep(.271,.691,abs(p.x-limits.z));
      float rim=smoothstep(1.901,2.276,-p.z);
      float buried=.097+.184*smoothstep(-.052,.227,socket)+.719*smoothstep(.016,.951,socket);
      float band=.626+.342*smoothstep(-.511,.353,lifted);
      float envelope=mix(buried,1.,sleeve*rim);
      float scatter=.37+.727*flecks+.256*buildup;
      float focus=exp(-abs(.353-lifted)*14.)*.19;
      vec3 highlightSun=(vec3(.63,.478,.276)+enamel)*focus*scatter;
      vec3 leaked=vec3(.046,.031,.018)*flecks*(1.-envelope);
      float clay=(1.-smoothstep(.14,.476,scatter*.67))*(1.-rim*.78);
      outgoingLight=mix((outgoingLight*band+highlightSun)*envelope+leaked,vec3(.043,.027,.014),clay*.622);
      `
          : ''
      }
      #include <opaque_fragment>
    `,
      );
  };
  return metal;
}
