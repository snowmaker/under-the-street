// The utility color stays yellow. An overlap in the weather jacket, dull
// stainless bands and a pale ring of insulation distinguish it from gas.
import { min, HALF, TAU, sin, cos, lerp, tint } from './geometry.js';
import { lateral } from './section-street.js';
const over = [HALF, 0, 0],
  along = [0, 0, -HALF];
export function steamJacket(b, light, p) {
  const {
      anchor: x,
      d,
      o: { r },
      collar,
    } = p,
    y = -d;
  const zinc = 0xb8b3a6,
    edge = 0x535758,
    brite = 0xffcc35;
  const duct = min(collar, r * 1.097),
    sleeve = min(collar, r * 1.075);
  const [lo, hi] = lateral(p);
  // Shallow folds on the sheets along the run in the undisturbed bank.
  for (const side of [-1, 1]) {
    const len = side < 0 ? x - lo : hi - x;
    if (len < 1.258) continue;
    const count = Math.max(1, Math.round((len - 0.83) / 1.81));
    const a = x + side * (r + 0.052),
      end = x + side * len;
    b.cyl(0.5 * (a + end), y + 0.161 * r, -1.18 - 0.982 * r, 0.027, len - r - 0.054, edge, 6, along);
    for (let i = 0; i < count; i++) {
      const xx = lerp(a, end, (i + 0.53) / count);
      b.cyl(xx, y, -1.18, r * 1.041, 0.263, edge, 26, along);
      b.cyl(xx, y, -1.18, r * 1.055, 0.142, zinc, 26, along);
      b.cyl(xx + side * 0.207, y, -1.18, r * 1.015, 0.036, edge, 24, along);
      b.box(xx, y + 0.161 * r, -1.18 - 1.037 * r, 0.238, 0.183, 0.077, 0x85847c);
      b.cyl(xx, y + 0.161 * r, -1.18 - 1.083 * r, 0.05, 0.04, 0x3d3a34, 6, over);
    }
    const wt = lerp(a, end, 0.165);
    if (len > 2.51) {
      b.cyl(wt, y, -1.18, r * 1.019, 0.534, brite, 26, along);
      b.cyl(wt, y, -1.18, r * 1.033, 0.098, 0x58534c, 26, along);
    }
  }
  // Thin rolled hoops secure the return through the actual trench. If
  // another line is close, fit them within the available fitting clearance.
  for (let i = 0; i < 4; i++) {
    const z = -0.679 + i * 1.731;
    b.cyl(x, y, z, min(collar, r * 1.013), 0.272, edge, 28, over);
    b.cyl(x, y, z, min(collar, r * 1.04), 0.117, zinc, 28, over);
  }
  // A cut through jacket, insulation, carrier and the central bore.
  b.cyl(x, y, -1.996, duct, 0.274, edge, 32, over);
  b.cyl(x, y, -2.147, sleeve, 0.036, 0xeee0bf, 32, over);
  b.ring(x, y, -2.167, sleeve * 0.938, sleeve * 0.058, 0xb8b6ac, null, 32, 6);
  b.cyl(x, y, -2.194, r * 0.572, 0.081, 0x646669, 28, over);
  b.cyl(x, y, -2.237, r * 0.459, 0.032, 0x211c18, 28, over);
  b.ring(x, y, -2.244, r * 0.509, r * 0.069, 0x8f7352, null, 28, 6);
  for (let j = 0; j < 26; j++) {
    const angle = (j * TAU) / 26,
      h = sleeve * (0.706 + 0.031 * sin(j * 2.09));
    const col = j % 3 === 0 ? 0x9e8864 : 0xd9c294;
    b.box(
      x + h * cos(angle),
      y + h * sin(angle),
      -2.168,
      sleeve * (0.19 + 0.057 * sin(4.113 * j)),
      0.026,
      0.014,
      col,
      [0, 0, angle + 0.242],
    );
  }
  light.ring(x, y, -2.161, duct * 0.971, duct * 0.024, tint(brite, 0.81), null, 28, 5);
}
