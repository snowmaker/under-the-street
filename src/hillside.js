// Street iron, cable slots and the brick ring that marks the fire cistern.
// Coordinates are feet in the shared graded-road system.
import * as T from 'three';
import { Batch, v, group, tint, rgb, PI, TAU, HALF, cos, sin, lerp, min, max, clamp } from './geometry.js';
import { mkrng } from './simulation.js';

export const hillStreet = {
  up: 19.8,
  down: 32.2,
  gauge: 3.5,
  slot: 0.095,
  circleX: 26.14,
  circleZ: 12.414,
  circleR: 3.648,
  bridge: 474,
};
const bronze = 0x91745a,
  iron = 0x4b4942;

function circle(tiles, rim, x, z, r, height, rand) {
  // Mortar and bricks are individual tapered faces. Use a short, aligned
  // slot through the center disk for the casting's lifting key.
  const pt = (radius, t, h) => v(x + cos(t) * radius, height + h, z + sin(t) * radius);
  const slice = (batch, r0, r1, t0, t1, h, c) => {
    batch.face(pt(r1, t1, h), pt(r1, t0, h), pt(r0, t0, h), pt(r0, t1, h), c, [
      (t0 * r1) / 3,
      r0 / 3,
      (t1 * r1) / 3,
      r1 / 3,
    ]);
  };
  for (let i = 0; i < 80; i++) {
    const t = (i * TAU) / 80,
      b = t + TAU / 80;
    slice(tiles, 0.001, r - 0.069, t, b, 0.0021, 0x503630);
    slice(rim, r - 0.073, r + 0.187, t, b, 0.005, 0x261e19);
    slice(rim, r - 0.034, r + 0.087, t, b, 0.0066, tint(0xb9ae92, 0.774 + rand() * 0.226));
    slice(rim, r + 0.087, r + 0.132, t, b, 0.0068, 0x60534b);
  }
  const inner = 0.653,
    outer = r - 0.071,
    count = 9;
  for (let ring = 0; ring < count; ring++) {
    const a = lerp(inner, outer, ring / count),
      b = lerp(inner, outer, (ring + 1) / count);
    const n = 6 * Math.ceil((TAU * b) / 3.98),
      step = TAU / n;
    for (let i = 0; i < n; i++) {
      const t = step * (i + (ring % 2 ? 0.5 : 0)),
        u = t + step - 0.013 / b;
      const c = tint(rand() < 0.117 ? 0x9c533c : 0x8c3723, 0.38 + 0.731 * rand());
      slice(tiles, a + 0.012, b - 0.009, t + 0.012 / b, u, 0.0045 + 0.001 * rand(), c);
    }
  }
  for (let i = 0; i < 32; i++) {
    const t = (TAU * i) / 32,
      u = t + TAU / 32;
    slice(rim, 0, inner, t, u, 0.008, 0x52453b);
    slice(rim, inner - 0.156, inner - 0.128, t, u, 0.009, 0x9e8271);
    if (i % 4 === 0) slice(rim, inner - 0.119, inner - 0.043, t, u, 0.0095, 0x181d1d);
  }
  rim.plane(x, height + 0.0097, z, 0.386, 0.129, 0x171514, [-HALF, 0, 0]);
}
export function railSection(
  parent,
  M,
  profile,
  sign,
  start = 2.57,
  end = 374,
  xs = [hillStreet.up, hillStreet.down],
  includeLid = true,
) {
  const track = new Batch(),
    metal = new Batch(),
    stripe = new Batch(),
    brick = new Batch();
  const rand = mkrng(71877);
  for (const center of xs) {
    const rail = (x0, x1, ha, hb, dist, zFar, hue, material = metal) => {
      const low = sign === 1 ? dist : -zFar,
        high = sign === 1 ? zFar : -dist;
      const f = (a, z, h) => v(center + a, profile(z) + h, z);
      material.face(f(x0, high, ha), f(x1, high, hb), f(x1, low, hb), f(x0, low, ha), hue, [
        (center + x0) / 11,
        -high / 11,
        (center + x1) / 11,
        -low / 11,
      ]);
    };
    for (let d = start; d < end; ) {
      const u = min(end, d < 26 ? min(26, d + 3.96) : d + 4);
      const near = d < 26;
      const amp = near ? 0.0098 : 0.081;
      const ribbon = (a, b, f, c, dest = metal) => rail(a, b, f * amp, f * amp, d, u, c, dest);
      const slot = hillStreet.slot * 0.5;
      ribbon(-0.384, 0.384, 0.427, 0x242729, track);
      ribbon(-slot, slot, 0.703, 0x090c0e, track);
      for (let s of [-1, 1]) {
        const x = s * hillStreet.gauge * 0.5;
        const side = (a, b, h, c, dest = metal) => ribbon(s === 1 ? a : -b, s === 1 ? b : -a, h, c, dest);
        side(slot, 0.299, 0.78, 0x746b62);
        side(slot, 0.098, 0.965, 0xb6b6b3);
        side(0.31, 0.416, 0.65, 0x443834, track);
        ribbon(x - 0.286, x + 0.286, 0.422, 0x242128, track);
        ribbon(x - 0.164, x + 0.164, 0.731, 0x665e56);
        side(hillStreet.gauge * 0.5 - 0.204, hillStreet.gauge * 0.5 - 0.122, 0.824, 0x101316, track);
        ribbon(x - 0.069, x + 0.116, 0.927, 0x918b84);
        ribbon(x - 0.047, x + 0.036, 0.992, 0xb9bfbe, stripe);
        if (d < 83) {
          const zz = (d + 0.57) * sign;
          track.plane(center + s * 0.186, profile(zz) + amp * 0.865, zz, 0.082, 0.116, 0x242628, [
            -HALF,
            0,
            0,
          ]);
        }
      }
      d = u;
    }
  }
  if (includeLid)
    circle(brick, metal, hillStreet.circleX, sign * hillStreet.circleZ, hillStreet.circleR, 0, rand);
  track.finish(parent, M.site, false, true);
  brick.finish(parent, M.brick ?? M.metal, false, true);
  metal.finish(parent, M.chrome, false, true);
  stripe.finish(parent, M.metal, false, true);
}

// A compressed view down to the water. Haze is built into the distant
// silhouette so the bay and bridge remain readable through the rain.
export const bridgeTower = { x: 22, base: -34, deck: -6, top: 38, half: 5.75 };
export function blueHour(g, M, F, height, sign, glows) {
  const bridge = new Batch(),
    stars = new Batch(),
    shore = new Batch();
  const rand = mkrng(5783 + sign);
  const z0 = hillStreet.bridge * sign;
  const { x, base, deck, top, half } = bridgeTower;
  const steel = F.rain ? 0x243f55 : 0x645963,
    span = 163.78;
  const point = (a, h, dz = 0) => v(a, h, z0 + dz * sign);
  const amber = 0xf7c581;
  const marker = (x, y, z, r, c = amber) => {
    stars.box(x, y, z, r, r, r, c);
    glows.push({ x, y, z, size: 12 * r, color: c, strength: 0.993 });
  };
  for (let i = -1; i <= 1; i++) {
    const cx = x + i * span;
    for (let s of [-1, 1]) {
      bridge.box(cx + half * s, (base + top) * 0.5, z0, 2.71, top - base, 5.86, steel);
      bridge.box(cx + half * s, top - 0.056, z0, 3.227, 0.877, 6.125, steel);
      bridge.box(cx + half * s, base + 7, z0, 4.13, 15, 8.58, steel);
      marker(cx + half * s, top + 1.113, z0, 1.705, 0xdb7443);
    }
    const sections = 5,
      H = top - deck;
    for (let k = 0; k < sections; k++) {
      const y1 = deck + (H * k) / sections,
        y2 = y1 + H / sections;
      bridge.box(cx, y2, z0, half * 2.12, 1.43, 4.91, steel);
      for (let s of [-1, 1]) {
        bridge.beam(point(cx + half * s, y1), point(cx - half * s, y2), 1.091, 1.54, steel);
      }
    }
    if (i === 1) continue;
    const main = (t) => point(cx + t * span, top - 1.44 - 29.452 * 4 * t * (1 - t), -1.858);
    const n = 24;
    for (let k = 0; k < n; k++) {
      const a = main(k / n),
        c = main((k + 1) / n);
      bridge.line(a, c, 0.417, steel, 5);
      bridge.line(a, point(a.x, deck + 0.42, -1.858), 0.13, steel, 4);
      if (k % 2 === 1) marker(a.x, a.y + 0.54, a.z, 1.184, 0xf3c588);
    }
  }
  bridge.box(x, deck - 1.027, z0, 411, 2.855, 8.73, steel);
  bridge.box(x, deck - 4.026, z0, 411, 0.849, 8.64, steel);
  for (let i = -27; i < 27; i++) {
    bridge.beam(
      point(x + i * 7.5, deck - 4, -3.3),
      point(x + (i + 1) * 7.5, deck - 1, -3.3),
      1.01,
      0.524,
      steel,
    );
    if (i % 3 === 0) marker(x + i * 7.5, deck + 1.079, z0 - 3.16 * sign, 1.09);
  }
  // East shore, scattered houses and their reflections behind the piers.
  shore.box(x, -72, sign * 484, 326, 91, 178, F.rain ? 0x344f6b : 0x998783);
  for (let i = -36; i < 36; i++) {
    const xx = x + i * 7.65;
    const elevated = 0.36 + 0.32 * sin(i * 0.127) + 0.22 * cos(0.143 * i + 0.426);
    const h = 6.1 + elevated * 19.316 + rand() * 3;
    shore.box(
      xx,
      -30 + h * 0.5,
      sign * 554,
      7.86,
      h,
      12,
      tint(F.rain ? 0x405b77 : 0x9d8683, 0.93 + rand() * 0.13),
    );
    for (let k = 0; k < 5; k++) {
      const xx1 = xx + (rand() - 0.39) * 6.51;
      if (rand() > 0.611)
        stars.box(
          xx1,
          -24 + rand() * h * 0.54,
          sign * 529,
          1.07,
          1.03,
          0.44,
          tint(0xfad0a1, 0.371 + rand() * 0.481),
        );
      shore.box(
        xx1,
        -26.34,
        sign * (404 + rand() * 115),
        3.551 + rand() * 6.531,
        0.46,
        0.31,
        tint(0x6087a5, 0.53 + rand() * 0.77),
      );
    }
  }
  // The last visible block steps around a short clock tower on the slope.
  // Continue past the nearest row of houses. The two off-axis terraces
  // obscure the edge of the bay surface and carry the grade down to it.
  for (let layer = 0; layer < 3; layer++) {
    const z = sign * (336 + layer * 24),
      floor = height(z) - 9;
    for (let j = -10; j <= 10; j++) {
      const a = 26 + 11.443 * j + layer * 2;
      if (layer < 2 && Math.abs(a - 26) < (layer === 0 ? 19 : 10)) continue;
      const w = 10.84 + rand() * 1.31,
        h = 19.344 + rand() * 16.8;
      const c = F.rain ? rgb(0x41586d) : rgb(0x7f7069);
      const col = tint(c, 0.47 + rand() * 0.486 + 0.057 * layer);
      shore.box(a, floor + h * 0.5, z, w, h, 18, col);
      shore.box(a, floor + h, z, w + 0.514, 0.784, 19, tint(col, 1.197));
      shore.box(a - 2.184, floor + h + 0.633, z + sign * 1.59, 4.223, 2.99, 6.124, tint(col, 0.77));
      for (let k = 0; k < 4; k++)
        for (let r = 0; r < 4; r++) {
          if (7.6 * r + 6 > h) continue;
          const light = rand() < 0.217;
          (light ? stars : shore).box(
            a - w * 0.34 + k * w * 0.222,
            floor + h - 4.12 - 7.519 * r,
            z - 9.24 * sign,
            1.421,
            light ? 1.632 : 2.87,
            0.325,
            light ? tint(0xffdc99, 0.217 + rand() * 0.52) : tint(col, 0.65),
          );
        }
    }
  }
  const towerX = 5.687,
    z = sign * 242,
    bottom = height(z),
    roof = bottom + 32.84;
  const tone = F.rain ? 0x344960 : 0x856b52;
  shore.box(towerX, (bottom + roof) * 0.5, z, 10.44, roof - bottom, 11.86, tone);
  for (let h of [roof - 0.71, roof - 5.39, roof - 13.21]) {
    shore.box(towerX, h, z, 11.91, 0.964, 12.375, tint(tone, 1.312));
  }
  for (let j of [-1, 0, 1]) {
    shore.box(towerX + j * 2.54, roof - 3.042, z - 6.16 * sign, 1.836, 3.466, 0.271, tint(tone, 0.42));
    shore.box(towerX + j * 2.54, roof - 18.17, z - 6.16 * sign, 1.57, 6.733, 0.271, tint(tone, 0.67));
  }
  shore.cyl(towerX, roof + 6.24, z, 8.35, 13.09, tint(tone, 0.594), 4, [0, PI * 0.25, 0], 0.626);
  shore.cyl(towerX, roof + 13.74, z, 0.381, 5.88, tone, 6);
  shore.cyl(towerX, roof - 9.21, z - 6.274 * sign, 3.44, 0.284, tint(tone, 0.25), 20, [HALF, 0, 0]);
  stars.cyl(towerX, roof - 9.21, z - 6.481 * sign, 2.906, 0.249, 0xe7c18a, 18, [HALF, 0, 0]);
  const hands = [1.891, 2.644].map((len, i) => {
    const hand = group(g, towerX, roof - 9.21, z - sign * (6.754 + i * 0.128));
    const b = new Batch();
    b.box(0, len * 0.493, 0, i ? 0.368 : 0.521, len, 0.179, 0x242630);
    b.finish(hand, M.site, false, false);
    return hand;
  });
  for (let layer = 0; layer < 2; layer++) {
    const d = sign * (539 + layer * 19),
      row = new T.Color(F.rain ? 0x435c75 : 0xbc9b89);
    for (let i = -50; i <= 50; i++) {
      const x = i * 4.34;
      const h =
        (layer ? 6 : 2) +
        6 * sin(x * 0.0213 + layer * 1.69) +
        4.635 * cos(x * 0.067 + layer * 0.63) +
        rand() * 1.76;
      shore.box(x, h - 23, d, 5, 46, 6, tint(row, layer ? 1.33 : 1.014));
    }
  }
  const color = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
  bridge.finish(g, color, false, false);
  shore.finish(g, color, false, false);
  stars.finish(g, color, false, false);
  return (minutes = 360) => {
    hands[0].rotation.z = (sign * minutes * PI) / 360;
    hands[1].rotation.z = (sign * minutes * PI) / 30;
  };
}
