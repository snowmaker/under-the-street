// Stucco houses in the Avenues. Cut into a real garage and vestibule, with
// soft light falloff in the returns. Local z is positive toward the street.
import { v, tint, clamp } from './geometry.js';

const cement = 0xaaa295,
  iron = 0x342e2a;
const doors = [0xcabab0, 0x9caca3, 0x8e9da0, 0xae8971, 0xbbb59e, 0xd7cdba];

// A pot beside the entry, planted in overlapping spirals. Small enough
// to clear the delivery slot and keep both the stairs and driveway free.
function agave(b, x, tall) {
  const z = 1.056,
    h = tall ? 1.349 : 0.986;
  const clay = tall ? 0x965538 : 0x575f61;
  b.cyl(x, 0.039, z, 0.491, 0.083, 0x4b382f, 12);
  b.cyl(x, 0.507 * h, z, 0.428, h, clay, 12, null, 0.639);
  b.cyl(x, h - 0.172, z, 0.619, 0.106, tint(clay, 0.59), 12);
  b.cyl(x, h - 0.055, z, 0.694, 0.17, tint(clay, 1.18), 12);
  b.cyl(x, h + 0.037, z, 0.593, 0.057, 0x392f23, 12);
  for (let i = 0; i < 19; i++) {
    const a = 2.4 * i + x,
      f = i / 19,
      c = Math.cos(a),
      s = Math.sin(a);
    const green = [0x5f7554, 0x6b8156, 0x52684b, 0x627957][i % 4];
    const spread = (1.14 - 0.967 * f) * (0.869 + 0.116 * Math.cos(1.86 * i));
    const height = (0.44 + f * 1.82) * (tall ? 1 : 0.81);
    const at = (u, l, dy) => v(x + u * c - l * s, h + dy, z + u * s + l * c);
    const root = at(0.089, 0, 0);
    const tip = at(spread, 0, height);
    const ridge = at(spread * 0.347, 0, height * 0.652 + 0.177);
    for (let side of [-1, 1]) {
      const edge = at(spread * 0.491, 0.123 * side, height * 0.541 + 0.129);
      b.face(root, ridge, tip, edge, green, undefined, [
        tint(green, 0.41),
        tint(green, side < 0 ? 1.17 : 0.81),
        0xb9b566,
        tint(green, 1.24),
      ]);
    }
  }
}

// A raised panel and its pressed inner lip, shaded in the metal itself.
// Mitered edges occupy only a few pixels from the seat of the excavator.
function panel(b, x, y, z, w, h, paint, glass) {
  const rect = (dw, dh, f) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([u, t]) => v(x + u * (w * 0.5 - dw), y + t * (h * 0.5 - dh), z + f));
  const rim = rect(0, 0, 0),
    well = rect(0.081, 0.079, -0.044);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.face(rim[i], rim[j], well[j], well[i], tint(paint, [1.33, 0.72, 0.43, 0.61][i]));
  }
  const inside = rect(0.142, 0.133, glass ? -0.028 : 0.031);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.face(well[i], well[j], inside[j], inside[i], glass ? iron : tint(paint, [0.44, 0.64, 1.32, 0.84][i]));
  }
  if (glass) {
    b.face(...inside, iron, undefined, [0x202b30, 0x273338, 0x667479, 0x586b74]);
  } else b.face(...inside, tint(paint, 0.927));
}
function rollingDoor(b, x, w, h, finish, style, lod) {
  const z = -0.92,
    rows = style === 1 ? 4 : 5,
    cols = style === 2 ? 3 : 4;
  b.box(x, h * 0.5, z - 0.2, w + 0.24, h + 0.11, 0.17, 0x29241f);
  const width = (w - 0.45) / cols;
  for (let j = 0; j < rows; j++) {
    const cy = ((j + 0.5) * h) / rows;
    const shade =
      (j === rows - 1 ? 0.516 : j === rows - 2 ? 0.732 : j === 0 ? 0.55 : 0.783) * (1 - 0.068 * j);
    const color = tint(finish, shade);
    b.plane(x, cy, z - 0.065, w - 0.127, h / rows - 0.035, color);
    if (!lod) {
      for (let i = 0; i < cols; i++) {
        const l = i === 0 || i === cols - 1 ? 0.78 : 1;
        const px = x + (i + 0.5 - cols / 2) * width;
        const glass = j === rows - 1 && style !== 1;
        panel(b, px, cy, z, width - 0.24, glass ? 0.924 : h / rows - 0.352, tint(color, l), glass);
      }
    } else if (j === rows - 1 && style !== 1) {
      for (let i = 0; i < cols; i++)
        b.plane(x + (i + 0.5 - cols / 2) * width, cy, z, width - 0.61, 0.61, 0x34434a);
    }
  }
  for (let side of [-1, 1]) {
    const px = x + side * (w * 0.5 - 0.051);
    b.box(px, h / 2, z + 0.017, 0.122, h, 0.196, tint(finish, 0.34));
    b.box(px + side * 0.072, h / 2, z + 0.114, 0.099, h, 0.076, tint(finish, 0.6));
  }
  b.box(x, 0.059, z + 0.05, w, 0.119, 0.242, 0x39342e);
  if (!lod) {
    b.box(x, h * 0.405, z + 0.032, 0.641, 0.185, 0.122, iron);
    b.box(x, h * 0.409, z + 0.106, 0.583, 0.056, 0.075, cement);
  }
}

export function sunsetBase({ b, door }, r, face, bottom, idx, side, color, tr, ed, lod) {
  const style = (idx + (side > 0 ? 1 : 0)) % 3;
  const sign = idx === 2 || idx === 5 ? side : -side;
  const gx = -0.155 * face * sign,
    ex = 0.308 * face * sign;
  const gw = 0.539 * face,
    ew = 5.291;
  const front = 0.229,
    back = -3.44,
    high = bottom - 0.982;
  const paint = tint(color, 1.08);
  b.box(0, bottom * 0.5 - 1, -15.12, face, bottom + 2, 23.48, color);
  // Wide walls close the gaps either side of both openings. The inner
  // corners are in shadow, even on a foggy morning with no direct sun.
  const cut = [
    [-face * 0.5 * sign, gx - sign * gw * 0.5],
    [gx + sign * gw * 0.5, ex - sign * ew * 0.5],
    [ex + sign * ew * 0.5, face * 0.5 * sign],
  ];
  for (const [a, d] of cut) {
    const x = (a + d) / 2,
      w = Math.abs(d - a);
    b.box(x, high * 0.5 - 0.35, (front + back) / 2, w, high + 0.7, front - back, paint, null, null, (v, n) =>
      n.z > 0.86 ? (v.y < 1 ? 0.76 : 0.878) : 0.17 + 0.43 * clamp((v.z + 0.87) / 1.03, 0, 1),
    );
    b.box(x, 0.16, front - 0.03, w, 0.475, 0.157, tint(color, 0.56));
  }
  b.box(
    0,
    (high + bottom) * 0.5,
    (front + back) / 2,
    face,
    bottom - high,
    front - back,
    paint,
    null,
    null,
    (v, n) => (n.y < -0.3 ? 0.31 : 0.75),
  );
  const finish = tint(doors[Math.floor(r() * doors.length)], 0.874 + 0.24 * r());
  rollingDoor(b, gx, gw, high, finish, style, lod);
  b.box(gx, -0.038, 0.123, gw, 0.129, 2.48, tint(cement, 0.58));
  const rise = style === 0 ? 1.416 : 1.083;
  b.box(ex, high * 0.5, -3.104, ew, high, 0.672, tint(color, 0.29));
  door(ex, rise, -2.743, 3.166, high - rise - 0.271, tint(ed, 0.585), lod);
  const count = style === 0 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const top = (rise * (count - i)) / count;
    const z = i * 1.09 - 0.493;
    b.box(ex, top * 0.5, z - 1.174, ew - 0.177, top, 2.92, tint(cement, 0.52 + i * 0.125));
    b.box(ex, top - 0.072, z - 1.157, ew - 0.126, 0.15, 3.023, tint(0xcac2b5, 0.63 + i * 0.178));
  }
  const light = ex + sign * (ew * 0.5 + 0.612);
  b.box(light, 6.28, 0.308, 0.316, 1.13, 0.216, iron);
  b.cyl(light, 6.333, 0.593, 0.227, 0.748, 0xdfcca6, 8);
  b.cyl(light, 6.747, 0.593, 0.31, 0.166, iron, 8, null, 0.133);
  b.cyl(light, 5.958, 0.593, 0.281, 0.128, iron, 8);
  b.box(light, 3.872, 0.421, 1.096, 0.867, 0.431, tint(ed, 0.52));
  b.box(light, 4.265, 0.441, 1.164, 0.194, 0.543, iron);
  b.plane(light, 3.984, 0.651, 0.603, 0.127, tr);
  if (!lod && style !== 2) agave(b, light, style === 1);
}

// The two Sunset plans wrap a room around the front of the garage.
// A small side light in each return makes the difference from a row of
// flat windows especially visible from the cab, looking up the hill.
export function sunsetUpper(
  { b, pane, glass },
  r,
  face,
  bottom,
  idx,
  side,
  color,
  tr,
  ed,
  lod,
  story,
  levels,
) {
  const style = (idx + (side > 0 ? 1 : 0)) % 3;
  const sign = idx === 2 || idx === 5 ? side : -side;
  const x = -0.144 * face * sign;
  const span = face * (style === 2 ? 0.521 : 0.567);
  const reach = [2.39, 2.04, 1.692][style];
  const wing = style === 0 ? 1.781 : style === 2 ? 1.311 : 0.08;
  const flat = span - 2 * wing,
    sideLength = Math.hypot(wing, reach);
  const paint = tint(color, 1.135);
  const white = tint(tr, 1.095);
  function windowWall(cx, y, z, w, yaw, first, last, tex, shade, main) {
    const u = Math.cos(yaw),
      q = Math.sin(yaw),
      rot = [0, yaw, 0];
    const box = (dx, dy, dz, a, h, d, c) =>
      b.box(cx + u * dx + q * dz, y + dy, z + u * dz - q * dx, a, h, d, c, rot);
    const width = w - (main ? 1.39 : 0.73),
      h = story * 0.59,
      sill = story * 0.243;
    const mid = sill + h / 2;
    // A recessed glass plane, a broad lintel and the four narrow
    // edges of the wood sash, all contained by the wall opening.
    const depth = main ? 0.259 : 0.132;
    box(0, story * 0.5, -depth - 0.178, w, story, 0.323, tint(paint, 0.54));
    box(0, sill / 2, -depth * 0.5, w + 0.095, sill, depth, paint);
    box(0, story * 0.5 + mid * 0.5 + h * 0.25, -depth * 0.5, w + 0.095, story - mid - h * 0.5, depth, paint);
    for (let s of [-1, 1]) {
      box(s * (w + width) * 0.25, mid, -depth * 0.5, (w - width) * 0.5, h, depth, paint);
      box(s * (width * 0.5 - 0.078), mid, -depth * 0.421, 0.152, h + 0.11, depth * 0.95, white);
    }
    box(0, sill + 0.065, -depth * 0.334, width + 0.115, 0.19, depth, white);
    box(0, mid + h * 0.5 - 0.1, -depth * 0.356, width + 0.071, 0.19, depth, white);
    box(0, sill - 0.134, 0.027, width + 0.243, 0.092, 0.164, tint(color, 0.51));
    pane(cx - q * depth * 0.918, y + mid, z - u * depth * 0.918, width - 0.099, h - 0.088, tex, yaw, shade);
    if (main) {
      for (let s of [-1, 1]) box(s * width * 0.27, mid, -depth * 0.536, 0.135, h, depth * 0.79, white);
      box(0, sill + 0.74, -depth * 0.533, width, 0.123, depth * 0.774, white);
    } else if (!lod) box(0, sill + 1.67, -depth * 0.416, width, 0.137, depth * 0.84, white);
    if (first) {
      box(0, 0.131, -0.114, w + 0.073, 0.312, 0.41, tint(color, 0.869));
      box(0, -0.075, -0.11, w + 0.097, 0.153, 0.41, tint(color, 0.477));
    }
    if (last) {
      box(0, story - 0.124, -0.054, w + 0.259, 0.561, 0.531, white);
      box(0, story + 0.216, -0.054, w + 0.307, 0.14, 0.619, tint(ed, 0.743));
    }
  }
  for (let k = 0; k < levels; k++) {
    const y = bottom + k * story;
    const t = Math.floor(r() * 16),
      light = 0.459 + r() * 0.234;
    const sideTex = Math.floor(r() * 16),
      sideLight = 0.471 + r() * 0.207;
    windowWall(x, y, reach, flat, 0, !k, k === levels - 1, t, light, true);
    for (let s of [-1, 1]) {
      windowWall(
        x + s * (span - wing) * 0.5,
        y,
        reach * 0.5,
        sideLength,
        s * Math.atan2(reach, wing),
        !k,
        k === levels - 1,
        (sideTex + (s > 0 ? 5 : 0)) % 16,
        sideLight,
        false,
      );
    }
    glass(sign * face * 0.307, y + story * 0.534, 0.074, face * 0.181, story * 0.571, white, lod, tr);
  }
  // Close both the underside and roof of the bay all the way to the
  // stucco at the front wall, including in the steep grade camera.
  for (let bottomFace of [true, false]) {
    const y = bottomFace ? bottom - 0.088 : bottom + levels * story;
    const pts = [
      v(x - span * 0.5, y, 0),
      v(x - flat * 0.5, y, reach),
      v(x + flat * 0.5, y, reach),
      v(x + span * 0.5, y, 0),
    ];
    if (bottomFace) pts.reverse();
    b.face(...pts, bottomFace ? tint(color, 0.4) : tr);
  }
}
