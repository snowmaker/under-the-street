// Night windows in the commercial block. The 2D atlas covers the back
// of each interior. Mullions, displays, signs and lamps face the street.
import { Batch, v, tint, PI, HALF, TAU, sin, cos, clamp } from './geometry.js';
import { tile } from './streetsigns.js';
import { mkrng } from './simulation.js';

const iron = 0x222324,
  gold = 0xac854c;
const shutters = [0x3d4242, 0x4b3527, 0x3a413d, 0x49393a, 0x453a30];
const stucco = [0xa79681, 0x94806f, 0xb0a58d, 0x807870, 0xb69a7e, 0x978f86];
const awning = [0x1c3b38, 0x364049, 0x463830, 0x32262a];
const addresses = [
  'BRASS  &  OAK',
  'FERRY  BOOKS',
  'C O R N E R    C A F É',
  'LAMPLIGHT',
  'F L O W E R S',
  'OPEN  LATE',
  'E S P R E S S O',
  'CITY  DELI',
];

function nightWindow(g, w, h, store, r) {
  const glow = g.createLinearGradient(0, 0, 0, h);
  for (let [y, col] of [
    [0, '#432715'],
    [0.136, '#f3a946'],
    [0.22, '#ffce7d'],
    [0.42, '#94603b'],
    [0.699, '#5d3722'],
    [1, '#26190e'],
  ])
    glow.addColorStop(y, col);
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const x = (i * w) / 7;
    const lit = g.createRadialGradient(x, h * 0.183, 0, x, h * 0.27, h * 0.595);
    lit.addColorStop(0, '#fff9e7e8');
    lit.addColorStop(0.38, '#efa14475');
    lit.addColorStop(1, '#59200d00');
    g.fillStyle = lit;
    g.fillRect(x - 0.648 * h, 0, h * 1.3, h);
    g.fillStyle = '#573217';
    g.fillRect(x - 2, 0, 6, h * 0.229);
    g.fillStyle = '#fff9ca';
    g.fillRect(x - 14, h * 0.139, 28, 7);
    g.fillStyle = '#fff2ad68';
    g.fillRect(x - 10, h * 0.16, 20, 10);
  }
  // Shelves carry glass and cups in the bar, spines in the bookshop.
  const ink = store
    ? ['#784329', '#835337', '#8c7654', '#634435', '#2e2922', '#7b7056', '#6b3832']
    : ['#86532a', '#60472c', '#64462d', '#424339', '#77442b', '#47312a', '#7a5037'];
  for (let j = 0; j < 5; j++) {
    const y = h * (0.361 + j * 0.132);
    let x = 6 + r() * 11;
    while (x < w - 12) {
      const W = (store ? 6 : 9) + r() * (store ? 13 : 21);
      const H = h * (0.036 + 0.093 * r());
      if (r() > 0.136) {
        g.fillStyle = ink[Math.floor(r() * ink.length)];
        if (store) {
          g.fillRect(x, y - H, W, H);
          g.fillStyle = '#e7ba7276';
          g.fillRect(x + 1, y - H * 0.75, W - 3, 2);
          g.fillRect(x + 2, y - H * 0.26, W - 4, 1);
        } else {
          g.fillRect(x, y - H * 0.782, W, H * 0.782);
          g.fillRect(x + W * 0.213, y - H, W * 0.59, H * 0.372);
          g.fillStyle = '#d8af75';
          g.fillRect(x + 2, y - H * 0.531, W - 4, H * 0.323);
          g.fillStyle = '#fff6b879';
          g.fillRect(x + 2, y - H * 0.75, 2, H * 0.677);
        }
      }
      x += W + 2;
    }
    g.fillStyle = '#39190d';
    g.fillRect(0, y, w, 10);
    g.fillStyle = '#cd7d35';
    g.fillRect(0, y, w, 2);
    g.fillStyle = '#ffcc8c9f';
    g.fillRect(0, y + 10, w, 3);
  }
  for (let i = 0; i < 6; i++) {
    const x = (i * w) / 5;
    g.fillStyle = '#371c10';
    g.fillRect(x - 11, h * 0.215, 24, h);
    g.fillStyle = '#cf955b';
    g.fillRect(x + 7, h * 0.215, 3, h);
  }
  for (let i = 0; i < 18; i++) {
    const x = r() * w;
    g.fillStyle = '#fff4dd20';
    g.fillRect(x, 0, 4 + r() * 57, h);
  }
}
export function shopArt(draw) {
  const r = mkrng(2315);
  for (let i = 0; i < 2; i++) draw(16 + 4 * i, 4, 2, (g, w, h) => nightWindow(g, w, h, i, r));
  for (const [i, txt] of addresses.entries()) {
    draw(32 + 2 * i, 2, 1, (g, w, h) => {
      g.fillStyle = i % 2 ? '#211c18' : '#1e221d';
      g.fillRect(0, 0, w, h);
      g.font = 'bold 39px Georgia,serif';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillStyle = '#fad291';
      g.fillText(txt, w * 0.5, h * 0.5, w * 0.914);
      g.fillStyle = '#7c684d';
      g.fillRect(0, h * 0.123, w, 2);
      g.fillRect(0, h * 0.877, w, 2);
    });
  }
}
function shop(row, w, i, side, r) {
  const { b, art, lit } = row;
  const name = (2 * i + (side < 0 ? 1 : 0)) % 8;
  const brown = shutters[name % 5],
    tr = 0x4b392a;
  const color = awning[(name + i) % awning.length];
  const spot = side > 0 ? 0xffc579 : 0xffaf5f;
  const val = i === 2 ? 0.27 : i === 0 ? 0.83 : 0.69;
  art.plane(
    0,
    4.486,
    -1.821,
    w - 0.307,
    8.713,
    tint(0xffffff, val),
    null,
    tile(16 + 4 * ((i + (side > 0 ? 0 : 1)) % 2), 4, 2),
  );
  for (let s of [-1, 1]) {
    b.box(s * (w * 0.5 - 0.167), 5.74, -0.27, 0.374, 11.4, 4.42, tr);
    b.box(s * (w * 0.5 - 0.426), 5.227, 1.678, 0.547, 10.46, 0.77, brown);
    b.box(s * (w * 0.5 - 0.526), 0.828, 1.716, 0.915, 2.038, 0.924, 0x5b4939);
    art.plane(
      s * (w * 0.5 - 0.432),
      4.593,
      0.04,
      3.647,
      8.666,
      tint(0xffffff, 0.53 * val),
      [0, -s * HALF, 0],
      tile(16, 4, 2),
    );
  }
  b.box(0, 9.67, 0.151, w, 1.711, 4.26, tr);
  b.box(0, 0.61, 0.31, w, 1.353, 3.483, brown);
  b.box(0, 1.453, 2.046, w, 0.194, 0.254, tr);
  const ww = (w - 1.17) / 6;
  const door = name % 2 ? 1 : 4;
  for (let k = 0; k < 6; k++) {
    const u = (k - 2.5) * ww;
    b.box(u - ww * 0.5, 4.432, 1.971, 0.168, 8.881, 0.321, iron);
    b.box(u - ww * 0.5 - 0.038, 4.421, 2.147, 0.036, 8.881, 0.033, gold);
    b.box(u, 7.181, 1.959, ww, 0.181, 0.316, iron);
    b.box(u, 7.882, 1.971, 0.081, 1.339, 0.286, tr);
    if (k === door) {
      b.box(u, 1.079, 2.097, ww - 0.14, 2.14, 0.183, brown);
      b.box(u - ww * 0.32, 3.062, 2.19, 0.091, 1.734, 0.166, gold);
      b.box(u, 3.051, 2.12, ww - 0.14, 0.125, 0.186, tr);
      continue;
    }
    // Lit pendant, front counter and small objects on the sill.
    b.cyl(u, 7.367, 0.581, 0.024, 2.846, iron, 6);
    b.cyl(u, 6.123, 0.581, 0.478, 0.427, tr, 12, null, 0.091, true);
    lit.cyl(u, 5.903, 0.581, 0.482, 0.036, 0xfac371, 12);
    lit.oval(u, 5.812, 0.581, 0.164, 0.174, 0.162, 0xffebb1, null, 8, 5);
    b.box(u, 2.624, -0.112, ww, 1.923, 1.279, 0x533523);
    b.box(u, 3.592, -0.086, ww, 0.145, 1.557, gold);
    lit.box(u, 3.454, 0.661, ww * 0.966, 0.042, 0.06, tint(spot, 0.494));
    for (let j = 0; j < 6; j++) {
      const a = u + (j - 2.5) * 0.461,
        h = 0.243 + r() * 0.724;
      const c = r() < 0.5 ? 0x57301d : 0x574e39;
      if (side > 0) {
        b.cyl(a, 3.623 + h * 0.47, 0.213, 0.139, h, c, 7);
        b.cyl(a, 3.655 + h, 0.214, 0.068, 0.254, c, 6);
        lit.cyl(a, 3.633 + h * 0.38, 0.213, 0.141, 0.167, tint(0xfed795, 0.31 + r() * 0.384), 7);
      } else {
        b.box(a, 3.653 + h * 0.51, 0.171, 0.392, h, 0.321, c, [0, 0, 0.11 * (r() - 0.5)]);
        lit.box(a, 3.653 + h * 0.561, 0.339, 0.226, 0.173, 0.019, tint(0xdca460, 0.36 + r() * 0.53));
      }
    }
  }
  const depth = i === 1 ? 1.331 : 3.961,
    drop = i === 1 ? 0.071 : 0.877;
  const strips = i === 0 && side > 0 ? 18 : 1;
  for (let j = 0; j < strips; j++) {
    const xx = w * ((j + 0.5) / strips - 0.5),
      c = j % 2 ? 0x676051 : color;
    b.box(xx, 9.113, 2.204 + depth * 0.5, w / strips + 0.014, 0.125, Math.hypot(depth, drop), c, [
      Math.atan2(drop, depth),
      0,
      0,
    ]);
    b.box(xx, 8.817 - drop * 0.5, 2.204 + depth, w / strips + 0.014, 0.619, 0.131, c);
  }
  b.box(0, 10.159, 1.939, w, 1.488, 0.569, brown);
  b.box(0, 10.944, 2.312, w + 0.173, 0.117, 0.513, gold);
  art.plane(0, 10.141, 2.253, w * 0.813, 1.527, tint(0xffe4bd, 0.694), null, tile(32 + name * 2, 2));
  for (let k = 0; k < 6; k++) lit.box((k - 2.5) * ww, 8.559, 2.544, 0.829, 0.073, 0.27, tint(spot, 0.79));
}

export function downtownFront(row, width, i, side, lod, r) {
  const { b, pane } = row;
  const w = width - 0.097;
  if (i >= 5) {
    row.distant(w, i);
    return;
  }
  const levels = [3, 2, 2, 3, 2][(i + Number(side > 0)) % 5];
  const base = 11.273,
    story = 9.164,
    h = base + story * levels;
  const c = stucco[(i + (side > 0 ? 1 : 3)) % stucco.length],
    trim = tint(c, 1.157),
    dark = tint(c, 0.488);
  b.box(0, h * 0.5 - 0.41, -11.418, w, h + 0.812, 18.804, c);
  b.box(0, (h + base) * 0.5, -0.636, w, h - base, 3.681, c);
  b.box(0, h - 0.033, 1.61, w + 0.172, 0.514, 1.913, trim);
  b.box(0, h + 0.616, 1.38, w + 0.452, 0.911, 2.054, dark);
  b.box(0, h + 1.134, 0.189, w + 0.263, 0.392, 4.121, trim);
  const ledge = (y, z, d, c) => b.box(0, y, z, w + 0.051, 0.216, d, c);
  ledge(base - 0.142, 1.4, 2.598, trim);
  ledge(base + 0.178, 1.416, 2.007, dark);
  if (lod < 2) shop(row, w, i, side, r);
  else row.storefront(0, 0, 0.241, w, 10.361, [38, 40, 42][i % 3], 2);
  for (let k = 0; k < levels; k++) {
    const y = base + story * k;
    ledge(y + 0.871, 1.277, 0.57, trim);
    ledge(y + 1.176, 1.403, 0.578, dark);
    ledge(y + story - 0.231, 1.696, 1.474, dark);
    for (let q of [-1, 1]) {
      const x = q * w * 0.243;
      if (!lod || (i === 2 && side < 0)) {
        // Projecting bays turn the lit windows around each corner.
        const fw = 5.344,
          sw = 3.287,
          ext = 2.023;
        const yaw = 0.649;
        for (let [width, angle] of [
          [sw, -yaw],
          [fw, 0],
          [sw, yaw],
        ]) {
          const s = Math.sign(angle);
          const u = x + (fw * 0.5 + sw * 0.5 * cos(yaw)) * s,
            z = ext + (s ? sw * 0.5 : sw) * sin(yaw) - 0.752;
          const box = (offset, height, w0, h0, d, dep, c) =>
            b.box(
              u + offset * cos(angle) + dep * sin(angle),
              y + height,
              z - offset * sin(angle) + dep * cos(angle),
              w0,
              h0,
              d,
              c,
              [0, angle, 0],
            );
          box(0, story * 0.5, width + 0.076, story, 0.312, -0.156, c);
          box(0, 0.152, width + 0.331, 0.372, 0.667, 0.058, trim);
          box(0, 1.277, width + 0.149, 0.231, 0.613, 0.033, dark);
          box(0, 1.537, width + 0.112, 0.291, 0.799, 0.056, trim);
          box(0, 8.837, width + 0.112, 0.322, 0.414, 0.049, trim);
          const occupied = r() < 0.154;
          const style = occupied ? (r() > 0.5 ? 6 : 10) : [1, 3, 5, 9, 13][Math.floor(r() * 5)];
          pane(
            u + 0.038 * sin(angle),
            y + 5.168,
            z + 0.038 * cos(angle),
            width - 0.4,
            6.147,
            style,
            angle,
            occupied ? 0.861 : 0.467,
          );
          for (let a of [-1, 1]) box(a * (width * 0.5 - 0.149), 5.179, 0.244, 6.823, 0.418, 0.073, trim);
          box(0, 5.746, width - 0.375, 0.126, 0.172, 0.079, iron);
          if (!s) box(0, 5.012, 0.128, 6.28, 0.191, 0.109, iron);
          box(0, 1.943, width, 0.249, 0.218, 0.068, tint(c, 0.783));
          if (k === levels - 1) box(0, 8.927, width + 0.331, 0.637, 0.913, 0.092, trim);
        }
      } else {
        for (let j of [-1, 1]) row.glass(x + j * w * 0.11, y + 5.054, 1.314, w * 0.182, 6.17, dark, 1, trim);
      }
    }
    for (let s of [-1, 1]) b.box(s * (w * 0.5 - 0.291), y + story * 0.5, 1.242, 0.62, story, 1.011, trim);
  }
}
