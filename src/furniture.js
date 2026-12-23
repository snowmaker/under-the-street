import { Batch, v, tint, TAU, HALF, PI, lerp, sin, cos } from './geometry.js';

const iron = 0x393d3c,
  galv = 0x828580,
  rim = 0x6f766e,
  white = 0xe5dac1;
const along = [0, 0, HALF],
  out = [HALF, 0, 0],
  flat = [-HALF, 0, 0];

function hydrant(b, x, y, z, c) {
  b.cyl(x, y + 0.975, z, 0.439, 1.97, c, 14);
  b.cyl(x, y + 0.12, z, 0.614, 0.24, 0x514e42, 12);
  b.cyl(x, y + 0.288, z, 0.546, 0.14, c, 12);
  b.cyl(x, y + 2.109, z, 0.538, 0.213, c, 14);
  b.oval(x, y + 2.252, z, 0.459, 0.376, 0.46, c, null, 12, 6);
  b.cyl(x, y + 2.636, z, 0.149, 0.181, 0x5c5142, 6);
  for (let side of [-1, 1]) {
    b.cyl(x + side * 0.481, y + 1.49, z, 0.199, 0.484, c, 12, along);
    b.cyl(x + side * 0.718, y + 1.49, z, 0.273, 0.153, c, 12, along);
    b.cyl(x + side * 0.835, y + 1.49, z, 0.132, 0.133, iron, 6, along);
  }
  b.cyl(x, y + 0.998, z + 0.46, 0.334, 0.407, c, 14, out);
  b.cyl(x, y + 0.998, z + 0.679, 0.397, 0.141, c, 14, out);
  b.cyl(x, y + 0.998, z + 0.786, 0.145, 0.185, iron, 6, out);
  b.cable(
    [v(x + 0.74, y + 1.56, z + 0.152), v(x + 0.52, y + 0.741, z + 0.52), v(x + 0.167, y + 0.661, z + 0.583)],
    0.021,
    iron,
    8,
    4,
  );
}
function carriageLight(b, lights, x, y, z, s, sources) {
  const h = 12.316,
    cast = 0x222a2a,
    yoke = 0x423f37;
  b.cyl(x, y + 0.306, z, 0.542, 0.612, cast, 10, null, 0.411);
  b.cyl(x, y + 1.517, z, 0.428, 1.957, cast, 10, null, 0.283);
  b.cyl(x, y + 7.12, z, 0.247, 9.641, cast, 10, null, 0.132);
  for (let a of [0.33, 1.976, 2.394, 2.784, 10.534, 11.583])
    b.cyl(x, y + a, z, a < 3 ? 0.432 : 0.222, 0.109, yoke, 10);
  b.cyl(x, y + h - 0.27, z, 0.254, 0.569, cast, 8, null, 0.636);
  for (let dy of [0, 1.52]) b.cyl(x, y + h + dy, z, dy ? 0.957 : 0.617, 0.158, cast, 6);
  b.cyl(x, y + h + 1.812, z, 0.951, 0.54, cast, 6, null, 0.17);
  b.oval(x, y + h + 2.208, z, 0.138, 0.33, 0.138, yoke, null, 7, 5);
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6;
    b.line(
      v(x + 0.554 * cos(a), y + h, z + 0.554 * sin(a)),
      v(x + 0.81 * cos(a), y + h + 1.52, z + 0.81 * sin(a)),
      0.046,
      cast,
      5,
    );
  }
  lights.cyl(x, y + h + 0.752, z, 0.52, 1.372, 0xffda96, 6, null, 0.751);
  sources.push({ x, y: y + h + 0.81, z, size: 8.631, color: 0xffb25f, strength: 0.794 });
}
function streetLamp(b, lights, x, y, z, s, F, sources) {
  const shaft = F.dark ? 0x293332 : 0x58615c;
  const height = F.key === 'chinatown' ? 14.3 : 20.64;
  const tipX = x - s * 6.74,
    tipY = y + height;
  b.cyl(x, y + 0.23, z, 0.571, 0.424, shaft, 10, null, 0.499);
  b.cyl(x, y + 1.677, z, 0.423, 2.761, shaft, 10, null, 0.284);
  b.cyl(x, y + (height + 2.99) * 0.5, z, 0.265, height - 2.98, shaft, 10, null, 0.164);
  for (let yy of [0.91, 2.91, height - 1.894, height - 0.246])
    b.cyl(x, y + yy, z, yy < 3 ? 0.442 : 0.233, 0.197, iron, 10);
  b.cable(
    [
      v(x, tipY - 1.77, z),
      v(x - 0.704 * s, tipY - 0.18, z),
      v(x - 3.27 * s, tipY + 0.21, z),
      v(tipX, tipY + 0.23, z),
    ],
    0.103,
    shaft,
    12,
    7,
  );
  b.line(v(x, tipY - 2.76, z), v(x - 2.965 * s, tipY + 0.14, z), 0.059, shaft, 6);
  b.oval(tipX, tipY + 0.064, z, 1.413, 0.363, 0.674, shaft, null, 12, 6);
  lights.oval(
    tipX,
    tipY - 0.122,
    z,
    1.114,
    0.237,
    0.532,
    F.dark || F.dusk || F.rain || F.fog ? 0xffdba1 : 0xb7b8a9,
    null,
    12,
    5,
  );
  if (F.dark || F.dusk || F.rain || F.fog)
    sources.push({ x: tipX, y: tipY - 0.3, z, color: 0xffb665, size: F.fog ? 7.724 : 5.77 });
}
function pole(b, x, y, z, s, h, detail) {
  const timber = 0x5d4732;
  b.cyl(x, y + h / 2, z, 0.421, h, timber, 9, null, 0.237, false, detail ? [1, 1, 24, 0] : null);
  if (detail) {
    for (let i of [1.273, 6.138, 6.373, 11.57]) b.cyl(x, y + i, z, 0.437 - i * 0.0067, 0.079, rim, 10);
    b.cyl(x, y + 4.78, z, 0.411, 0.42, 0xbd8d43, 10);
    b.cyl(x, y + 4.78, z, 0.413, 0.079, 0x5c4833, 10);
    b.cyl(x, y + 0.51, z, 0.439, 1.04, 0x4b3c32, 10);
    b.cyl(x - s * 0.387, y + 4.024, z + 0.139, 0.061, 8.263, 0x757471, 6);
  }
  b.box(x, y + h - 1.31, z, 6.639, 0.251, 0.288, timber);
  for (let a of [-1, 1]) {
    for (let j of [1.474, 2.911]) {
      const xx = x + j * a;
      b.cyl(xx, y + h - 0.95, z, 0.153, 0.431, 0x323638, 8);
      b.cyl(xx, y + h - 0.771, z, 0.21, 0.112, rim, 8);
      b.line(v(x, y + h - 3.712, z), v(xx, y + h - 1.337, z), 0.041, iron, 5);
    }
  }
  b.cyl(x, y + h - 6.5, z, 0.339, 0.283, iron, 8);
  b.cyl(x, y + h - 5.75, z, 0.341, 0.129, galv, 8);
  const xx = x + s * 0.921;
  b.cyl(xx, y + h - 4.12, z, 0.715, 2.312, 0x959688, 10);
  b.cyl(xx, y + h - 2.912, z, 0.796, 0.167, iron, 10);
  b.line(v(x, y + h - 5.116, z), v(xx, y + h - 5.116, z), 0.156, iron, 7);
  b.cable(
    [
      v(x + 0.31, y + h - 0.87, z),
      v(x + 0.7, y + h - 0.45, z + 0.83),
      v(xx + 0.31, y + h - 2.16, z + 0.4),
      v(xx, y + h - 2.95, z),
    ],
    0.036,
    iron,
    9,
    5,
  );
}
function wires(b, a, c, sag, r = 0.033) {
  const v1 = a.clone().lerp(c, 0.5);
  v1.y -= sag;
  b.cable([a, v1, c], r, 0x262627, 12, 4);
}
function signal(b, light, x, y, z, side, dir) {
  const top = y + 17.72,
    tip = x - side * 11.86;
  b.cyl(x, y + 8.94, z, 0.28, 17.88, 0x474d4b, 10, null, 0.17);
  b.line(v(x, top, z), v(tip, top, z), 0.133, iron, 8);
  b.line(v(x, top - 2.345, z), v(x - side * 3.762, top, z), 0.094, iron, 6);
  for (let [xx, h] of [
    [tip, top - 1.35],
    [x, top - 4.635],
  ]) {
    b.box(xx, h, z, 1.522, 3.963, 0.804, 0x48453a);
    b.box(xx, h, z - dir * 0.427, 1.46, 3.79, 0.091, 0x141717);
    for (let j = 0; j < 3; j++) {
      const yy = h + 1.154 - j * 1.14;
      b.cyl(xx, yy, z - 0.446 * dir, 0.467, 0.451, 0x161e17, 10, out);
      light.cyl(xx, yy, z - 0.684 * dir, 0.35, 0.011, j === 0 ? 0xe43823 : 0x4c4235, 12, out);
    }
  }
  b.box(x - side * 2.13, y + 9.61, z, 4.619, 0.943, 0.216, 0x163f2e);
  for (let j = 0; j < 7; j++)
    b.box(x - side * (0.376 + j * 0.561), y + 9.61, z - 0.119 * dir, 0.293, 0.346, 0.04, white);
}
function meter(b, x, y, z) {
  b.cyl(x, y + 1.691, z, 0.094, 3.38, galv, 8);
  b.cyl(x, y + 0.209, z, 0.153, 0.417, iron, 8);
  b.box(x, y + 3.744, z, 0.476, 1.713, 0.79, 0x414847);
  b.cyl(x, y + 4.413, z, 0.398, 0.484, galv, 12, along);
  for (let s of [-1, 1]) {
    b.box(x + s * 0.247, y + 4.204, z, 0.048, 0.583, 0.717, 0x252929);
    b.box(x + s * 0.274, y + 4.278, z, 0.026, 0.19, 0.471, 0x738877);
    b.box(x + s * 0.269, y + 3.612, z, 0.068, 0.147, 0.387, 0x9c9a87);
  }
}

export function furniture(g, F, M, kit, height, sign, r) {
  const b = new Batch(),
    light = new Batch(),
    shade = new Batch(),
    sources = [];
  for (let side of [-1, 1]) {
    const x = 26 + side * 22.551;
    const poles = [];
    const exposed = F.sunset || F.key === 'mission' || F.key === 'dogpatch';
    for (let k = 0; k < (F.hill ? 8 : 4); k++) {
      const z = sign * (13.95 + (side < 0 ? 3.634 : 0) + k * (F.hill ? 43 : 69));
      const y = height(z) + 0.476;
      if (F.hill) carriageLight(b, light, x, y, z, side, sources);
      else streetLamp(b, light, x, y, z, side, F, sources);
      shade.plane(x, y + 0.038, z, 3.559, 3.513, 0xffffff, flat);
      if (exposed) {
        const xp = x + side * 0.838,
          zp = z + sign * 21.26,
          yp = height(zp) + 0.462;
        const h = (F.dusk ? 32.8 : 26.1) + side * 1.37;
        pole(b, xp, yp, zp, side, h, k < 2 && !F.dusk);
        poles.push(v(xp, yp + h, zp));
        if (k > 0) {
          const from = poles[k - 1],
            to = poles[k];
          for (let dx of [-2.91, 1.48, 2.91])
            wires(b, from.clone().add(v(dx, -0.736, 0)), to.clone().add(v(dx, -0.736, 0)), 2.054);
          wires(b, from.clone().add(v(0, -6.45, 0)), to.clone().add(v(0, -6.45, 0)), 3.206, 0.059);
        }
        if (side === -1 && (!F.dusk || k === 0)) {
          const span = v(26 + 23.327, yp + h - 3.478, zp - 3.67 * sign);
          wires(b, poles[k].clone().add(v(0, -6.46, 0)), span, 3.056, 0.047);
          wires(b, poles[k].clone().add(v(0, -5.77, 0)), span.add(v(0, 0.628, 0)), 3.136, 0.028);
        }
      }
    }
    const waterX = 26 + side * 22.26,
      mz = sign * (side < 0 ? 32.311 : 10.351),
      wy = height(mz) + 0.474;
    hydrant(b, waterX, wy, mz, F.key === 'fidi' || F.hill ? 0xd9c573 : 0xd9d7c9);
    shade.plane(waterX, wy + 0.038, mz, 2.819, 2.867, 0xffffff, flat);
    for (let d of F.dusk ? [] : [44.31, 69.22, 91.62, 110.69]) {
      const z = sign * (d + 1.44 * r());
      meter(b, x, height(z) + 0.471, z);
    }
    if (!F.hill) signal(b, light, x, height(sign * 115.21) + 0.461, sign * 115.21, side, sign);
  }
  b.finish(g, kit.walls, true, true);
  light.finish(g, M.lamps, false, false);
  shade.finish(g, M.shade, false, false);
  return sources;
}
