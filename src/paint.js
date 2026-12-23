import { canvas, texture, clamp, PI, TAU, sin, cos } from './geometry.js';
import { mkrng } from './simulation.js';

// Tiled aggregate, tar and packed earth. Each height field feeds both color and normals.
export function aggregate(seed, soil = false, size = 512) {
  const c = canvas(size, size),
    g = c.getContext('2d'),
    p = g.createImageData(size, size);
  const r = mkrng(seed);
  const H = new Float32Array(size * size);
  // Periodic value noise at different grain sizes.
  for (let f = 4, weight = 1; f <= size; f *= 2, weight *= 0.91) {
    const data = Float32Array.from({ length: f * f }, () => r() - 0.5);
    const ix = (a, b) => data[(a & (f - 1)) + f * (b & (f - 1))];
    for (let y = 0; y < size; y++) {
      const v = (y * f) / size,
        j = v | 0,
        dy = v - j;
      for (let x = 0; x < size; x++) {
        const u = (x * f) / size,
          i = u | 0,
          dx = u - i;
        H[x + y * size] +=
          weight *
          ((ix(i, j) * (1 - dx) + ix(i + 1, j) * dx) * (1 - dy) +
            (ix(i, j + 1) * (1 - dx) + ix(i + 1, j + 1) * dx) * dy);
      }
    }
  }
  const n = canvas(size, size),
    ng = n.getContext('2d'),
    np = ng.createImageData(size, size);
  const height = (x, y) => H[(x & (size - 1)) + (y & (size - 1)) * size];
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i++) {
      const amt = soil ? 57 : 29,
        base = soil ? 170 : 78;
      const lum = clamp(
        base + H[i] * amt + (r() - 0.53) * (soil ? 83 : 54) + (r() < 0.032 ? 37 : 0),
        25,
        253,
      );
      const o = i * 4;
      p.data[o] = lum * (soil ? 1.05 : 0.98);
      p.data[o + 1] = lum;
      p.data[o + 2] = lum * (soil ? 0.95 : 1.014);
      p.data[o + 3] = 255;
      const dx = height(x + 1, y) - height(x - 1, y),
        dy = height(x, y + 1) - height(x, y - 1),
        inv = 126 / Math.sqrt(1 + dx * dx + dy * dy);
      np.data[o] = 128 - dx * inv;
      np.data[o + 1] = 128 + dy * inv;
      np.data[o + 2] = 128 + inv;
      np.data[o + 3] = 255;
    }
  g.putImageData(p, 0, 0);
  ng.putImageData(np, 0, 0);
  return { map: texture(c, { repeat: true }), normalMap: texture(n, { repeat: true, data: true }) };
}
export function radial() {
  return texture(
    canvas(96, 96, (g) => {
      const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      for (const [x, a] of [
        [0, 1],
        [0.19, 0.8],
        [0.53, 0.33],
        [0.88, 0.025],
        [1, 0],
      ])
        grad.addColorStop(x, 'rgba(255,255,255,' + a + ')');
      g.fillStyle = grad;
      g.fillRect(0, 0, 96, 96);
    }),
  );
}
