// Dogpatch. Old industrial sheds, cranes and their rigging are laid out in
// the same feet and facade coordinates as the row houses and the storefronts.
import { Batch, v, tint, PI, TAU, HALF, cos, sin, lerp, clamp } from './geometry.js';
import { mkrng } from './simulation.js';
import { tile } from './streetsigns.js';

const ferrous = 0x34373b,
  galv = 0x767b76,
  oil = 0x25272a,
  oxide = 0x883f30,
  concrete = 0x888072,
  brass = 0xbc892c,
  timber = 0x886040,
  roof = 0x374149,
  red = 0xb44f37;
const tan = 0xc39b73;
export function yardAtlas(draw) {
  const r = mkrng(73892);
  function scuff(g, w, h, n = 1400) {
    for (let i = 0; i < n; i++) {
      const span = i % 2 ? 2.3 : 11;
      g.fillStyle = i % 3 ? '#230d0111' : '#eed9b416';
      g.fillRect(r() * w, r() * h, 0.4 + r() * span, 0.47 + 7.4 * r());
    }
    const soot = g.createLinearGradient(0, 0, 0, h);
    soot.addColorStop(0, '#0f132371');
    soot.addColorStop(0.09, '#00020708');
    soot.addColorStop(0.72, '#15090900');
    soot.addColorStop(1, '#150b0e59');
    g.fillStyle = soot;
    g.fillRect(0, 0, w, h);
  }
  function masonry(g, w, h, k) {
    g.fillStyle = '#84695b';
    g.fillRect(0, 0, w, h);
    const colors = ['#96533d', '#83503f', '#754630', '#ac6549', '#824a3a', '#ab6042', '#944935'];
    const v = 12.77,
      u = v * 2.49;
    for (let row = 0; row <= Math.ceil(h / v); row++) {
      for (let x = ((row % 2) - 1) * u * 0.5; x < w; x += u) {
        const y = row * v;
        g.fillStyle = colors[Math.floor(r() * colors.length)];
        g.fillRect(x, y, u - 1.12, v - 1.04);
        g.fillStyle = '#2c0d0b4f';
        g.fillRect(x, y + v - 2.8, u - 1.12, 1.64);
        if (r() < 0.24) {
          g.fillStyle = '#2e232328';
          g.fillRect(x + r() * u * 0.44, y + 2, r() * u * 0.61, 4);
        }
      }
    }
    if (k) {
      g.save();
      g.globalAlpha = 0.74;
      g.fillStyle = '#edd5a8';
      g.font = '900 193px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('IRON WORKS', w / 2, h * 0.398, w * 0.921);
      g.font = 'bold 66px monospace';
      g.fillText('CASTINGS   •   REPAIRS', w / 2, h * 0.67, w * 0.792);
      for (let i = 0; i < 4700; i++) {
        g.fillStyle = i % 4 ? '#461b1139' : '#a0644699';
        g.fillRect(r() * w, r() * h, r() * 9.4, r() * 5.1);
      }
      g.restore();
    }
    scuff(g, w, h, 3900);
  }
  draw(16, 4, 2, (g, w, h) => masonry(g, w, h, false));
  draw(32, 4, 2, (g, w, h) => masonry(g, w, h, true));
  draw(36, 4, 2, (g, w, h) => {
    for (let x = 0; x < w; x += 17) {
      for (let [i, c] of ['#454f55', '#636c6d', '#748080', '#897f6c', '#666c6c'].entries()) {
        g.fillStyle = c;
        g.fillRect(x + i * 3.4, 0, 4, h);
      }
      if (r() < 0.38) {
        g.fillStyle = '#9a4b2a99';
        g.fillRect(x + 4, h * 0.56 + r() * h * 0.41, 1 + r() * 3, h * 0.45);
      }
    }
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 31; i++) {
        g.fillStyle = '#241a1975';
        g.fillRect(33 * i + 4, j * (h / 2 - 9) + 8, 4, 5);
      }
    }
    scuff(g, w, h);
  });
  // Divided factory lights. Some panes reflect the water. Others are warm
  // inside, with workshop pendants, shelves, or steel posts behind them.
  for (let k = 0; k < 3; k++)
    draw(k === 0 ? 20 : k === 1 ? 28 : 0, 4, 1, (g, w, h) => {
      g.fillStyle = '#1d2526';
      g.fillRect(0, 0, w, h);
      const cols = 23,
        rows = 5;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const x = (i * w) / cols,
            y = (j * h) / rows;
          const on = k !== 0 && r() < (k === 1 ? 0.91 : 0.36);
          const palette = on
            ? ['#f3bd66', '#dd9b53', '#fac879', '#f5ca80', '#eca55d']
            : j < 2
              ? ['#927466', '#585a5c', '#706865', '#846e63']
              : ['#49545a', '#45464a', '#393d3b', '#535557'];
          g.fillStyle = palette[Math.floor(r() * palette.length)];
          g.globalAlpha = 0.55 + r() * 0.45;
          g.fillRect(x + 1, y + 2, w / cols - 3, h / rows - 4);
          g.fillStyle = '#10161a66';
          g.fillRect(x + 1, y + 1, w / cols - 3, 6);
          if (r() < 0.43) g.fillRect(x + 3, y + 4, 8, 18 + 11 * r());
        }
      g.globalAlpha = 1;
      for (let i = 0; i < 4; i++) {
        const x = 73 + 271 * i;
        g.fillStyle = '#24292aaa';
        g.fillRect(x, 0, 4, 71);
        g.fillRect(x - 24, 68, 48, 12);
        if (k) {
          g.fillStyle = '#ffdfae';
          g.fillRect(x - 17, 80, 34, 5);
        }
      }
      for (let i = 0; i < 50; i++) {
        g.fillStyle = '#231e1c72';
        g.fillRect(w * r(), h * (0.79 + r() * 0.19), 4 + 23 * r(), 80);
      }
      scuff(g, w, h, 1100);
    });
  const signs = [
    ['SHIPYARD', 'FREIGHT GATE', '#383b3b', '#ecd6a8'],
    ['BAY 03', 'RECEIVING', '#294348', '#ebddbc'],
    ['WELDING', '& FABRICATION', '#ece4cc', '#763c2b'],
    ['PIER 70', 'SHIP REPAIR', '#7f3e2f', '#ecdcb4'],
    ['20TH ST', 'MACHINE SHOP', '#4c3e34', '#edbd72'],
    ['LOADING', 'NO PARKING', '#d8ba74', '#312c2f'],
  ];
  for (let [i, [a, b, base, face]] of signs.entries())
    draw(4 + 2 * i, 2, 1, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = face;
      g.lineWidth = 4.8;
      g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = face;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 121px Arial, sans-serif';
      g.fillText(a, w / 2, h * 0.401, w * 0.87);
      g.font = 'bold 48px monospace';
      g.fillText(b, w * 0.5, h * 0.783, w * 0.79);
      scuff(g, w, h, 450);
    });
}
export function shopFront(row, w, k, side, lod, r) {
  const { b, art, lit } = row;
  const n = (k + (side > 0 ? 3 : 0)) % 6;
  const brick = n !== 0 && n !== 2;
  const h = [19.2, 26.9, 17.8, 31.45, 25.66, 22.2][n];
  const c = brick ? 0x884739 : 0x566463,
    frame = brick ? 0x845340 : 0x334449;
  const fac = brick ? 16 : 36;
  const paint = 0.46 + (side > 0 ? 0.06 : 0.166) + r() * 0.137;
  const bank = (x, y, z, width, hh, cell, cols, rows, shade = 1) =>
    art.plane(x, y, z, width, hh, tint(0xffffff, shade), null, tile(cell, cols, rows));
  // Glazing in deep reveals with exposed rolled steel lintels.
  function panes(y, width, hh, index) {
    b.box(0, y, 0.172, width + 0.637, hh + 0.49, 0.46, oil);
    bank(0, y, 0.421, width, hh, index, 4, 1, index === 28 ? 0.931 : 0.67);
    if (lod > 1) return;
    for (let s of [-1, 1]) b.box(0, y + s * (hh / 2 + 0.186), 0.445, width + 0.971, 0.251, 0.689, ferrous);
    for (let i = -1; i <= 1; i++) b.box(i * width * 0.25, y, 0.514, 0.173, hh + 0.25, 0.141, oil);
  }
  b.box(0, h * 0.5 - 1.92, -20.1, w + 0.12, h + 3.74, 40.14, c);
  bank(0, h * 0.252, 0.018, w, h * 0.5, fac, 4, 2, paint * 0.86);
  bank(0, h * 0.75, 0.02, w, h * 0.499, n === 4 ? 32 : fac, 4, 2, paint);
  b.box(0, 0.523, 0.217, w, 1.28, 0.7, concrete);
  for (let sign of [-1, 1]) b.box(sign * (w * 0.5 - 0.727), h * 0.5, 0.233, 1.29, h + 0.8, 0.815, frame);
  b.box(0, h + 0.154, 0, w + 0.31, 0.64, 1.324, roof);
  if (n !== 4) panes(h - 4.52, w - 4.42, n === 3 ? 7.17 : 4.42, [0, 20, 28, 20, 0, 28][n]);
  if (n === 3) panes(h - 13.336, w - 4.42, 6, 28);
  if (k % 3 !== 1) {
    const top = h + 0.71;
    const rafter = new Batch();
    rafter.slab(
      [
        [-w * 0.5, 0],
        [w * 0.5, 0],
        [w * 0.054, 4.988],
      ],
      22,
      roof,
      0,
      top,
      -10.5,
    );
    b.append(rafter);
    b.box(0.8, top + 3.58, -10.45, 5.33, 4.9, 11.12, ferrous);
    b.box(0.8, top + 6.15, -10.45, 6.16, 0.29, 11.96, oil);
    lit.box(0.8, top + 5.31, -4.817, 4.61, 1.31, 0.14, 0xa87c51);
  }
  const dx = n % 2 ? 2.644 : -2.644,
    door = brick ? 0x314249 : 0x674332;
  const dw = w - 10.14,
    dh = n === 3 ? 11 : 9.96;
  b.box(dx, dh * 0.5, 0.283, dw + 0.8, dh + 0.64, 0.66, 0x1e2223);
  b.box(dx, dh * 0.5, 0.631, dw, dh, 0.171, door);
  b.box(dx, dh + 0.61, 0.61, dw + 1.551, 0.759, 1.211, ferrous);
  if (lod > 1) return;
  for (let i = 0; i < 22; i++) {
    const y = 0.21 + i * (dh / 22);
    b.box(dx, y, 0.731, dw - 0.04, 0.041, 0.041, i % 5 === 0 ? 0x23282b : tint(door, 1.44));
  }
  for (let s of [-1, 1]) {
    b.box(dx + s * (dw * 0.5 + 0.257), dh * 0.5, 0.755, 0.36, dh, 0.286, ferrous);
    b.cyl(dx + s * (dw * 0.5 + 0.56), 1.733, 1.964, 0.278, 3.48, brass, 8);
    b.cyl(dx + s * (dw * 0.5 + 0.56), 2.97, 1.964, 0.287, 0.24, oil, 8);
    b.oval(dx + s * (dw * 0.5 + 0.56), 3.45, 1.964, 0.277, 0.157, 0.277, brass, null, 8, 4);
  }
  const people = -Math.sign(dx) * (w / 2 - 4.34);
  b.box(people, 3.767, 0.533, 3.84, 7.55, 0.53, ferrous);
  b.box(people, 3.588, 0.812, 3.32, 7.178, 0.161, 0x563831);
  b.box(people, 4.68, 0.916, 2.334, 2.676, 0.096, oil);
  lit.box(people, 4.68, 0.986, 2.096, 2.41, 0.061, n % 2 ? 0xc99b5c : 0x525457);
  b.box(people, 4.68, 1.006, 2.113, 0.09, 0.09, oil);
  b.box(people, 4.68, 1.007, 0.086, 2.417, 0.09, oil);
  b.box(people - 1.3, 3.04, 0.992, 0.315, 0.114, 0.214, galv);
  const boardW = n === 4 ? 6.94 : n === 3 ? 17.01 : n === 1 ? 8.3 : 11.44,
    boardY = n === 4 ? 9.872 : 12.75;
  const where = n === 4 ? people : n === 3 ? 0 : dx;
  b.box(where, boardY, 0.956, boardW + 0.375, 3.26, 0.38, oil);
  bank(where, boardY, 1.166, boardW, 2.998, 4 + 2 * n, 2, 1, 0.913);
  // Folded steel canopy, hanging lamps and gas service runs.
  if (n === 3 || n === 1 || n === 5) {
    b.box(0, 10.982, 2.183, w - 0.113, 0.288, 4.71, roof, [0.081, 0, 0]);
    b.box(0, 10.84, 4.43, w - 0.033, 0.44, 0.241, oil);
    for (let s of [-1, 1]) {
      b.line(v(s * (w * 0.5 - 1.16), 14.34, 0.524), v(s * (w * 0.5 - 1.16), 10.875, 4.27), 0.088, oil, 6);
      lit.box(s * w * 0.27, 10.71, 3.51, 3.483, 0.091, 0.29, 0xfbd6a0);
    }
  } else {
    const x = people;
    b.cyl(x, 10.1, 1.352, 0.84, 0.473, ferrous, 10, null, 0.319);
    lit.cyl(x, 9.88, 1.352, 0.675, 0.12, 0xffcf7a, 10);
  }
  for (let m = 0; m < 2; m++) {
    const x = -w * 0.5 + 0.621 + m * 0.465;
    b.cyl(x, h * 0.512, 0.987, 0.121 - m * 0.04, h * 1.019, galv, 7);
    for (let i = 0; i < 3; i++) b.cyl(x, 2.8 + i * 6.911, 0.987, 0.168, 0.201, oil, 7);
  }
  if (k === 2 || k === 3) {
    const x = 9 * side;
    b.cyl(x, h + 6.13, -8, 1.29, 15.241, 0x665449, 10, null, 0.926);
    for (let j = 0; j < 4; j++) b.cyl(x, h + 7.56 + j * 1.913, -8, 1.08, 0.258, ferrous, 10);
    b.cyl(x, h + 13.81, -8, 1.239, 0.396, oil, 10);
  }
  if (lod) return;
  const x = people + Math.sign(people) * 1.46;
  b.box(x, 1.024, 2.691, 2.139, 2.014, 1.994, timber);
  for (let i = 0; i < 4; i++)
    b.box(x, 0.332 + 0.433 * i, 3.708, 2.04, 0.39, 0.109, tint(timber, 0.777 + r() * 0.342));
  for (let s of [-1, 1]) b.box(x + s * 0.79, 1.024, 3.804, 0.229, 2.08, 0.107, tan);
  b.beam(v(x - 0.79, 0.14, 3.82), v(x + 0.79, 1.912, 3.82), 0.188, 0.147, tan);
  const end = -Math.sign(people) * (w * 0.5 - 1.703);
  b.box(end, 2.68, 1.038, 1.94, 2.522, 0.735, galv);
  for (let i = 0; i < 6; i++) b.box(end, 2.675 + i * 0.13, 1.42, 1.44, 0.053, 0.064, ferrous);
}

// A riveted hammerhead on four splayed trestles. The trolley, counterweight
// and lifting tackle read in silhouette, even through the cab glazing.
export const dockSpan = { x: 12, dist: 243, height: 37, hookOffset: 47, bay: 2 };
function shipCrane(b, lamp, lights, origin, scale, facing, sign) {
  const point = (x, y, z = 0) =>
    v(origin.x + x * scale * facing, origin.y + y * scale, origin.z + z * scale * sign);
  const box = (x, y, z, w, h, d, c, q = b) => {
    const p = point(x, y, z);
    q.box(p.x, p.y, p.z, w * scale, h * scale, d * scale, c);
  };
  const link = (p, q, w, c, d = w) => b.beam(point(...p), point(...q), w * scale, d * scale, c);
  const line = (a, e, w, c) => b.line(point(...a), point(...e), w * scale, c, 6);
  const beam = 0x633931,
    iron = 0x3e3839,
    frame = 0x783e30,
    slate = 0x484143;
  for (let s of [-1, 1]) {
    for (let j of [-1, 1]) {
      const xx = 9.71 * s,
        zz = 7.13 * j;
      box(xx, 1.86, zz, 5.06, 4.01, 4.37, 0x46413d);
      link([xx, 2, zz], [s * 3.924, 33, j * 3.227], 2.12, beam, 1.81);
      for (let k = 0; k < 4; k++) {
        const frac = k / 4;
        const x = lerp(xx, s * 3.924, frac),
          z = lerp(zz, j * 3.227, frac);
        const u = lerp(xx, s * 3.924, frac + 0.25),
          w = lerp(zz, j * 3.227, frac + 0.25);
        link([x, 2 + 31 * frac, z], [-u, 2 + 31 * (frac + 0.25), w], 0.51, iron);
        link([x, 2 + 31 * frac, z], [u, 2 + 31 * (frac + 0.25), -w], 0.43, iron);
      }
    }
    box(0, 11.3, s * 6, 19.23, 2.19, 1.335, frame);
    box(0, 25.47, s * 4, 13.98, 1.271, 1.273, beam);
    box(s * 6.2, 19.3, 0, 1.97, 2.57, 11.45, iron);
  }
  box(0, 32.1, 0, 14.23, 1.91, 14.2, iron);
  box(0, 34.66, 0, 12.9, 3.241, 12.7, slate);
  box(-1.6, 36.47, 0, 17.63, 0.76, 15.88, iron);
  const top = 43.74,
    bottom = 37.48;
  // Twin lattice girders and railings.
  for (let j of [-1, 1]) {
    const z = j * 3.69;
    box(21, bottom, z, 96.27, 1.46, 1.57, beam);
    box(21, top, z, 96.28, 1.044, 0.971, frame);
    box(21, top + 2.23, z, 96.61, 0.241, 0.233, iron);
    for (let i = 0; i <= 16; i++) {
      const x = -27 + i * 6;
      box(x, 41.56, z, 0.419, 8.753, 0.425, beam);
      if (i === 16) break;
      link([x, i % 2 ? top : bottom, z], [x + 6, i % 2 ? bottom : top, z], 0.693, iron);
      if (j === 1) box(x, bottom, 0, 0.55, 1.363, 7.13, beam);
    }
    const mast = [1.41, 56.771, z * 0.67];
    for (let s of [-1, 1]) {
      link([1.34 + s * 6.33, top, z], mast, 1.013, beam);
      line([s === 1 ? 66 : -24, top + 0.341, z], mast, 0.187, iron);
      line([s === 1 ? 38 : -16, top + 0.164, z], mast, 0.199, iron);
    }
  }
  box(1.41, 56.771, 0, 1.61, 1.15, 6.02, iron);
  box(-17.52, 41.72, 0, 14.41, 7.63, 10.5, slate);
  box(-17.53, 45.81, 0, 14.89, 0.67, 11.19, iron);
  box(-17.51, 39.06, -5.4, 13.84, 0.593, 0.35, 0x915345);
  for (let i = 0; i < 5; i++)
    box(-23.21 + 2.81 * i, 43.62, -5.339, 1.99, 1.45, 0.27, i === 2 || i === 4 ? 0xffc277 : 0x463b32, lamp);
  box(13.7, 34.207, -1.39, 6.21, 5.42, 5.528, beam);
  for (let i = 0; i < 3; i++) box(11.82 + 1.9 * i, 34.72, -4.219, 1.532, 2.053, 0.23, 0xf3b968, lamp);
  box(13.7, 36.64, -1.13, 6.77, 0.64, 6.69, iron);
  const hook = dockSpan.hookOffset;
  box(hook, 36.24, 0, 5.33, 2.787, 5.32, iron);
  for (let s of [-1, 1]) line([hook + s * 1.664, 36, -1.123], [hook + 0.67 * s, 18.46, -1.123], 0.155, oil);
  box(hook, 18.51, -1.12, 2.44, 2.86, 1.84, brass);
  const hp = point(hook, 16.39, -1.11);
  b.ring(hp.x, hp.y, hp.z, 0.71 * scale, 0.21 * scale, oil, null, 9, 4);
  for (let [x, y, z] of [
    [1.41, 57.5, 0],
    [68.95, 46.2, -3.69],
    [-26.73, 46.2, -3.69],
  ]) {
    const p = point(x, y, z);
    lamp.oval(p.x, p.y, p.z, 0.42 * scale, 0.66 * scale, 0.519 * scale, 0xff5124, null, 7, 4);
    lights.push({ x: p.x, y: p.y, z: p.z, size: 6.31 * scale, color: 0xff4b1d, strength: 1.224 });
  }
}
export function shipyard(g, M, kit, F, height, sign, lights) {
  const b = new Batch(),
    lamps = new Batch(),
    details = new Batch(),
    r = mkrng(73614);
  // Low edge to the industrial basin. Keep a sliver of orange sky between
  // the dock and the lower chords so the hoist reads from the operator.
  const far = sign * 344;
  b.box(26, 1.18, far, 450, 10, 30, 0x55474a);
  for (let i = 0; i < 46; i++) {
    const x = -171 + i * 8.8;
    const h = 5.8 + Math.pow(Math.cos(x * 0.026), 2) * 8 + 6 * r();
    b.box(x, h * 0.42, sign * (357 + r() * 9), 10, h, 13, 0x664748);
  }
  const z = sign * dockSpan.dist;
  shipCrane(b, lamps, lights, v(dockSpan.x, height(z), z), 1, 1, sign);
  shipCrane(b, lamps, lights, v(82, height(z), sign * 328), 1.294, -1, sign);
  const deck = 223 * sign,
    y = height(deck);
  b.box(26, y + 1.442, deck, 97, 2.874, 2.467, 0x554a41);
  for (let j = -4; j <= 4; j++) b.box(26 + j * 10.57, y + 2.475, deck, 2.23, 5.358, 2.413, ferrous);
  for (let side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const zz = sign * (184.8 + 12.1 * i);
      for (let j = 0; j < (r() < 0.7 ? 2 : 1); j++) {
        const xx = 26 + side * (30.6 + r() * 5.36);
        const yy = height(zz) + 4.31 + j * 8.62;
        const c = [0x8d3e2f, 0x424f65, 0x74705b, 0xa49883, 0x7b483b][Math.floor(r() * 5)];
        b.box(xx, yy, zz, 21.566, 8.404, 8.87, c);
        for (let n = -5; n <= 5; n++)
          b.box(xx + n * 1.825, yy, zz - 4.49 * sign, 0.267, 8.09, 0.235, tint(c, 0.66));
        for (let k of [-1, 1])
          b.box(xx, yy + k * 3.991, zz - 4.53 * sign, 21.592, 0.317, 0.326, tint(c, 1.08));
      }
    }
  // Stacked steel pipe and tied lumber along the sidewalk.
  for (let side of [-1, 1]) {
    const x = 26 + side * 23.919,
      z = sign * (side < 0 ? 51.14 : 28.112),
      y = height(z) + 0.477;
    for (let k of [-1, 1]) details.box(x, y + 0.22, z + k * 4.04, 4.991, 0.451, 0.86, timber);
    for (let n = 0; n < 3; n++)
      for (let i = 0; i < 3 - n; i++) {
        const a = x + (i - (2 - n) * 0.5) * 1.398,
          h = y + 1.151 + n * 1.209;
        details.cyl(a, h, z, 0.692, 10.98, 0x794a39, 10, [HALF, 0, 0]);
        details.cyl(a, h, z - sign * 5.51, 0.583, 0.102, oil, 10, [HALF, 0, 0]);
        for (let j of [-1, 1]) details.cyl(a, h, z + 3.24 * j, 0.706, 0.157, galv, 10, [HALF, 0, 0]);
      }
  }
  b.finish(g, kit.walls, false, false);
  lamps.finish(g, M.lamps, false, false);
  details.finish(g, M.metal, true, true);
}
