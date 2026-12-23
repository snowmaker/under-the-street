import * as T from 'three';
import { Batch, group, v, rgb, tint, PI, TAU, HALF, lerp, clamp, sin, cos } from './geometry.js';
import { mkrng } from './simulation.js';

const asphaltGrey = 0x24282a,
  rubber = 0x17191b,
  rim = 0x999b9d,
  glass = 0x24333b;
const colors = [0xb2b5ad, 0xe0dbd1, 0x59666a, 0x343b41, 0x673637, 0x768385, 0xcfceca, 0x42556b, 0x333a44];

// UVs below zero identify glass in the merged vehicle buffer. The
// normalized portion of that range maps onto each pane, including curved glass.
const glassUV = [-4, 0, -3, 1];
function mirrorFace(b, points, c, t, uv) {
  const [a, d, e, f] = points;
  if (t === 1) b.face(a, d, e, f, c, uv);
  else b.face(f, e, d, a, c, uv);
}
export function automobile(kind, color, F, lod = 0) {
  const b = new Batch(),
    light = new Batch();
  const van = kind === 'van',
    hatch = kind === 'hatch',
    taxi = kind === 'taxi';
  // Outer sections extend through the wheel wells. The rocker, waist,
  // window shoulder and roof have separate radii and different highlights.
  const front = van ? -8.43 : hatch ? -6.78 : -7.737;
  const back = van ? 8.143 : hatch ? 6.93 : 7.55;
  const base = van ? 3.44 : hatch ? 3.148 : 2.91;
  const roof = van ? 7.54 : hatch ? 5.35 : 4.869;
  const width = van ? 3.284 : 3.011;
  const upper = van ? width - 0.233 : width - 0.58;
  const frontGlass = van ? -5.23 : -4.13,
    lastGlass = van ? 7.269 : hatch ? 5.886 : 5.327;
  const startRoof = van ? -3.82 : hatch ? -1.52 : -1.178;
  const endRoof = van ? 7.36 : hatch ? 4.47 : 2.24;
  const wc = [front + 2.572, back - 2.589];
  const low = [
    [front, 0.84, base - 0.813, width - 0.461],
    [front + 0.428, 0.669, base - 0.51, width - 0.129],
    [frontGlass, 0.686, base - 0.042, width],
    [-1.328, 0.649, base + 0.017, width],
    [2.67, 0.652, base + 0.09, width],
    [lastGlass, 0.721, base + 0.19, width - 0.053],
    [back - 0.374, 0.725, base + 0.099, width - 0.098],
    [back, 0.993, base - 0.122, width - 0.419],
  ];
  const weath = tint(color, 0.646);
  const lampsOn = F.dark || F.dusk || F.rain;
  // Soft crown on the hood, trunk and roof, with rolled shoulders.
  const shell = (a, z, y0, y1, r0, r1, bulge, bright) => {
    const cuts = lod ? [-1, -0.62, 0.62, 1] : [-1, -0.92, -0.68, 0, 0.68, 0.92, 1];
    function P(t, z, y, r) {
      return v(t * r, y + bulge * (1 - t ** 4), z);
    }
    for (let j = 1; j < cuts.length; j++) {
      const u = cuts[j - 1],
        w = cuts[j];
      b.face(
        P(u, a, y0, r0),
        P(u, z, y1, r1),
        P(w, z, y1, r1),
        P(w, a, y0, r0),
        tint(color, bright * (j === 1 || j === cuts.length - 1 ? 0.89 : 1)),
      );
    }
  };
  // Flared fenders, hood and rolled seam above each bumper.
  for (let i = 1; i < low.length; i++) {
    const [a, al, ah, aw] = low[i - 1],
      [z, zl, zh, zw] = low[i];
    shell(a, z, ah, zh, aw - 0.215, zw - 0.215, 0.094, 1.085);
    for (let side of [-1, 1]) {
      const at = (x, y, d) => v(side * x, y, d);
      const profile = (l, h, w, d) => [
        at(w - 0.33, l, d),
        at(w - 0.019, l + 0.31, d),
        at(w + 0.024, h - 0.451, d),
        at(w - 0.051, h - 0.17, d),
        at(w - 0.22, h, d),
      ];
      const pa = profile(al, ah, aw, a),
        pz = profile(zl, zh, zw, z);
      for (let q = 0; q < 4; q++) {
        const h = [0, 0.19, 0.77, 0.879, 1];
        const tint0 = q === 0 ? weath : q === 2 ? tint(color, 1.31) : color;
        const corners = [pa[q], pa[q + 1], pz[q + 1], pz[q]];
        if (side < 0) corners.reverse();
        b.face(...corners, tint0);
        // Encode normalized trim height independently of the car's world
        // position so a row of parked cars can use one paint material.
        for (let k = 0; k < 4; k++) {
          const u = b.uv.length - 8 + 2 * k;
          b.uv[u] = 3 + corners[k].z * 0.11;
          b.uv[u + 1] = h[k === 0 || k === 3 ? q : q + 1];
        }
      }
    }
  }
  for (let s of [-1, 1]) {
    const x = s * (width - 0.28);
    const cross = (d, w, y) => v(s * w, y, d);
    // Upper greenhouse. The pillars follow the glass rather than a box.
    const A = cross(frontGlass, width - 0.203, base - 0.056),
      B = cross(startRoof, upper, roof - 0.18);
    const C = cross(endRoof, upper, roof - 0.18),
      D = cross(lastGlass, width - 0.229, base + 0.201);
    if (!van) mirrorFace(b, [A, B, C, D], glass, s, glassUV);
    else {
      const P = A.clone().lerp(D, 0.378),
        Q = B.clone().lerp(C, 0.337);
      mirrorFace(b, [A, B, Q, P], glass, s, glassUV);
      mirrorFace(b, [P, Q, C, D], color, s);
      b.beam(P, Q, 0.21, 0.137, iron());
    }
    b.beam(A, B, 0.196, 0.169, color);
    b.beam(C, D, van ? 0.49 : 0.306, 0.212, color);
    b.beam(B, C, 0.24, 0.197, color);
    b.beam(A, D, 0.075, 0.064, rim);
    b.beam(A.clone().lerp(D, 0.492), B.clone().lerp(C, 0.479), 0.204, 0.246, 0x171e24);
    if (van || hatch) b.beam(A.clone().lerp(D, 0.812), B.clone().lerp(C, 0.777), 0.16, 0.15, asphaltGrey);
    const side1 = s * (width + 0.042);
    b.box(side1, 1.791, 0.581, 0.042, 1.739, 0.041, tint(color, 0.22));
    if (!lod) {
      b.box(side1, base - 0.528, -1.728, 0.057, 0.041, 4.534, tint(color, 1.27));
      b.box(side1, 1.738, -3.633, 0.046, 1.636, 0.033, tint(color, 0.31));
      b.box(side1, 1.724, 3.815, 0.039, 1.442, 0.036, tint(color, 0.38));
      b.beam(A.clone().lerp(B, 0.14), v(x + s * 0.416, base + 0.354, -2.788), 0.086, 0.101, iron());
      b.oval(x + s * 0.44, base + 0.265, -2.747, 0.328, 0.143, 0.293, tint(color, 0.81), null, 8, 5);
    }
    b.box(side1, base - 0.398, 0.183, 0.075, 0.131, 0.585, rim);
    b.box(side1, base - 0.313, 3.511, 0.081, 0.139, 0.591, rim);
    b.oval(x + s * 0.413, base + 0.286, -2.788, 0.37, 0.166, 0.276, asphaltGrey, null, 7, 4);
    b.box(s * (width - 0.047), 0.851, 0.01, 0.14, 0.21, back - front - 3.86, 0x353839);
    if (!lod) b.box(side1, 2.11, 0.929, 0.041, 0.072, back - front - 4.63, tint(color, 0.61));
    for (let d of wc) {
      const rad = van ? 1.227 : 1.088;
      b.cyl(s * (width - 0.267), rad, d, rad, 0.626, rubber, 14, [0, 0, HALF]);
      b.cyl(s * (width + 0.077), rad, d, rad * 0.68, 0.079, rim, 12, [0, 0, HALF]);
      b.cyl(s * (width + 0.122), rad, d, rad * 0.534, 0.039, 0x43464a, 12, [0, 0, HALF]);
      b.cyl(s * (width + 0.153), rad, d, rad * 0.207, 0.068, rim, 9, [0, 0, HALF]);
      if (!lod) {
        for (let j = 0; j < 6; j++)
          b.box(
            s * (width + 0.154),
            rad + 0.42 * cos((j * TAU) / 6),
            d + 0.42 * sin((j * TAU) / 6),
            0.047,
            0.446,
            0.102,
            rim,
            [(j * TAU) / 6, 0, 0],
          );
        b.ring(s * (width + 0.08), rad, d, rad * 0.895, 0.118, rubber, [0, HALF, 0], 14, 5);
        const point = (k, offset, side) =>
          v(
            s * (width + side),
            rad + (rad + offset) * sin((k * PI) / 14),
            d + (rad + offset) * cos((k * PI) / 14),
          );
        for (let k = 0; k < 14; k++) {
          for (const [start, end, c, side] of [
            [0.015, 0.174, 0x0d0f12, 0.039],
            [0.167, 0.287, tint(color, 1.14), 0.066],
          ]) {
            mirrorFace(
              b,
              [
                point(k, start, side),
                point(k, end, side + 0.011),
                point(k + 1, end, side + 0.011),
                point(k + 1, start, side),
              ],
              c,
              s,
            );
          }
        }
      }
    }
    const z = s < 0 ? front : back;
    const y = s < 0 ? base - 0.813 : base - 0.127;
    b.box(0, (y + 0.87) * 0.5, z, width * 1.679, y - 0.87, 0.181, color);
    if (!lod) {
      b.round(0, 1.162, z + s * 0.016, width * 1.83, 0.675, 0.593, 0.173, color);
      b.round(0, 0.912, z + s * 0.062, width * 1.81, 0.231, 0.617, 0.081, asphaltGrey);
      b.box(0, 1.11, z + s * 0.331, width * 1.614, 0.05, 0.051, tint(rim, 0.619));
      b.round(0, y - 0.033, z - 0.083 * s, width * 1.747, 0.268, 0.592, 0.112, tint(color, 1.063));
    } else b.box(0, 1.113, z + s * 0.11, width * 1.75, 0.419, 0.159, asphaltGrey);
    b.box(0, 1.593, z + s * 0.112, s < 0 ? 2.956 : 1.49, s < 0 ? 0.787 : 0.737, 0.069, 0x141719);
    b.box(0, 1.529, z + s * (lod ? 0.159 : 0.347), 1.062, 0.502, 0.084, 0xd7d5c7);
    if (!lod) {
      for (let dx of [-0.354, -0.217, -0.067, 0.067, 0.221, 0.361])
        b.box(dx, 1.529, z + s * 0.398, 0.062, 0.201, 0.017, 0x465152);
      for (let j = 0; j < 5; j++)
        b.box(0, 1.256 + j * 0.121, z + s * 0.235, s < 0 ? 2.93 : 1.342, 0.039, 0.029, 0x8c9088);
    }
    if (s < 0) {
      b.box(0, 1.864, z - 0.197, 2.871, 0.046, 0.065, rim);
      b.box(0, 1.234, z - 0.165, 2.935, 0.052, 0.046, rim);
    }
    for (let side of [-1, 1]) {
      const lx = side * (width - 0.877),
        ly = y - 0.321;
      const head = s < 0,
        hue = head ? (lampsOn ? 0xffebc5 : 0xb4b5aa) : lampsOn ? 0xf43721 : 0x7f1f19;
      if (!head) {
        // Side marker and return around the rolled corners.
        b.box(side * (width - 0.099), ly, back - 0.557, 0.169, 0.41, 1.133, 0x681919);
        light.box(side * (width - 0.041), ly, back - 0.545, 0.096, 0.195, 1.064, hue);
        if (van) light.box(side * (width - 0.452), ly + 0.666, back + 0.196, 0.223, 1.308, 0.142, hue);
      }
      if (lod) {
        b.box(lx, ly, z + s * 0.137, 1.324, 0.476, 0.271, asphaltGrey);
        light.box(lx, ly, z + s * 0.29, 1.212, 0.244, 0.087, hue);
      } else {
        const angle = [0, side * s * 0.222, side * s * 0.041];
        b.round(lx, ly, z + s * 0.126, 1.38, 0.489, 0.376, 0.112, iron(), angle);
        b.round(lx, ly + 0.047, z + s * 0.172, 1.263, 0.37, 0.368, 0.094, head ? 0x797c7d : 0x671d19, angle);
        for (const span of [-0.31, 0.116]) {
          const zz = z + s * (0.399 - span * 0.241);
          b.cyl(lx + side * span, ly, zz, 0.172, 0.109, rim, 12, [HALF, 0, 0]);
          light.cyl(lx + side * span, ly, zz + s * 0.069, 0.142, 0.039, hue, 14, [HALF, 0, 0]);
        }
        light.box(lx, ly - 0.143, z + s * 0.415, 1.195, 0.055, 0.098, hue, angle);
        light.box(
          lx + side * 0.521,
          ly - 0.036,
          z + s * 0.278,
          0.097,
          0.235,
          0.111,
          head ? 0xf1832d : 0xc11d17,
          angle,
        );
        if (head) light.box(lx, 1.126, z + s * 0.338, 0.45, 0.093, 0.046, lampsOn ? 0xffeddc : 0x535758);
      }
    }
  }
  for (let j of [0, 1]) {
    const w = width - (j ? 0.229 : 0.203),
      bottom = j ? base + 0.201 : base - 0.056;
    const a = j ? lastGlass : frontGlass,
      c = j ? endRoof : startRoof;
    const n = lod ? 3 : 7;
    const edge = (k, top) => {
      const u = (k * 2) / n - 1;
      return v(
        (top ? upper : w) * u,
        (top ? roof - 0.18 : bottom) + (1 - u * u) * (top ? 0.13 : 0.093),
        (top ? c : a) + (van ? 0.058 : 0.269) * (1 - u * u) * (j ? 1 : -1),
      );
    };
    for (let k = 0; k < n; k++) {
      const uv = j && van ? null : [-4 + k / n, 0, -4 + (k + 1) / n, 1];
      mirrorFace(
        b,
        [edge(k, 0), edge(k, 1), edge(k + 1, 1), edge(k + 1, 0)],
        j && van ? color : glass,
        j ? -1 : 1,
        uv || undefined,
      );
      if (uv) {
        const a = uv[0],
          d = uv[2];
        const corners = j ? [d, 0, d, 1, a, 1, a, 0] : [a, 0, a, 1, d, 1, d, 0];
        for (let t = 0; t < 8; t++) b.uv[b.uv.length - 8 + t] = corners[t];
        // Use the true tangent of the bowed pane at each shared vertex.
        // Flat normals otherwise saw the reflected horizon into strips.
        for (let corner = 0; corner < 4; corner++) {
          const idx = j ? (corner < 2 ? k + 1 : k) : corner < 2 ? k : k + 1;
          const u = (2 * idx) / n - 1,
            top = corner === 1 || corner === 2;
          const du = v(
            top ? upper : w,
            -2 * u * (top ? 0.13 : 0.093),
            -2 * u * (van ? 0.058 : 0.269) * (j ? 1 : -1),
          );
          const dy = edge(idx, 1).sub(edge(idx, 0));
          const normal = dy
            .cross(du)
            .normalize()
            .multiplyScalar(j ? -1 : 1);
          normal.toArray(b.n, b.n.length - 12 + corner * 3);
        }
      }
      b.beam(edge(k, 1), edge(k + 1, 1), 0.15, 0.14, color);
      b.beam(edge(k, 0), edge(k + 1, 0), 0.089, 0.073, iron());
    }
    if (!j && !lod) {
      b.line(edge(1, 0), edge(4, 0).lerp(edge(4, 1), 0.114), 0.027, iron(), 5);
      b.line(edge(3, 0), edge(6, 0).lerp(edge(6, 1), 0.116), 0.027, iron(), 5);
    }
    if (!lod) b.box(0, bottom + 0.064, a, 2 * w, 0.084, 0.118, iron());
  }
  const mid = (startRoof + endRoof) * 0.5;
  shell(startRoof - 0.19, mid, roof - 0.175, roof - 0.111, upper, upper + 0.042, 0.178, 1.07);
  shell(mid, endRoof + 0.207, roof - 0.111, roof - 0.175, upper + 0.042, upper, 0.178, 1.07);
  if (taxi) {
    b.box(0, roof + 0.278, 0.79, 1.985, 0.418, 0.637, 0x94896d);
    light.box(0, roof + 0.279, 0.79, 1.984, 0.311, 0.665, 0xffda76);
  }
  if (van) {
    b.box(0, roof + 0.239, 0.812, 2.93, 0.344, 4.23, 0x686867);
    b.box(0, roof + 0.422, 0.81, 2.872, 0.218, 4.037, 0xb4b0a9);
  }
  const shade = new Batch();
  shade.plane(0, 0.056, 0, width * 3.88, 1.586 * (back - front), 0xffffff, [-HALF, 0, 0]);
  for (let d of wc)
    for (let s of [-1, 1]) {
      shade.plane(s * (width - 0.21), 0.071, d, 2.11, 3.433, 0xffffff, [-HALF, 0, 0]);
    }
  if (!lod) {
    for (let s of [-1, 1]) {
      b.box(s * (width - 0.31), 1.247, front + 0.284, 0.423, 0.324, 1.293, color);
      b.box(s * (width - 0.93), 1.242, front - 0.26, 0.862, 0.191, 0.087, 0x292c2e);
      b.line(
        v(s * (width - 0.562), base - 0.53, front + 0.619),
        v(s * (width - 0.721), base - 0.04, frontGlass),
        0.028,
        tint(color, 0.42),
        4,
      );
      b.box(s * (width - 1.033), 1.073, back + 0.242, 0.55, 0.163, 0.115, 0x9c271d);
      b.cyl(s * (width - 1.017), 0.777, back, 0.112, 0.83, rim, 9, [HALF, 0, 0]);
      b.cyl(s * (width - 1.017), 0.777, back + 0.419, 0.089, 0.038, 0x141414, 9, [HALF, 0, 0]);
      for (let i = 0; i < 4; i++) b.box(0, 1.364 + 0.121 * i, front - 0.194, 2.99, 0.031, 0.05, 0x858780);
      for (const d of wc) {
        const rad = van ? 1.227 : 1.088;
        for (let j = -5; j <= 5; j++) {
          const an = (j - 0.5) * 0.285,
            ae = (j + 0.5) * 0.285;
          b.beam(
            v(s * (width + 0.08), rad + 1.06 * rad * cos(an), d + 1.06 * rad * sin(an)),
            v(s * (width + 0.08), rad + 1.06 * rad * cos(ae), d + 1.06 * rad * sin(ae)),
            0.076,
            0.09,
            tint(color, 0.63),
          );
        }
      }
    }
  }
  return { b, light, shade };
}
function iron() {
  return 0x171a1f;
}
export function traffic(g, F, M, grade, sign, seed, glows = []) {
  const r = mkrng(37031 + seed * 31 + sign);
  const parked = new Batch(),
    lamps = new Batch(),
    dark = new Batch();
  const night = F.dark || F.rain || F.dusk;
  const parts = (kind, color, lod) => automobile(kind, color, F, lod);
  for (let side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      if (j === 0 && side < 0 && sign === 1) continue;
      if (F.dusk && (j % 2 === 1 || j > 3)) continue;
      if (j > 1 && r() < 0.23) continue;
      const x = 26 + side * (17.145 + r() * 0.436);
      const z = sign * ([35.34, 59.73, 83.41, 104.9, 192.4, 232.87][j] + r() * 3.1);
      const dir = side === -1 ? PI : 0;
      const kind =
        (F.dusk && (side === -1 || j === 2)) || (j === 2 && side === 1)
          ? 'van'
          : r() < 0.56
            ? 'hatch'
            : 'sedan';
      const model = parts(kind, colors[Math.floor(r() * colors.length)], j > 1);
      const rot = dir + (r() - 0.5) * 0.051;
      if (night) {
        const front = side === sign,
          ht = kind === 'van' ? 3.44 : kind === 'hatch' ? 3.148 : 2.91;
        const dz = front
          ? kind === 'van'
            ? 8.43
            : kind === 'hatch'
              ? 6.78
              : 7.737
          : kind === 'van'
            ? 8.14
            : kind === 'hatch'
              ? 6.93
              : 7.55;
        const zz = z - sign * (dz + 0.43);
        for (let ox of [-2.11, 2.11]) {
          glows.push({
            x: x + ox,
            y: grade(zz) + ht - (front ? 1.14 : 0.446),
            z: zz,
            size: front ? 3.261 : 1.99,
            color: front ? 0xffda98 : 0xff2917,
            strength: front ? 0.87 : 0.71,
          });
        }
      }
      const slope = (grade(z + 1) - grade(z - 1)) / 2;
      for (let [batch, geo] of [
        [parked, model.b],
        [lamps, model.light],
        [dark, model.shade],
      ]) {
        batch.append(geo, x, grade(z) - 0.005, z, rot, slope);
      }
    }
  }
  parked.finish(g, M.vehicle, true, true);
  lamps.finish(g, M.lamps, false, false);
  dark.finish(g, M.shade, false, false);
  const rolling = [];
  function drive(kind, color, offset, lane, dir) {
    const car = group(g);
    const p = parts(kind, color, 1);
    p.b.finish(car, M.vehicle, false, true);
    p.light.finish(car, M.lamps, false, false);
    p.shade.finish(car, M.shade, false, false);
    car.rotation.y = dir * HALF;
    const z = (135 + lane * 14) * sign;
    car.position.set(26, grade(z) + 0.086, z);
    rolling.push({ car, dir, offset });
  }
  drive(F.key === 'fidi' ? 'taxi' : 'sedan', F.key === 'fidi' ? 0xd4a735 : 0x67929d, 98, 0, -1);
  drive('hatch', 0x953e38, 65, 1, 1);
  return (time) => {
    for (const { car, offset, dir } of rolling) {
      car.position.x = 26 + dir * (94 - ((time * 23.34 + offset) % 233));
      car.visible = Math.abs(car.position.x - 26) < 87;
    }
  };
}
