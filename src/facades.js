// Façades are built in local coordinates: +Z looks out at the street, Y up.
// A shared palette and single set of details keeps new blocks affordable.
import { v, Batch, rgb, tint, PI, HALF, TAU, sin, cos, lerp, clamp, min, max } from './geometry.js';
import { tile } from './streetsigns.js';
import { sunsetBase, sunsetUpper } from './sunset.js';

const white = 0xe6deca,
  concrete = 0xa39b8c,
  iron = 0x2f3432,
  oak = 0x67422e;
const stucco = [0xbcb59b, 0x779691, 0xb78064, 0xc7a473, 0xc2b99c, 0x8a9585, 0x8192a1, 0xb9968a];
const boards = [0x829281, 0xc4964a, 0x6d8999, 0xbaa680, 0x964938, 0x718d80, 0x82768a, 0xaf925e];
const trims = [0x425849, 0x55412f, 0x3e4d59, 0x73553a, 0x61514a, 0xe0d194, 0x48434d, 0xe6dfbc];
export function facadeKit(F, r) {
  const b = new Batch(),
    art = new Batch(),
    lit = new Batch();
  const pick = (list) => list[Math.floor(r() * list.length)];
  const glow = F.dark ? 0xffd789 : 0xcfc4ae;
  const glassShade = F.dark ? 1 : F.dusk ? 0.83 : 0.62;
  const awnings = [0x384e42, 0x983e31, 0x315661, 0xae7444];
  const pane = (x, y, z, w, h, idx = 0, yaw = 0, shade = glassShade) => {
    art.plane(x, y, z, w, h, tint(0xffffff, shade), [0, yaw, 0], tile(idx));
  };
  function glass(x, y, z, w, h, frame, lod, trim = white, yaw = 0) {
    const n = cos(yaw),
      side = sin(yaw),
      rot = [0, yaw, 0];
    const box = (dx, dy, dz, a, k, f, c) =>
      b.box(x + dx * n + side * dz, y + dy, z - dx * side + n * dz, a, k, f, c, rot);
    box(0, 0, 0.028, w + 0.3, h + 0.37, 0.15, frame);
    box(0, 0.04, 0.14, w + 0.13, h + 0.18, 0.097, iron);
    pane(
      x + side * 0.21,
      y + 0.046,
      z + n * 0.21,
      w,
      h,
      Math.floor(r() * 16),
      yaw,
      glassShade * (0.74 + r() * 0.32),
    );
    if (F.sunset || F.key === 'mission') {
      // Recess darkens immediately under a sill even beyond the dynamic
      // shadow map, where a house is only a few pixels across.
      box(0, -h * 0.5 - 0.412, 0.013, w + 0.478, 0.23, 0.04, tint(trim, 0.32));
      box(0, h * 0.5 + 0.126, 0.149, w + 0.174, 0.126, 0.051, tint(trim, 0.45));
    }
    if (lod > 1) return;
    box(0, -h * 0.5 - 0.173, 0.194, w + 0.63, 0.198, 0.524, trim);
    box(0, h * 0.5 + 0.268, 0.157, w + 0.57, 0.218, 0.474, trim);
    if (lod) return;
    for (let sign of [-1, 1]) box(sign * (0.5 * w + 0.143), 0, 0.135, 0.128, h + 0.21, 0.21, trim);
    box(0, -0.09, 0.224, w + 0.09, 0.11, 0.112, trim);
    if (w > 3.1) box(0, 0, 0.24, 0.104, h, 0.103, trim);
    box(0, h * 0.5 + 0.461, 0.108, w + 0.36, 0.17, 0.28, frame);
    box(0, -h * 0.5 - 0.44, 0.095, w + 0.14, 0.171, 0.26, tint(trim, 0.74));
  }

  function garage(x, y, width, h, tr, lod) {
    b.box(x, y + h / 2, 0.03, width + 0.64, h + 0.55, 0.21, tr);
    b.box(x, y + h / 2, 0.161, width + 0.16, h + 0.2, 0.15, 0x262929);
    const color = tint(pick([0x746353, 0x516959, 0x52666a, 0x654338, 0x8d8774, 0xaba493]), 0.8 + r() * 0.17);
    b.box(x, y + h / 2, 0.252, width, h, 0.15, color);
    const rows = 7;
    for (let i = 0; i < rows; i++) {
      b.box(x, y + (i * h) / rows + 0.035, 0.339, width, 0.044, 0.03, tint(color, 0.27));
      if (i === 5 && lod === 0) {
        for (let j = -2; j <= 2; j++) {
          b.box(x + (j * width) / 5.75, y + ((i + 0.58) * h) / rows, 0.357, width / 7, 0.6, 0.063, 0x242a29);
          b.box(
            x + (j * width) / 5.75,
            y + ((i + 0.62) * h) / rows,
            0.394,
            width / 7.4,
            0.41,
            0.023,
            0x525c5c,
          );
        }
      }
    }
    for (let sign of [-1, 1]) {
      b.box(x + sign * width * 0.508, y + 0.5 * h, 0.257, 0.216, h + 0.24, 0.41, tr);
      b.box(x + sign * width * 0.508, y + 0.52, 0.272, 0.359, 1.02, 0.49, concrete);
    }
    b.box(x, y + h + 0.31, 0.245, width + 0.77, 0.39, 0.604, tr);
    b.box(x, y + 0.1, 0.477, width, 0.21, 0.51, 0x77756f);
  }

  function door(x, y, z, w, h, color, lod) {
    b.box(x, y + h / 2, z, w + 0.71, h + 0.63, 0.38, white);
    b.box(x, y + h / 2, z + 0.213, w + 0.32, h + 0.32, 0.1, 0x232526);
    b.box(x, y + h / 2, z + 0.293, w, h, 0.18, color);
    b.box(x, y + h * 0.713, z + 0.399, w * 0.732, h * 0.427, 0.075, 0x323e42);
    if (lod === 0) {
      b.box(x, y + h * 0.721, z + 0.446, w * 0.736, 0.122, 0.04, color);
      b.box(x, y + h * 0.721, z + 0.446, 0.092, h * 0.422, 0.04, color);
      for (let i of [-1, 1])
        b.box(x + i * w * 0.235, y + h * 0.25, z + 0.419, w * 0.344, h * 0.356, 0.104, tint(color, 0.57));
      b.oval(x + w * 0.365, y + h * 0.461, z + 0.49, 0.111, 0.106, 0.121, 0xc18a48, null, 8, 5);
      b.box(x, y + h * 0.357, z + 0.496, w * 0.45, 0.19, 0.054, 0x9b7f51);
    }
    for (let side of [-1, 1]) {
      b.box(x + side * (w * 0.5 + 0.274), y + h * 0.5, z + 0.21, 0.282, h + 0.322, 0.494, white);
      b.box(x + side * (w * 0.5 + 0.274), y + 0.57, z + 0.238, 0.41, 1.14, 0.561, 0xcac0ab);
    }
    b.box(x, y + h + 0.51, z + 0.248, w + 0.93, 0.37, 0.754, white);
  }

  function stoop(x, y, z, w, steps, trim, lod) {
    const h = y / steps,
      d = 0.64;
    for (let j = 0; j < steps; j++) {
      const hy = (steps - j) * h;
      b.box(x, hy * 0.5, z + (j + 0.5) * d, w, hy, d + 0.006, concrete);
      if (!lod) b.box(x, hy - 0.067, z + (j + 0.5) * d + 0.043, w + 0.19, 0.14, d + 0.076, 0xd7c9b2);
    }
    for (const sign of [-1, 1]) {
      const x0 = x + sign * w * 0.54;
      const a = v(x0, y + 0.23, z),
        b1 = v(x0, 0.24, z + (steps - 0.72) * d);
      b.beam(a, b1, 0.231, 0.49, tint(trim, 0.83));
      b.beam(a.clone().add(v(0, 2.68, 0)), b1.clone().add(v(0, 2.68, 0)), 0.204, 0.184, trim);
      for (let j = 0; j <= steps; j += lod ? 2 : 1) {
        const p = a.clone().lerp(b1, j / steps);
        const post = j === 0 || j === steps;
        b.box(
          p.x,
          p.y + 1.32,
          p.z,
          post ? 0.317 : 0.091,
          post ? 3.25 : 2.81,
          post ? 0.32 : 0.123,
          post ? trim : tint(trim, 0.65),
        );
        if (post) b.box(p.x, p.y + 3.07, p.z, 0.45, 0.13, 0.45, trim);
      }
    }
  }

  // Five faces of a bay with a center pair of sash windows, angled sides,
  // projecting apron, trim panels and corbelled eaves.
  function bay(x, base, w, levels, storey, c, tr, edge, lod) {
    const wing = w * 0.201,
      flat = w - wing * 2,
      reach = 2.45;
    const side = Math.hypot(wing, reach),
      rot = Math.atan2(reach, wing);
    const wall = (xx, y, z, width, h, d, color, yaw = 0) => b.box(xx, y, z, width, h, d, color, [0, yaw, 0]);
    const outline = (y, h, d, color) => {
      wall(x, y, reach, flat + 0.124, h, d, color);
      for (let s of [-1, 1])
        wall(x + s * (w - wing) * 0.5, y, reach * 0.5, side + 0.163, h, d, color, s * rot);
    };
    const height = levels * storey;
    b.box(x, base + height * 0.5, reach * 0.49, flat, height, reach, c);
    outline(base + height * 0.5, height, 0.17, c);
    outline(base + 0.04, 0.43, 0.68, edge);
    outline(base + 0.346, 0.21, 0.78, tr);
    for (let s of [-1, 1]) {
      b.box(x + s * (flat * 0.5 - 0.134), base + height * 0.5, reach + 0.141, 0.424, height, 0.36, tr);
      if (!lod)
        b.box(x + s * (flat * 0.5 - 0.134), base + height * 0.5, reach + 0.327, 0.118, height, 0.088, edge);
      b.box(x + s * w * 0.49, base + height * 0.5, 0.193, 0.37, height, 0.426, tr);
    }
    b.box(x, base + height * 0.5, reach + 0.093, 0.34, height, 0.367, tr);
    for (let k = 0; k < levels; k++) {
      const y = base + k * storey;
      outline(y + 1.95, 0.34, 0.54, tr);
      outline(y + storey - 0.67, 0.294, 0.47, tr);
      outline(y + storey - 0.1, 0.456, 0.726, edge);
      outline(y + storey + 0.19, 0.163, 0.91, tr);
      for (let s of [-1, 1]) {
        glass(
          x + s * 0.24 * flat,
          y + storey * 0.54,
          reach + 0.065,
          flat * 0.414,
          storey * 0.58,
          tr,
          lod,
          tr,
        );
        glass(
          x + s * (w - wing) * 0.5,
          y + storey * 0.54,
          reach * 0.5 + 0.064,
          side - 0.93,
          storey * 0.58,
          tr,
          lod,
          tr,
          s * rot,
        );
        if (!lod) {
          const xx = x + s * 0.24 * flat;
          b.box(xx, y + 1.124, reach + 0.16, flat * 0.39, 1.05, 0.136, edge);
          b.box(xx, y + 1.124, reach + 0.24, flat * 0.374, 0.858, 0.092, c);
          b.box(xx, y + 1.124, reach + 0.307, 0.482, 0.482, 0.071, tr, [0, 0, PI / 4]);
          b.box(xx, y + storey - 1.044, reach + 0.24, flat * 0.34, 0.288, 0.38, edge);
        }
      }
    }
    outline(base + height + 0.51, 0.439, 1.094, tr);
    b.box(x, base + height + 0.491, reach * 0.57, flat, 0.39, reach * 1.06, tr);
  }

  function storefront(x, y, z, w, h, index, lod) {
    const aw = pick(awnings),
      canopy = 0.43;
    b.box(x, y + h / 2, z, w, h, 0.36, 0x363734);
    for (let j = 0; j < 4; j++) {
      const xx = x + ((j - 1.5) * w) / 4;
      pane(xx, y + 3.87, z + 0.195, w * 0.23, 6.77, (j * 5 + index) % 16, 0, F.dark ? 1 : 0.57);
      b.box(xx - w * 0.119, y + 3.82, z + 0.24, 0.17, 7.58, 0.29, 0x454c45);
      b.box(xx, y + 1.13, z + 0.281, w * 0.235, 1.61, 0.203, aw);
    }
    b.box(x, y + h - 1.252, z + 0.31, w + 0.21, 2.46, 0.45, tint(aw, 0.49));
    art.plane(
      x,
      y + h - 1.252,
      z + 0.551,
      w,
      2.25,
      tint(0xffffff, F.dark ? 1.42 : 0.93),
      null,
      tile(index, 2),
    );
    for (let j = 0; j < 13; j++) {
      const xx = x + (w / 13) * (j - 6),
        c = j % 2 ? aw : tint(aw, 1.32);
      b.box(xx, y + h - 2.9, z + 1.12, w / 13, 0.134, 2.414, c, [canopy, 0, 0]);
      b.box(xx, y + h - 3.567, z + 2.181, w / 13, 0.53, 0.096, j % 2 ? aw : white);
    }
    if (!lod)
      for (let side of [-1, 1]) {
        b.box(x + side * w * 0.49, y + h * 0.5, z + 0.144, 0.41, h, 0.41, 0x242724);
        b.box(x + side * w * 0.49, y + 0.79, z + 0.171, 0.493, 1.57, 0.524, 0x8d755e);
        lit.box(x + side * w * 0.417, y + h - 3.09, z + 0.84, 0.85, 0.063, 0.291, glow);
      }
  }

  function home(width, style, lod, idx, side, hasMural) {
    const west = side === -1;
    const vicky = style === 'victorian';
    const palette = vicky ? boards : stucco;
    const color = palette[(idx * 3 + (west ? 0 : 3) + Math.floor(r() * 3)) % palette.length];
    const tr = vicky ? white : pick([white, 0xd1c6b5, 0xd5d7c8, 0xe5c79d]),
      ed = pick(trims);
    const bottom = vicky ? 9.68 : 9.13;
    const story = vicky ? 10.87 : 9.16,
      levels = vicky ? (r() > 0.76 ? 3 : 2) : r() > 0.72 ? 2 : 1;
    const height = bottom + levels * story;
    const face = width - 0.18;
    const recessed = !vicky && lod < 2;
    if (recessed) {
      b.box(0, (height + bottom) / 2, -13.49, face, height - bottom, 26.97, color);
    } else {
      b.box(0, height * 0.5 - 1, -13.49, face, height + 2, 26.97, color);
      b.box(0, bottom * 0.5 - 0.54, 0.026, face + 0.04, bottom + 1.05, 0.139, tint(color, 0.76));
      b.box(0, 0.273, 0.152, face, 0.64, 0.29, tint(concrete, 0.76));
    }
    b.box(0, bottom - 0.19, 0.09, face + 0.11, 0.49, 0.63, tr);
    b.box(0, bottom + 0.15, 0.08, face + 0.1, 0.226, 0.78, ed);
    b.box(0, height - 0.601, 0.228, face + 0.2, 0.53, 1.11, ed);
    b.box(0, height - 0.217, 0.239, face + 0.44, 0.346, 1.45, tr);
    b.box(0, height + 0.13, -11.9, face + 0.83, 0.39, 26.1, tr);
    b.box(0, height + 0.52, -0.32, face + 0.36, 0.416, 1.748, color);
    b.box(0, height + 0.823, -0.244, face + 0.59, 0.15, 1.89, ed);
    const sign = west ? 1 : -1;
    const garageX = -0.155 * face * sign,
      entry = 0.301 * face * sign;
    if (recessed) {
      sunsetBase({ b, door }, r, face, bottom, idx, side, color, tr, ed, lod);
    } else if (hasMural) {
      art.plane(0, bottom * 0.5, 0.181, face - 0.18, bottom - 0.46, 0xf7efe6, null, tile(16, 4, 2));
      b.box(0, bottom + 0.023, 0.36, face + 0.167, 0.32, 1.073, tr);
      b.box(-face * 0.41, 4.321, 0.28, face * 0.14, 8.312, 0.261, 0x604d3d);
      door(-face * 0.41, 0.121, 0.418, 2.921, 7.189, 0x395a46, lod);
    } else if (vicky && idx === 2 && !F.hill) {
      storefront(0, 0, 0.198, face - 0.18, bottom, west ? 20 : 22, lod);
    } else {
      garage(garageX, 0.04, vicky ? face * 0.437 : face * 0.546, bottom - 0.959, tr, lod);
      const rise = vicky ? 4.27 : 1.78;
      door(entry, rise, 0.24, 3.18, vicky ? 8.15 : 7.57, ed, lod);
      stoop(entry, rise, 0.7, 3.89, vicky ? 9 : 4, tr, lod);
    }
    if (recessed) {
      sunsetUpper({ b, pane, glass }, r, face, bottom, idx, side, color, tr, ed, lod, story, levels);
    } else if (vicky && lod < 2) {
      const x = garageX * 0.943;
      bay(x, bottom, face * 0.538, levels, story, color, tr, ed, lod);
      for (let j = 0; j < levels; j++)
        glass(entry, bottom + (j + 0.57) * story, 0.143, 4.126, 5.92, ed, lod, tr);
    } else {
      for (let k = 0; k < levels; k++)
        for (let j = 0; j < 3; j++) {
          const yy = bottom + (k + 0.54) * story;
          glass((j - 1) * face * 0.277, yy, 0.14, face * (vicky ? 0.197 : 0.231), story * 0.54, ed, lod, tr);
        }
    }
    if (lod < 2) {
      for (let sign of [-1, 1]) {
        b.box(sign * (face * 0.5 - 0.34), height * 0.5, 0.194, 0.344, height, 0.375, tr);
        b.box(sign * (face * 0.5 - 0.138), height * 0.5, 0.336, 0.147, height, 0.169, tint(tr, 0.56));
        b.box(sign * (face * 0.5 - 0.54), bottom + 0.68, 0.208, 0.789, 1.029, 0.48, ed);
      }
      if (vicky) {
        for (let i = 1; i < Math.floor(face); i++)
          b.box(-face / 2 + i, height - 1, 0.32, 0.461, 0.726, 0.73, tr);
        if (!lod)
          for (let k = 0; k < levels; k++)
            for (let j = 0; j < 19; j++) {
              b.box(
                0,
                bottom + k * story + 0.28 + (j * story) / 19,
                0.005,
                face - 0.84,
                0.027,
                0.079,
                tint(color, 0.54),
              );
            }
      }
      const x = face * 0.5 - 1.36;
      b.cyl(x, height * 0.53, 0.295, 0.117, height * 0.946, tint(ed, 0.64), 7);
      for (let y of [2.5, 7.7, height - 0.41]) b.cyl(x, y, 0.302, 0.175, 0.23, ed, 8);
      if (r() < 0.66) {
        b.box(x * 0.6, height + 1.522, -4.13, 1.82, 2.58, 1.99, 0x764b3f);
        b.box(x * 0.6, height + 2.841, -4.13, 2.1, 0.21, 2.21, tr);
      }
    }
  }

  function distant(w, k) {
    const color = pick(F.sunset ? stucco : boards),
      h = 18 + r() * (F.sunset ? 7.5 : 15.2);
    b.box(0, h * 0.5 - 2, -8.54, w - 0.18, h + 4, 17.04, color);
    b.box(0, h, 0.41, w + 0.22, 0.66, 1.54, white);
    b.box(0, 4, 0.154, w - 0.27, 8, 0.62, tint(color, 0.52));
    b.box(0, 4, 0.585, w * 0.562, 7.52, 0.281, pick(trims));
    for (let i = 0; i < 3; i++) pane((i - 1) * w * 0.291, h - 4.812, 0.143, w * 0.212, 5.474, (k + i) % 16);
  }
  return { b, art, lit, home, distant, glass, door, pane, storefront, garage };
}
