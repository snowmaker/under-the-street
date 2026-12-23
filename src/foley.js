// Small, deterministic mono sources. Stereo placement, movement and mix are
// handled by Web Audio. This generator also runs unchanged in the audio tests.
import { mkrng } from './simulation.js';
const { sin, cos, exp, min, max, round, abs, PI, sqrt, tanh } = Math,
  TAU = PI * 2;
export const sampleRate = 32000;
export const loopLengths = {
  diesel: 3.2,
  hydraulic: 2.24,
  gravel: 2.06,
  intake: 3.06,
  water: 2.6,
  rain: 5.8,
  road: 6.12,
  market: 5.74,
  wash: 4.3,
};
const lengths = {
  ...loopLengths,
  touch: 0.49,
  scrape: 0.72,
  crack: 2.18,
  burst: 1.87,
  drop: 1.2,
  plate: 0.48,
  slump: 1.28,
  full: 0.56,
  scan: 0.68,
  release: 1.32,
  selector: 0.25,
  bell: 3.12,
  horn: 4.33,
  gull: 2.26,
  birds: 2.17,
  pass: 4.22,
  find: 0.85,
  clear: 1.6,
  section: 1.83,
  pour: 0.598,
  plunge: 0.684,
  runoff: 0.739,
  limit: 0.361,
  bounce: 0.482,
  rim: 0.785,
  net: 0.474,
  rubber: 0.557,
  hook: 0.493,
  pin: 0.763,
};
export const soundNames = Object.keys(lengths);
const cache = new Map();
// Use a short overlap past the end of a loop. Blend back to its own offset
// so there are no periodic clicks or dips to silence on long jobs.
export function sample(name) {
  if (cache.has(name)) return cache.get(name);
  if (!Object.hasOwn(lengths, name)) throw Error('Unknown sound ' + name);
  const r = mkrng(2209610 + 131 * soundNames.indexOf(name)),
    noise = () => r() * 2 - 1;
  const duration = lengths[name],
    loop = !!loopLengths[name];
  const count = round(duration * sampleRate),
    cross = loop ? round(0.12 * sampleRate) : 0;
  const data = new Float32Array(count + cross),
    L = data.length,
    dt = 1 / sampleRate;
  // A bank of stable, decaying modes. The phase recursion keeps tiny clinks
  // cheap enough to construct on the first pointer gesture on a phone.
  function ring(at, f, amp, tau, sweep = 0, attack = 0.0006) {
    const start = round(at * sampleRate),
      steps = min(L - start, round(tau * sampleRate * 7));
    const decay = exp(-dt / tau),
      up = 1 / max(0.0002, attack),
      bend = sweep * dt;
    let ph = 0,
      rate = f * dt * TAU;
    for (let i = 0; i < steps; i++) {
      data[i + start] += amp * sin(ph) * min(1, i * dt * up);
      amp *= decay;
      ph += rate;
      rate += bend * dt * TAU;
    }
  }
  function fizz(at, level, life, hi = 4100, lo = 100, attack = 0.001) {
    // A pair of low pass filters creates a band. Normalize bandwidth
    // before mixing so the small low hits stay audible below the hiss.
    const start = round(at * sampleRate),
      steps = min(L - start, round(life * sampleRate * 7));
    const a = 1 - exp(-TAU * hi * dt),
      b = 1 - exp(-TAU * lo * dt),
      decay = exp(-dt / life),
      up = dt / attack;
    let u = 0,
      v = 0,
      amp = level / sqrt(a - b);
    for (let i = 0; i < steps; i++) {
      const white = noise();
      u += a * (white - u);
      v += b * (white - v);
      data[i + start] += amp * min(1, i * up) * (u - v);
      amp *= decay;
    }
  }
  function modes(t, f, a, tau, partials) {
    for (const [ratio, v, d, drift = 0] of partials) ring(t, ratio * f, a * v, tau * d, drift);
  }
  function bell(t, a, pitch = 1) {
    fizz(t, 0.49 * a, 0.006, 6400, 250);
    modes(t, 566 * pitch, a, 0.48, [
      [0.494, 0.27, 0.9],
      [1, 0.63, 1.05],
      [1.008, 0.35, 0.93],
      [1.499, 0.19, 0.86],
      [1.978, 0.2, 0.91],
      [2.711, 0.52, 0.62],
      [2.72, 0.19, 0.7],
      [3.95, 0.24, 0.39],
      [4.88, 0.09, 0.23],
      [6.16, 0.033, 0.25],
    ]);
  }
  function grit(t, amp, pitch = 1) {
    const f = (120 + 1250 * r() ** 2) * pitch;
    ring(t, f, 0.72 * amp, 0.006 + r() * 0.012, -f * 0.35);
    ring(t, f * 1.76, 0.41 * amp, 0.016);
    fizz(t, amp, 0.006, 3600, 180);
  }
  function road(wet) {
    const a = wet ? 0.489 : 0.073,
      b = wet ? 0.048 : 0.014;
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 0; i < L; i++) {
      const t = i * dt,
        n = noise();
      x += a * (n - x);
      y += b * (n - y);
      z += 0.006 * (y - z);
      const swell = 0.815 + 0.104 * sin(t * 3.27) + 0.062 * sin(t * 5.92);
      data[i] = swell * (x - y + (y - z) * (wet ? 1.93 : 2.91));
    }
  }
  switch (name) {
    case 'diesel': {
      // A four-stroke motor with cylinders that fire with slightly uneven
      // force. Slow drift in the crank and two block resonances leave room
      // for a separate, much higher hydraulic note.
      let phase = 0,
        last = -1,
        rumble = 0,
        air = 0;
      for (let i = 0; i < L; i++) {
        const t = i * dt;
        const n = noise();
        phase += (30 + 0.23 * sin(5.89 * t) + 0.064 * sin(25 * t) + 0.106 * n) * dt;
        const cycle = phase | 0,
          u = phase - cycle;
        if (cycle !== last) {
          last = cycle;
          const amp = [1, 0.81, 0.94, 0.76][cycle % 4] * (0.87 + r() * 0.26);
          ring(t, 104 + 6 * r(), 0.42 * amp, 0.011, -160, 0.002);
          ring(t, 279 + r() * 4, 0.196 * amp, 0.014, -483, 0.001);
          fizz(t, 0.52 * amp, 0.004, 1389, 145);
          fizz(t + 0.009, 0.12 * amp, 0.003, 1855, 452);
        }
        rumble += 0.031 * (n - rumble);
        air += 0.22 * (n - air);
        const ph = TAU * phase,
          wave = sin(2 * ph) + 0.47 * sin(3 * ph + 0.58) + 0.25 * sin(5 * ph + 1.13) + 0.17 * sin(6 * ph);
        data[i] +=
          0.358 * wave + 0.149 * sin(ph) + 0.078 * sin(ph * 3.5) + rumble * 0.63 + air * 0.11 * (1 - u);
      }
      break;
    }
    case 'hydraulic': {
      let a = 0,
        b = 0,
        c = 0;
      for (let i = 0; i < L; i++) {
        const t = i * dt,
          n = noise();
        b += 0.3 * (n - b);
        c += 0.054 * (n - c);
        a += TAU * dt * (224 + 1.14 * sin(t * 15.2) + 0.52 * sin(t * 81.5) + 2.9 * n);
        data[i] =
          0.86 * (b - c) +
          0.31 * sin(a) +
          0.19 * sin(2.009 * a + 0.44) +
          0.43 * sin(3 * a + 0.11 * sin(32 * t)) +
          0.13 * sin(6 * a) +
          0.056 * sin(8.14 * a);
      }
      break;
    }
    case 'gravel': {
      road(false);
      for (let i = 0; i < 420; i++) grit(r() * duration, 0.12 + 0.51 * r() ** 4, 0.58);
      for (let i = 0; i < 29; i++) fizz(r() * duration, 0.64, 0.072, 1120, 44);
      break;
    }
    case 'intake': {
      let l = 0,
        h = 0,
        p = 0;
      for (let i = 0; i < L; i++) {
        const t = i * dt,
          n = noise();
        l += 0.052 * (n - l);
        h += 0.431 * (n - h);
        p += TAU * dt * (170 + 1.54 * sin(27 * t) + 0.88 * sin(t * 14.2));
        const air = 0.93 + 0.07 * sin(t * 81) + 0.141 * sin(t * 14.38);
        data[i] =
          (l * 2.81 + (h - l) * 1.37 + 0.21 * sin(p) + 0.124 * sin(4.035 * p) + 0.075 * sin(7 * p)) * air;
      }
      break;
    }
    case 'water': {
      road(true);
      for (let i = 0; i < 120; i++) {
        const t = r() * duration,
          p = 110 + 740 * r() ** 2;
        ring(t, p, 0.37 + r() * 0.45, 0.013 + r() * 0.02, p * (3 + r() * 16));
        fizz(t, 0.43, 0.032, 1392, 96);
      }
      break;
    }
    case 'rain': {
      road(true);
      for (let i = 0; i < 310; i++) {
        const t = r() * duration,
          p = 531 + 2855 * r(),
          a = 0.17 + 0.63 * r() ** 4;
        fizz(t, a, 0.013, 8000, 1251);
        ring(t, p, 0.42 * a, 0.006, 1934);
        if (r() < 0.14) ring(t, p * 0.37, 0.284 * a, 0.018);
      }
      break;
    }
    case 'road': {
      road(false);
      for (let i = 0; i < 4; i++) {
        const t = r() * duration;
        ring(t, 82 + r() * 22, 0.09, 0.6, -9, 0.32);
        fizz(t, 0.32, 0.63, 520, 50, 0.32);
      }
      break;
    }
    case 'wash': {
      road(false);
      for (let i = 0; i < 67; i++) {
        const t = r() * duration;
        ring(t, 92 + 248 * r(), 0.23, 0.064, 762);
        fizz(t, 0.47, 0.07, 2100, 160);
      }
      break;
    }
    case 'market': {
      // Nonverbal crowd bed. Small changing harmonic groups suggest
      // overlapping conversations; crockery and awnings sit above them.
      road(false);
      const vowels = [
        [653, 1272, 2410],
        [381, 1907, 2431],
        [506, 833, 2243],
        [317, 2217, 2965],
        [789, 1402, 2499],
      ];
      for (let voice = 0; voice < 10; voice++) {
        const base = 92 + r() * 160;
        let t = 0.44 * r();
        while (t < duration + 0.12) {
          const f = base * (0.88 + r() * 0.22),
            v = vowels[Math.floor(5 * r())],
            rise = (r() - 0.56) * 148;
          const a = (0.061 + 0.15 * r()) * (voice === 0 ? 1.36 : 1);
          for (let h = 1; h <= min(23, 3200 / f); h++) {
            const w = h * f;
            const weight =
              0.6 / h +
              0.84 * exp(-(((w - v[0]) / 140) ** 2)) +
              0.46 * exp(-(((w - v[1]) / 181) ** 2)) +
              0.32 * exp(-(((w - v[2]) / 174) ** 2));
            if (weight > 0.07) ring(t, w, a * weight, 0.076, rise * h, 0.036);
          }
          t += 0.123 + r() * 0.172 + (r() < 0.35 ? 0.6 : 0);
        }
      }
      for (let t of [0.24, 0.36, 2.54, 4.94, 5.23]) {
        const f = 1505 + 620 * r();
        modes(t, f, 0.23, 0.086, [
          [1, 0.6, 1],
          [2.35, 0.53, 0.4],
          [3.1, 0.21, 0.2],
        ]);
        fizz(t, 0.32, 0.021, 7800, 746);
      }
      break;
    }
    case 'touch':
      fizz(0, 0.89, 0.009, 2041, 126);
      modes(0.004, 179, 1, 0.08, [
        [0.614, 0.88, 0.79, -58],
        [1, 0.71, 0.65, -45],
        [2.83, 0.72, 0.61],
        [4.27, 0.3, 0.51],
        [6.14, 0.21, 0.41],
        [9.3, 0.12, 0.44],
      ]);
      ring(0.018, 241, 0.51, 0.041, -73);
      break;
    case 'scrape': {
      fizz(0.003, 0.65, 0.3, 5223, 224);
      fizz(0, 0.34, 0.26, 1056, 90);
      let phase = 0,
        friction = 0;
      for (let i = 0; i < L; i++) {
        const t = dt * i;
        const f = 1194 - 529 * t + 115 * sin(11.8 * t) + 53 * sin(32 * t) + 2.4 * sin(231 * t);
        phase += f * dt * TAU;
        friction += 0.022 * (noise() - friction);
        const amp =
          min(1, t * 25) * exp(-t * 4.23) * (0.58 + abs(3 * friction)) * (0.789 + 0.23 * sin(80 * t));
        data[i] +=
          amp * (sin(phase) + 0.44 * sin(phase * 1.055) + 0.46 * sin(2 * phase) + 0.119 * sin(phase * 3.61));
      }
      for (let i = 0; i < 13; i++) grit(0.01 + i * 0.019, r() * 0.49);
      break;
    }
    case 'crack':
    case 'burst': {
      const water = name === 'burst';
      for (let t of [0, 0.027, 0.102, 0.134, 0.205]) {
        const a = t === 0 ? 1 : t < 0.112 ? 0.55 : 0.26;
        fizz(t, 1.55 * a, 0.035, 7914, 123);
        ring(t, 86, 0.84 * a, 0.115, -76);
        ring(t, 193, 0.93 * a, 0.074, -68);
        ring(t + 0.016, 420, 0.62 * a, 0.065, -107);
        ring(t, 1240, 0.31 * a, 0.032);
      }
      for (let i = 0; i < 62; i++) grit(0.025 + 0.39 * r() ** 2, 0.23 + 0.64 * r(), 0.75);
      fizz(0.079, 0.912, 0.64, water ? 3291 : 8621, water ? 79 : 923, 0.081);
      fizz(0.043, 1.08, 0.48, 731, 76, 0.045);
      if (water) {
        for (let i = 0; i < 96; i++) {
          const t = 0.11 + r() * 1.34;
          ring(t, 148 + 441 * r(), 0.55 - 0.29 * t, 0.034, 2713);
          fizz(t, 0.64 - 0.41 * t, 0.049, 2654, 137);
        }
      } else fizz(0.12, 0.42, 0.91, 6141, 1123, 0.061);
      break;
    }
    case 'plunge':
    case 'runoff': {
      // An initial wash followed by smaller, higher air pockets. The
      // lift has a softer start and a tail of increasingly separated drops.
      const into = name === 'plunge';
      if (into) {
        fizz(0.002, 1.02, 0.086, 459, 63, 0.016);
        fizz(0.021, 0.68, 0.087, 2320, 334, 0.021);
        ring(0.007, 103, 0.45, 0.056, -155, 0.013);
        ring(0.033, 147, 0.24, 0.066, 341, 0.006);
      }
      fizz(0.008, 0.43, into ? 0.139 : 0.179, 6481, 1372, into ? 0.032 : 0.096);
      for (let i = 0; i < (into ? 107 : 69); i++) {
        const q = r();
        const t = 0.023 + (into ? 0.443 : 0.596) * q * q;
        const f = (into ? 173 : 301) + (1642 + r() * 534) * r() ** 2 + 238 * q;
        const a = (0.186 + 0.54 * r()) * (1 - 0.7 * q);
        const d = (0.006 + 0.013 * r()) * (1 - 0.21 * q);
        ring(t, f, a, d, f * (3.91 + r() * 6.1), 0.0017);
        fizz(t + 0.002, a * 0.84, d * 0.743, Math.min(8700, 2.48 * f + 673), 261, 0.002);
      }
      break;
    }
    case 'pour': {
      // Loose aggregate slides along the runners and off the open teeth
      // before the first heavy strike against the steel box.
      fizz(0, 0.572, 0.132, 4727, 727, 0.032);
      fizz(0.062, 0.872, 0.128, 796, 104, 0.042);
      for (let i = 0; i < 68; i++) {
        const t = 0.012 + 0.361 * r();
        grit(t, (0.211 + 0.241 * r()) * (0.787 + 0.263 * sin(14 * t)), 1.18);
      }
      break;
    }
    case 'drop': {
      for (let i = 0; i < 125; i++) {
        const t = 0.633 * r() ** 2;
        grit(t, (0.3 + r() * 0.47) * (1 - t), 0.51);
        if (i % 6 === 0) fizz(t, 0.763 * (1 - t), 0.085, 830, 67);
      }
      for (let t of [0.011, 0.05, 0.132, 0.272, 0.396])
        modes(t, 153, 0.5 - t * 0.5, 0.159, [
          [0.55, 1.16, 0.61],
          [1, 1, 0.89],
          [1.592, 0.82, 1],
          [3.17, 0.84, 0.61],
          [7.61, 0.28, 0.42],
        ]);
      break;
    }
    case 'slump': {
      // The first grains slip quietly. The body of the wet wall rolls
      // down in several waves, each shedding a few smaller clods.
      fizz(0, 0.61, 0.167, 2118, 273, 0.085);
      fizz(0.013, 1.81, 0.283, 352, 46, 0.167);
      for (let i = 0; i < 5; i++) {
        const start = 0.046 + 0.128 * i + 0.055 * r();
        const a = [0.537, 0.946, 0.821, 0.513, 0.329][i];
        fizz(start, 1.37 * a, 0.13, 397 + r() * 385, 50, 0.052);
        ring(start, 73 + 53 * r(), 0.41 * a, 0.123, -112, 0.033);
        for (let j = 0; j < 22; j++) {
          const t = start + r() * 0.169;
          const mass = a * (0.243 + 0.76 * r());
          grit(t, 0.568 * mass, 0.466 + 0.371 * r());
          if (j % 3 === 0) {
            const f = 145 + 773 * r() ** 2;
            ring(t + 0.044, f, mass * 0.349, 0.027, 3.19 * f, 0.004);
            fizz(t + 0.049, 0.53 * mass, 0.042, 2769, 436, 0.007);
          }
        }
      }
      break;
    }
    case 'bounce':
      // Air cavity and the first two membrane modes, followed by
      // the rasp as the pebbled cover comes off the asphalt.
      ring(0, 157, 0.72, 0.073, -254);
      ring(0.003, 313, 0.43, 0.051, -426);
      ring(0.001, 93, 0.53, 0.067, -163);
      fizz(0, 0.72, 0.014, 3144, 255);
      fizz(0.021, 0.14, 0.032, 4900, 2700, 0.006);
      break;
    case 'rim':
      fizz(0, 0.71, 0.023, 3730, 219);
      modes(0, 468, 0.8, 0.147, [
        [1, 0.66, 1],
        [1.68, 0.48, 0.83],
        [2.86, 0.41, 0.78],
        [5.97, 0.21, 0.32],
      ]);
      ring(0.002, 156, 0.51, 0.097, -124);
      break;
    case 'net':
      for (let i = 0; i < 12; i++)
        fizz(0.019 * i, 0.27 + 0.28 * sin((Math.PI * i) / 12), 0.024, 6500 - 197 * i, 678 + 56 * i, 0.014);
      break;
    case 'rubber':
      ring(0, 77, 0.71, 0.074, -186);
      ring(0.006, 179, 0.42, 0.061, -229);
      ring(0.049, 92, 0.35, 0.073, -193);
      fizz(0, 0.61, 0.049, 1511, 165);
      fizz(0.104, 0.22, 0.052, 687, 93);
      break;
    case 'hook':
      for (const t of [0, 0.071]) {
        fizz(t, 0.49, 0.008, 5701, 379);
        ring(t, 359, 0.34, 0.049, -24);
        ring(t, 1345, 0.22, 0.051, 15);
        ring(t, 3309, 0.14, 0.047, -13);
      }
      break;
    case 'pin':
      ring(0, 402, 0.88, 0.053, -17);
      ring(0, 720, 0.52, 0.061, -43);
      ring(0.001, 1711, 0.32, 0.045, -101);
      fizz(0, 0.94, 0.019, 4494, 473);
      fizz(0.061, 0.38, 0.016, 3228, 292);
      ring(0.061, 294, 0.31, 0.057, -34);
      break;
    case 'limit':
      modes(0, 123, 0.73, 0.049, [
        [0.51, 0.69, 1],
        [1, 0.82, 1.11],
        [3.773, 0.43, 0.68],
        [7.92, 0.132, 0.54],
      ]);
      fizz(0, 0.34, 0.038, 1289, 111);
      ring(0.033, 74, 0.48, 0.079, -18);
      ring(0.056, 262, 0.126, 0.084);
      break;
    case 'plate':
      fizz(0, 0.96, 0.066, 3117, 64);
      ring(0, 116, 0.72, 0.061, -78);
      for (let i = 0; i < 25; i++) grit(r() ** 2 * 0.185, r() * 0.79, 0.86);
      break;
    case 'full':
      modes(0, 234, 0.92, 0.081, [
        [0.54, 0.92, 1],
        [1, 0.66, 1.28],
        [2.67, 0.52, 0.78],
        [4.57, 0.46, 0.81],
      ]);
      ring(0.078, 571, 0.26, 0.09);
      fizz(0.002, 0.45, 0.032, 812, 45);
      break;
    case 'scan':
      for (const [t, f] of [
        [0.006, 783],
        [0.114, 1046.6],
      ]) {
        ring(t, f, 0.57, 0.062, 3, 0.009);
        ring(t, f * 2 + 0.5, 0.081, 0.049);
        ring(t + 0.165, f, 0.122, 0.086);
      }
      break;
    case 'selector':
      for (const [t, f] of [
        [0, 612],
        [0.04, 278],
      ]) {
        ring(t, f, 0.56, 0.018);
        ring(t, f * 1.552, 0.14, 0.023);
        fizz(t, 0.52, 0.012, 3290, 340);
      }
      break;
    case 'release':
      for (let i = 0; i < 62; i++) {
        const t = 0.81 * r();
        ring(t, 107 + 220 * r(), 0.378, 0.014, 1642);
        fizz(t, 0.47, 0.051, 1109, 44);
      }
      fizz(0.06, 0.57, 0.34, 7651, 728);
      modes(0.85, 194, 0.61, 0.074, [
        [1, 1, 1],
        [2.1, 0.48, 0.68],
        [0.63, 0.58, 0.83],
      ]);
      break;
    case 'bell':
      bell(0, 0.9);
      bell(0.356, 1, 1.001);
      bell(0.472, 0.18, 0.995);
      break;
    case 'horn': {
      for (let i = 0; i < L; i++) {
        const t = i * dt;
        for (let k of [0, 1]) {
          const u = t - k * 0.37;
          if (u <= 0) continue;
          const ph = TAU * (u * (k ? 115.8 : 116.14) - 0.316 * (1 - exp(-22 * u)) + 0.021 * sin(u * 6.2));
          const amp = (1 - exp(-8 * u)) * exp(-2.14 * max(0, u - 1.59)) * (k ? 0.21 : 0.73);
          data[i] +=
            amp *
            (sin(ph) +
              0.39 * sin(2 * ph) +
              0.224 * sin(3.011 * ph) +
              0.106 * sin(4 * ph) +
              0.16 * sin(1.48 * ph));
        }
      }
      fizz(0.12, 0.218, 1.3, 562, 76, 0.19);
      break;
    }
    case 'birds':
    case 'gull': {
      const gull = name === 'gull';
      for (let time of gull ? [0, 0.51, 1.3] : [0, 0.117, 0.277, 0.348, 1.141, 1.29, 1.62]) {
        const begin = round(sampleRate * time),
          span = gull ? 0.62 : 0.144;
        let ph = 0;
        const base = gull ? 638 + r() * 177 : 2214 + r() * 801;
        for (let i = begin; i < min(L, begin + round(span * sampleRate)); i++) {
          const u = ((i - begin) * dt) / span;
          ph +=
            base *
            TAU *
            dt *
            (gull ? 1.33 - 0.22 * u - 0.14 * exp(-u * 24) + 0.07 * sin(13 * u) : 0.89 + 0.19 * sin(u * 8.1));
          data[i] +=
            (sin(ph) + 0.49 * sin(ph * 2.009) + 0.18 * sin(ph * 3.04)) *
            sin(u * PI) ** 1.44 *
            (gull ? 0.8 + 0.2 * sin(54 * u) : 1);
        }
      }
      break;
    }
    case 'pass': {
      road(false);
      let p = 0;
      for (let i = 0; i < L; i++) {
        const t = i * dt - 1.99,
          q = tanh(t * 3),
          a = 0.86 / (1 + 3.15 * t * t);
        p += TAU * dt * (116 - 10 * q);
        data[i] = a * (data[i] + 0.19 * sin(p) + 0.114 * sin(2 * p) + 0.027 * sin(5 * p) + 0.063 * noise());
      }
      break;
    }
    case 'clear':
    case 'find': {
      // A tuned echo of the machinery bell, with a short event for finds.
      const end = name === 'clear';
      for (const [i, f] of (end ? [329.62, 493.88, 659.26, 739.99] : [554.37, 830.6]).entries()) {
        modes(i * (end ? 0.144 : 0.102), f, 0.72, end ? 0.292 : 0.148, [
          [1, 1, 1],
          [2.003, 0.22, 0.63],
          [3.96, 0.057, 0.31],
        ]);
      }
      break;
    }
    case 'section': {
      let x = 0,
        y = 0,
        p = 0;
      for (let i = 0; i < L; i++) {
        const t = i * dt,
          n = noise();
        x += 0.119 * (n - x);
        y += 0.015 * (n - y);
        p += TAU * dt * (52 + 179 * exp(-6 * t));
        data[i] =
          (1 - exp(-6 * t)) *
          exp(-t * 2.2) *
          (1.26 * (x - y) + 0.54 * sin(p) + 0.44 * sin(p * 1.5) + 0.27 * sin(2 * p));
      }
      ring(0.24, 493.88, 0.123, 0.36, 0, 0.021);
      ring(0.42, 740, 0.086, 0.41, 0, 0.045);
      break;
    }
  }
  if (loop) {
    for (let i = 0; i < cross; i++) {
      const weight = 0.5 - 0.5 * cos((PI * i) / cross);
      data[i] = data[i] * weight + data[i + count] * (1 - weight);
    }
  } else {
    const len = round(min(0.094, duration * 0.19) * sampleRate);
    for (let i = 0; i < len; i++) data[count - 1 - i] *= i / len;
  }
  let mean = 0,
    peak = 0,
    sq = 0;
  for (let i = 0; i < count; i++) mean += data[i] / count;
  for (let i = 0; i < count; i++) {
    const x = data[i] - mean;
    peak = max(peak, abs(x));
    sq += x * x;
  }
  const gain = loop ? min(0.38 / sqrt(sq / count), 1.48 / peak) : 0.986 / peak;
  for (let i = 0; i < count; i++) {
    const val = (data[i] - mean) * gain;
    data[i] = loop ? tanh(val) : val;
  }
  const sound = data.subarray(0, count);
  cache.set(name, sound);
  return sound;
}
