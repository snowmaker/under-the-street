// Chinatown night market. Sign tubing is hand drafted on a ten-unit grid.
// It works offline on machines with no installed Chinese fonts.
import { v, Batch, tint, rgb, PI, HALF, TAU, cos, sin, lerp } from './geometry.js';
import { mkrng } from './simulation.js';
import { tile } from './streetsigns.js';

const strokes = {
  香: 'M8 .6 5 1.2 2 1.5 M.7 2.7H9.3 M5 1.3V5 M4.4 2.8Q2.8 4.3.7 5 M5.7 2.8Q7 4.1 9.3 5 M2.4 5.6H7.6V9.4H2.4Z M2.4 7.4H7.6',
  茶: 'M.8 1.6H9.2 M3.3 .4V2.6 M6.7 .4V2.6 M.7 5.7Q3.2 4.7 5 2.8 Q7 4.8 9.3 5.5 M2.1 6H7.9 M5 4.6V9.7 M3.4 7.3 1.4 9 M6.6 7.3 8.8 9',
  水: 'M.8 3.4H3.6Q3 6.8.6 8.3 M5 .4V9.2H3.6 M5.1 2.1Q6.8 6.9 9.6 8 M9 2.1 6.5 4.5',
  果: 'M2 .7H8V4.5H2Z M2 2.5H8 M5 .7V9.6 M.7 6H9.3 M.8 9Q3.3 8 4.7 6.1 M5.3 6.1Q6.6 7.9 9.2 9',
  美: 'M2.7 .4 3.5 1.5 M7.2 .4 6.5 1.5 M1.3 1.8H8.7 M2 3.4H8 M.9 5H9.1 M5 1.8V5 M.9 6.8H9.1 M5.1 5.3Q4.5 8.9 1 9.5 M5.3 6.8Q6.4 8.9 9 9.5',
  食: 'M.5 3.7Q3 2.8 5 .4Q7.2 2.8 9.5 3.7 M4.6 2.1 5.3 3 M2.5 9.5V3.6H7.5V6.5H2.5 M2.6 5H7.3 M2.5 9.5 5.1 8.6 M4.6 6.5Q6 8.5 9.2 9.5 M8.5 6.9 7 8.1',
  大: 'M.7 3.8H9.3 M5 .4Q5.6 6.4 1 9.4 M5.1 3.8Q6.1 7.7 9.3 9.4',
  米: 'M1.5 1.3 3.1 3.2 M8.4 1.2 6.9 3.2 M.6 4.4H9.4 M5 .4V9.6 M4.6 4.7Q3.3 7.2.8 8.9 M5.4 4.7Q6.7 7.2 9.2 8.9',
  金: 'M.6 4Q3 2.6 5 .5Q7 2.6 9.4 4 M2.8 3.7H7.2 M1.3 5.5H8.7 M5 3.7V9 M2 6.8 3 8 M8 6.8 7 8 M.9 9.2H9.1',
  山: 'M1 3.8V8.7H9V3.8 M5 .6V8.6',
  玉: 'M1.2 1.1H8.8 M1.8 4.7H8.2 M5 1.2V9 M.7 9H9.3 M6.7 6.1 8.1 7.6',
  石: 'M.6 1.2H9.4 M4.3 1.2Q3.1 5.4.5 6.9 M3 4.6H8.5V9.3H3Z',
  海: 'M.5 .7 1.8 1.7 M.4 3.2 1.9 4.1 M.5 9.2 2 6.5 M4.4 .3Q4 2 2.8 3.2 M4 1.6H9.4 M4.1 3H8.6L8 9.5H6.9 M4 3.1 3.2 8.1H9.4 M2.5 5.6H9.6 M5.6 3.7 6.6 4.8 M5.5 6.3 6.5 7.4',
  鮮: 'M2 .2 .3 2.7 M1.5 1.2H3.7L3 2.8 M.9 2.9H4.5V6.6H.9Z M2.7 3V6.6 M1 4.8H4.5 M1 7.8 .6 9.3 M2 7.8 2.1 9 M3.3 7.8 3.5 9 M4.5 7.8 4.9 9 M5.7 .6 6.5 1.8 M9 .6 8.3 1.8 M5.4 2.3H9.5 M5.5 4.7H9.3 M5.1 7.1H9.8 M7.4 2.3V9.5',
  生: 'M2.6 .8Q2.2 2.9.7 4.5 M2.3 2.6H9 M5 .4V9 M1.9 5.7H8.3 M.7 9H9.4',
};
const signs = [
  ['香茶', 'TEA HOUSE', 'hand-rolled teas', '#501a19', '#ff522d', '#fff1c4'],
  ['水果', 'PRODUCE', 'fruit & flowers', '#133532', '#36d6ac', '#fff9d5'],
  ['美食', 'DUMPLINGS', 'kitchen open late', '#460b27', '#ff145a', '#ffe2de'],
  ['大米', 'RICE SHOP', 'noodles & rice', '#641e19', '#ff882e', '#fff3c7'],
  ['金山', 'GOLD MOUNTAIN', 'gifts & sundries', '#28192c', '#ed286b', '#ffe5d4'],
  ['玉石', 'JADE', 'workshop', '#0e282a', '#22dbb0', '#fff6c7'],
  ['海鮮', 'SEAFOOD', 'night market', '#201333', '#fa3286', '#ffdcc8'],
  ['生茶', 'TEA SHOP', 'leaves & spices', '#6b2317', '#ff6c18', '#ffe38e'],
];
export function marketArt(draw) {
  for (let i = 0; i < signs.length; i++) {
    const [name, title, tag, base, neon, tube] = signs[i];
    draw(16 + i, 1, 2, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.save();
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.shadowColor = neon;
      for (const [k, size] of [
        [30, 9],
        [12, 6],
        [3, 3],
      ]) {
        g.shadowBlur = k;
        g.strokeStyle = k === 3 ? tube : neon;
        g.lineWidth = size;
        g.strokeRect(14, 14, w - 28, h - 28);
      }
      for (let j = 0; j < 2; j++) {
        g.save();
        g.translate(32, 39 + 201 * j);
        g.scale(19.2, 19.2);
        const path = new Path2D(strokes[name[j]]);
        for (let [width, color, blur] of [
          [1.32, neon, 31],
          [0.82, neon, 19],
          [0.54, tube, 10],
          [0.24, '#fffade', 2],
        ]) {
          g.strokeStyle = color;
          g.lineWidth = width;
          g.shadowBlur = blur;
          g.stroke(path);
        }
        g.restore();
      }
      g.fillStyle = tube;
      g.shadowBlur = 13;
      g.textAlign = 'center';
      g.font = 'bold 32px Arial';
      g.fillText(title, w / 2, h - 36, w * 0.78);
      g.restore();
    });
    draw(32 + 2 * i, 2, 1, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = tube;
      g.lineWidth = 4;
      g.strokeRect(11, 13, w - 22, h - 26);
      g.textAlign = 'center';
      g.font = '900 83px Arial';
      g.fillStyle = tube;
      g.shadowColor = neon;
      g.shadowBlur = 21;
      g.fillText(title, w / 2, 122, w * 0.9);
      g.shadowBlur = 0;
      g.fillStyle = '#e8bf87';
      g.font = '600 39px serif';
      g.fillText(tag, w / 2, 191, w * 0.82);
    });
  }
}

const iron = 0x272a2d,
  ebony = 0x361f1c,
  red = 0x872919,
  gold = 0xe7a348;
const porcelain = 0xe3c79d,
  teal = 0x29544e;
const wallColors = [0x98503e, 0x926857, 0x696554, 0x9c6c53, 0x7a4f3f, 0x5e4842, 0x7f6b4f];
const canvasColors = [0x2b524b, 0x943327, 0x88382a, 0x264741, 0x842b21, 0x334936, 0x751e27, 0x336052];

function fruitStand(b, lit, x, z, color, random) {
  b.box(x, 1.03, z, 5.39, 2.51, 2.36, ebony);
  b.box(x, 0.103, z, 5.56, 0.233, 2.623, 0x181516);
  b.box(x, 2.3, z - 0.04, 5.59, 0.246, 2.562, 0x907244, [0.34, 0, 0]);
  for (let j = 0; j < 4; j++) b.box(x, 0.396 + j * 0.442, z + 1.19, 5.43, 0.302, 0.121, 0x896039);
  for (let s of [-1, 1]) b.box(x + 2.57 * s, 1.126, z + 1.27, 0.198, 2.048, 0.13, 0x5a3b23);
  for (let j = 0; j < 3; j++) {
    b.box(x, 2.03 + j * 0.299, z + 1.122 - j * 0.808, 5.63, 0.413, 0.134, 0xac7144);
    for (let i = 0; i < 9; i++) {
      const xx = x - 2.22 + i * 0.559 + random() * 0.12;
      const yy = 2.22 + j * 0.328 + random() * 0.092;
      const zz = z + 0.734 - 0.819 * j + random() * 0.13;
      const c = tint(color, 0.39 + random() * 0.38);
      lit.oval(xx, yy, zz, 0.273, 0.264, 0.269, c, null, 6, 4);
    }
  }
  for (let j = 0; j < 2; j++) {
    b.box(x - 1.8 + j * 2.18, 3.17, z + 0.58, 0.056, 1.013, 0.056, iron);
    lit.box(x - 1.8 + j * 2.18, 3.59, z + 0.58, 0.7, 0.438, 0.045, 0xe8c985);
  }
}

function balcony(b, x, y, z, width, level, detail) {
  const rail = level % 2 ? teal : red;
  b.box(x, y, z + 1.23, width, 0.28, 2.56, 0x534039);
  b.box(x, y - 0.27, z + 2.42, width + 0.32, 0.38, 0.401, rail);
  b.box(x, y + 2.74, z + 2.49, width + 0.27, 0.16, 0.152, rail);
  b.box(x, y + 2.59, z + 2.49, width + 0.19, 0.113, 0.172, gold);
  const units = detail ? 8 : 16;
  for (let i = 0; i <= units; i++) {
    const xx = x + width * (i / units - 0.5);
    b.box(xx, y + 1.44, z + 2.466, 0.12, 2.68, 0.137, rail);
    if (i % 4 === 0) {
      b.box(xx, y + 1.47, z + 2.461, 0.253, 2.98, 0.25, iron);
      b.box(xx, y + 2.965, z + 2.461, 0.37, 0.154, 0.362, gold);
      b.beam(v(xx, y - 1.73, z + 0.21), v(xx, y - 0.306, z + 2.24), 0.183, 0.17, rail);
    } else if (!detail && i % 2 === 1)
      b.box(xx, y + 1.529, z + 2.551, 0.61, 0.61, 0.103, red, [0, 0, PI * 0.25]);
  }
}

export function marketFront(row, width, i, side, lod, rand) {
  const { b, art, lit, pane, glass } = row;
  const id = (i * 3 + (side > 0 ? 0 : 3)) % 8;
  const wall = wallColors[(i * 5 + (side === 1 ? 2 : 0)) % wallColors.length];
  const aw = canvasColors[id],
    w = width - 0.094;
  const levels = 2 + ((i * 2 + (side > 0 ? 1 : 0)) % 3);
  const height = 11.04 + 10.123 * levels;
  b.box(0, height * 0.5 - 1.5, -12.36, w, height + 3.1, 24.7, wall);
  b.box(0, 5.13, 0.11, w + 0.065, 11.85, 0.273, ebony);
  b.box(0, 10.91, 0.441, w + 0.216, 0.66, 1.014, teal);
  b.box(0, 11.3, 0.47, w + 0.331, 0.136, 1.118, gold);
  b.box(0, height, 0.24, w + 0.52, 0.845, 1.321, red);
  b.box(0, height + 0.53, 0.39, w + 0.674, 0.32, 1.761, teal);
  for (let j = 0; j < levels; j++) {
    const y = 11.62 + j * 10.123;
    for (let k = 0; k < 4; k++) {
      const x = (k - 1.5) * w * 0.231;
      if (lod <= 1)
        glass(x, y + 4.706, 0.104, w * 0.147, 6.136, iron, lod === 0 && j === 0 ? 0 : 1, porcelain);
      else pane(x, y + 4.71, 0.172, w * 0.148, 5.945, Math.floor(rand() * 16));
    }
    if (lod < 2 && (i + j) % 3 !== 2) balcony(b, 0, y + 0.22, 0.313, w * 0.895, j, lod);
  }
  // The shop window and door stand behind the adjustable canvas awning.
  const shopTint = 0.42 + 0.61 * rand();
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * w * 0.18;
    pane(
      x,
      4.635,
      0.315,
      w * 0.176,
      6.81,
      [0, 4, 2, 6, 8, 11, 12, 3, 14, 7][(j + 3 * i + (side > 0 ? 0 : 4)) % 10],
      0,
      shopTint * (0.82 + rand() * 0.491),
    );
    b.box(x - w * 0.088, 4.057, 0.426, 0.204, 8.16, 0.237, iron);
    b.box(x, 6.389, 0.442, w * 0.177, 0.15, 0.265, ebony);
    b.box(x, 0.69, 0.499, w * 0.181, 1.28, 0.512, tint(aw, 0.77));
    if (lod <= 1) {
      lit.box(x, 6.77, 0.565, w * 0.12, 0.086, 0.118, 0xffde93);
      for (let k = 0; k < 3 && j !== 2; k++)
        b.box(x, 1.91 + k * 1.278, 0.604, w * 0.185, 0.115, 0.567, 0x825132);
    }
  }
  for (let s of [-1, 1]) {
    b.box(w * 0.465 * s, 5.394, 0.584, 0.806, 10.844, 1.32, red);
    b.box(w * 0.465 * s, 0.618, 0.592, 1.108, 1.633, 1.431, 0x54423b);
    b.box(w * 0.465 * s, 7.832, 0.608, 1.116, 0.161, 1.612, gold);
  }
  art.plane(0, 9.544, 0.601, w * 0.895, 2.473, 0xffffff, null, tile(32 + id * 2, 2, 1));
  const stripes = lod <= 1 ? 10 : 1;
  for (let k = 0; k < stripes; k++) {
    const ww = (w * 0.91) / stripes,
      x = (k + 0.5 - stripes * 0.5) * ww;
    b.box(x, 7.715, 2.529, ww + 0.014, 0.159, 4.613, k % 2 ? aw : tint(aw, 1.23), [0.31, 0, 0]);
    b.box(x, 6.78, 4.674, ww + 0.014, 0.584, 0.106, aw);
    if (lod < 2) b.box(x, 6.49, 4.711, ww, 0.097, 0.106, tint(gold, 0.65));
  }
  if (lod === 0) {
    fruitStand(b, lit, -5.774, 3.79, 0xe69427, rand);
    fruitStand(b, lit, 6.148, 4.131, i === 0 ? 0xb8bd3c : 0xef5820, rand);
  }
  if (i <= 9) {
    const x = w * 0.341 * (i % 2 ? 1 : -1);
    const y = 12.831 + ((i + side + 1) % 3) * 2.115;
    const sh = i % 2 ? 10.97 : 8.371,
      sw = 3.034;
    const z = 5.322;
    for (let yy of [y + sh * 0.343, y - sh * 0.343]) b.box(x, yy, 2.684, 0.179, 0.215, 5.328, iron);
    b.box(x, y, z, 0.566, sh + 0.32, sw + 0.312, 0x1b1c21);
    for (let s of [-1, 1]) {
      art.plane(x + s * 0.302, y, z, sw, sh, tint(0xffffff, 1.45), [0, s * HALF, 0], tile(16 + id, 1, 2));
      lit.box(x + s * 0.211, y, z + sw * 0.5 + 0.171, 0.079, sh, 0.039, tint(signs[id][4], 0.762));
      lit.box(x + s * 0.216, y + sh * 0.5, z, 0.067, 0.091, sw + 0.173, gold);
    }
  }
}

// Paper shells, brass caps, knotted cords and silk tassels. The lanterns
// pick up their own color from a hot core and fade toward the wire cage.
function lantern(unlit, lit, atmos, x, y, z, s, detail, idx) {
  const orange = idx % 6 === 3;
  const base = orange ? 0xfb772f : 0xe62f14;
  const h = s * 1.038;
  const shell = (r, g) => rgb(base).multiplyScalar(r).add(rgb(0xff9139).multiplyScalar(g));
  const levels = detail
    ? [
        [-0.92, 0.425],
        [-0.8, 0.73],
        [-0.43, 0.966],
        [0, 1],
        [0.43, 0.966],
        [0.8, 0.73],
        [0.92, 0.425],
      ]
    : [
        [-0.89, 0.471],
        [0, 1],
        [0.89, 0.471],
      ];
  const sides = detail ? 16 : 8;
  for (let a = 0; a < sides; a++) {
    const angle = (j) => (TAU * j) / sides;
    const point = (k, j) =>
      v(x + s * levels[k][1] * cos(angle(j)), y + h * levels[k][0], z + s * levels[k][1] * sin(angle(j)));
    for (let i = 0; i < levels.length - 1; i++) {
      const a0 = point(i, a),
        a1 = point(i, a + 1),
        b0 = point(i + 1, a),
        b1 = point(i + 1, a + 1);
      const tone = (k) => {
        const fac = 1 - Math.abs(levels[k][0]) ** 1.91;
        return shell(0.38 + fac * (a % 2 ? 0.982 : 0.861), fac * (orange ? 0.65 : 0.33));
      };
      const A = tone(i),
        B = tone(i + 1);
      lit.face(a1, a0, b0, b1, base, [0, 0, 1, 1], [A, A, B, B]);
      if (detail && a % 2 === 0) {
        unlit.line(a0, b0, 0.014 * s, 0x893b1f, 3);
        if (i === 1 || i === 4) {
          unlit.line(a0, a1, 0.013 * s, 0x622413, 4);
          unlit.line(point(i, (a + 2) % sides), a1, 0.013 * s, 0x622413, 4);
        }
      }
    }
  }
  for (let sign of [-1, 1]) {
    unlit.cyl(x, y + sign * h * 0.946, z, 0.453 * s, 0.191 * s, 0x8b3c21, 8);
    lit.cyl(x, y + sign * h * 0.871, z, 0.561 * s, 0.076 * s, 0xf5ac56, 10);
  }
  lit.cyl(x, y - 1.537 * h, z, 0.102 * s, 1.087 * s, 0xd96726, 6, null, 0.059 * s);
  if (detail) lit.cyl(x, y - 1.24 * h, z, 0.132 * s, 0.082 * s, 0xeebd69, 8);
  atmos.push({ x, y, z, color: orange ? 0xffac4a : 0xfc4522, size: s * 5.87, strength: 0.69 });
}
export function lanterns(g, M, F, height, sign, halo) {
  const lit = new Batch(),
    detail = new Batch(),
    r = mkrng(65422 + sign);
  let idx = 0;
  for (const [row, distance] of [37.5, 66, 90, 114, 167, 204, 249, 281].entries()) {
    const z = sign * distance;
    const count = [9, 7, 10, 7, 6, 8, 6, 7][row];
    const low = height(z) + [18.283, 16.044, 17.331, 15.992, 15.68, 17.01, 16.164, 16.923][row];
    const bend = (t) => low + 4.19 * (2 * t - 1) ** 2;
    const at = (t) => v(lerp(-3.81, 55.81, t), bend(t), z + (0.5 - t) * 2.695 * (row % 2 ? -1 : 1));
    detail.cable([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 0.041, iron, 22, 5);
    for (let i = 0; i < count; i++) {
      const p = at((i + 1) / (count + 1));
      const w = (1.016 + r() * 0.16) * (row === 0 ? 1 : row % 2 ? 0.894 : 0.847);
      const drop = 0.428 + r() * 0.312;
      detail.cyl(p.x, p.y - drop * 0.5, p.z, 0.047, drop + 0.09, iron, 5);
      lantern(detail, lit, halo, p.x, p.y - drop - w, p.z, w, row <= 2, idx++);
    }
  }
  // Low fixtures along each awning.
  for (let side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = sign * (22.141 + i * 11.823),
        x = 26 + side * 25.03,
        y = height(z) + 6.29;
      lantern(detail, lit, halo, x, y, z, 0.749, i < 4, idx++);
      detail.cyl(x, y + 1.371, z, 0.061, 1.851, iron, 6);
    }
  }
  detail.finish(g, M.site, false, true);
  lit.finish(g, M.lamps, false, false);
}
