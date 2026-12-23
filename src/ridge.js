// The street crests at the second crossing. Rooftops on the far hill
// compress into a narrow band seen between the signals from the cab.
import { v, PI, tint, sin, cos } from './geometry.js';
import { mkrng } from './simulation.js';

export function ridge(b, F, height, sign) {
  const r = mkrng((F.sunset ? 22105 : 17041) + sign);
  const line = height(372);
  const paint = [0xc8b589, 0xb98864, 0xbfbfb2, 0x8fada4, 0xd6b47e, 0xbf8d71, 0x78675b];
  const fir = 0x39482d;
  function crown(x, y, z, rr, h, col = fir) {
    b.rock(x, y, z, rr, h, rr, tint(col, 0.71 + r() * 0.56), [0, r() * 3, 0.21 * r() - 0.11]);
    b.rock(x + 0.77 * rr, y + 0.12 * h, z, rr * 0.7, h * 0.76, rr * 0.86, tint(col, 1.09), [0.1, 0.55, 0.18]);
  }
  // Long, wind-pruned cypress silhouettes nearest the ridge.
  function cypress(x, y, z, scale) {
    b.line(
      v(x, y - 2, z),
      v(x + 0.7, y + scale * 10, z + 0.3),
      0.51 * scale,
      0x423626,
      5,
      0.297 * scale,
      true,
    );
    for (let s of [-1, 1]) {
      const xx = x + s * (1.86 + r() * 2.22) * scale;
      const yy = y + scale * (8.2 + r() * 5.2);
      b.line(v(x + 0.3, y + 4 * scale, z), v(xx, yy, z), 0.347 * scale, 0x3e3424, 4, 0.167 * scale, true);
      crown(xx, yy, z, scale * (2 + r() * 2.54), scale * (2.26 + r() * 2.89), s === 1 ? 0x4e592c : 0x33462c);
    }
  }
  function peak(x) {
    const a = x - 26;
    return (
      line +
      17 +
      Math.cos(a * 0.027 + 0.34) * 9 +
      Math.cos(a * 0.081 - 0.67) * 3 +
      8 * Math.exp(-((0.02 * a) ** 2))
    );
  }
  for (let i = -27; i <= 27; i++) {
    const x = 26 + 7.7 * i,
      y = peak(x) + r() * 1.1,
      z = sign * 509;
    b.box(x, y - 48, z, 9, 96, 14, 0x494c39);
    crown(x, y, z, 5 + r() * 5, 2 + r() * 6);
    if (r() > 0.44) crown(x + 3, y + 2, z - 2 * sign, 3.42, 4 + r() * 7, 0x526034);
  }
  // Shortening the structure for its very distant scale keeps all three
  // antennae in the view through the rollover frame.
  if (F.sunset) {
    const x = sign < 0 ? 36 : 13,
      y = peak(x),
      z = sign * 482,
      red = 0x803d34,
      cream = 0xfff2ce;
    for (let dx of [-3.74, 0, 3.74]) {
      const a = v(x + dx, y, z),
        mid = v(x + dx * 0.56, y + 14, z),
        c = v(x + dx, y + 24, z);
      b.line(a, mid, 0.56, red, 6, 0.44, true);
      b.line(mid, c, 0.44, cream, 6, 0.42, true);
      for (let k = 0; k < 3; k++)
        b.line(
          v(x + dx, y + 24 + k * 2, z),
          v(x + dx, y + 26 + k * 2, z),
          0.34 - k * 0.056,
          k === 1 ? cream : red,
          5,
          0.31 - k * 0.059,
          true,
        );
    }
    for (let h of [9, 14, 19.8, 23]) b.box(x, y + h, z, 6.84, 0.722, 1, h === 19.8 ? cream : red);
  }
  for (let row = 0; row < 3; row++) {
    const z = sign * (395 + row * 30);
    for (let i = -12; i <= 12; i++) {
      const x = 25 + (i + 0.4 * (row % 2)) * 8.831;
      const y =
        line -
        2.7 +
        row * 8.41 +
        Math.cos(x * 0.042 + row * 0.58) * 3.27 +
        3.5 * sin(x * 0.083 - row * 0.76) +
        r() * 3.9;
      const col = paint[Math.floor(r() * paint.length)];
      b.box(x, y - 24, z, 9, 48, 11.54, col);
      if (y < line - 1) continue;
      b.box(x, y + 0.1, z, 9.32, 0.614, 12.18, tint(col, 1.52));
      const count = r() > 0.48 ? 2 : 3;
      for (let j = 0; j < count; j++)
        b.plane(x + (j - (count - 1) * 0.5) * 2.58, y - 2.43, z - 5.874 * sign, 1.47, 1.92, 0x333437, [
          0,
          sign < 0 ? 0 : PI,
          0,
        ]);
      if (r() < 0.54) b.box(x + 2.63, y + 0.95, z, 1.12, 2.3, 1.52, 0x713d30);
      if (r() < 0.52) crown(x - 2.6, y + 0.49, z - 7.8 * sign, 3.72, 2 + r() * 6.9, 0x42502c);
    }
  }
  // A quieter cross street and its screen of trees in the dip.
  b.box(26, line - 1.47, 380 * sign, 154, 2.13, 28, 0x56514c);
  for (let i = 0; i < 17; i++) {
    const x = -21 + i * 5.87;
    crown(x, line - 1.54, 384 * sign, 5, 3.6, 0x47502e);
    if (Math.abs(x - 26) > 6 && r() < 0.74) cypress(x, line - 1, (381 + 4 * r()) * sign, 0.47 + 0.68 * r());
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const z = sign * (267 + 22 * k),
        y = height(z);
      cypress(26 + side * 23.5, y, z, 0.73 + r() * 0.59);
      if (k !== 2) {
        const x = 26 + side * 17.34,
          col = paint[Math.floor(r() * paint.length)];
        b.box(x, y + 1.31, z, 5.83, 2.47, 13.91, col);
        b.box(x, y + 3.13, z, 5.5, 1.65, 7.44, 0x2c3741);
        b.box(x, y + 4, z, 5.5, 0.22, 7.23, col);
        b.box(x, y + 0.671, z - 7.04 * sign, 5.91, 0.536, 0.31, 0x242323);
      }
    }
    const x = 26 + side * 19.38;
    b.cyl(x, line + 6.4, 359 * sign, 0.23, 16, 0x504643, 5);
    b.box(x, line + 12.6, 359 * sign, 2.52, 3, 0.74, 0x793930);
  }
}
