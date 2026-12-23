// Cross street fixtures at the edge of the crew's lane.
import * as T from 'three';
import { Batch, v, PI, HALF, TAU, sin, cos, group, tint } from './geometry.js';
import { hazeLights } from './illumination.js';

const black = 0x202326,
  iron = 0x454948,
  bronze = 0xa18d69;
const flat = [-HALF, 0, 0],
  end = [HALF, 0, 0];
function lightPole(b, light, accents, x, z, s, signals) {
  const y = 0.47,
    headY = s > 0 ? 10.288 : 10.776;
  b.cyl(x, y + 0.407, z, 0.421, 0.814, black, 14, null, 0.332);
  b.cyl(x, y + headY * 0.5, z, 0.168, headY, 0x393b35, 16, null, 0.139);
  b.cyl(x, y + headY + 0.217, z, 0.184, 0.594, bronze, 14);
  for (let h of [0.813, 1.12, 2.267, headY - 2.183, headY - 0.166])
    b.cyl(x, y + h, z, 0.238, 0.106, iron, 16);
  const X = x - 2.751 * s;
  b.cable(
    [
      v(x, y + headY - 1.117, z),
      v(x - 0.051 * s, y + headY - 0.731, z),
      v(x - 0.414 * s, y + headY - 0.134, z),
      v(X + 0.791 * s, y + headY - 0.049, z),
      v(X, y + headY, z),
    ],
    0.087,
    0x625944,
    16,
    9,
  );
  b.oval(X, headY + 0.381, z, 1.046, 0.251, 0.579, 0x594a39, null, 18, 8);
  light.oval(X, headY + 0.269, z, 0.824, 0.186, 0.464, 0xffde96, null, 18, 8);
  accents.push({ x: X, y: headY + 0.148, z, size: 5.466, color: 0xffbb64, strength: 0.872 });
  const sx = x + 0.782 * s,
    H = y + (s > 0 ? 5.294 : 7.394);
  b.box(x + 0.51 * s, H, z, 0.973, 0.234, 0.19, iron);
  b.round(sx, H, z, 0.778, 2.241, 0.631, 0.136, 0x3e3b32);
  b.box(sx, H, z - 0.332, 0.734, 2.165, 0.154, black);
  for (let j = -1; j <= 1; j++) {
    const sy = H + j * 0.681;
    b.cyl(sx, sy, z - 0.524, 0.301, 0.358, 0x15181a, 14, end, 0.301, true);
    const color = j === 1 ? 0xff381c : j === 0 ? 0xffad19 : 0x25d98d;
    light.cyl(sx, sy, z - 0.569, 0.247, 0.103, 0x222322, 16, end);
    signals[j + 1].glass.cyl(sx, sy, z - 0.636, 0.247, 0.074, color, 16, end);
    signals[j + 1].glow.push({ x: sx, y: sy, z: z - 0.728, size: 2.423, color, strength: 0.762 });
  }
}

function barricade(b, l, shadow, x, z, yaw, length, flash = true) {
  const local = new Batch(),
    lit = new Batch(),
    contact = new Batch();
  const orange = 0xf16b24,
    white = 0xe4ded2;
  const w = length;
  for (let s of [-1, 1]) {
    const u = s * (w * 0.5 - 0.395);
    local.box(u, 0.077, 0, 0.527, 0.146, 2.093, black);
    local.box(u, 1.026, 0.157, 0.194, 2.078, 0.196, 0xad9f89);
    local.beam(v(u, 0.139, 0.979), v(u, 1.589, 0.184), 0.144, 0.143, 0xe6dbcb);
    contact.plane(u, 0.039, 0, 2.876, 4.241, 0xffffff, flat);
  }
  local.box(0, 1.682, 0, w, 0.716, 0.183, white);
  const n = Math.ceil(length / 1.36);
  const step = length / n;
  for (let j = 0; j < n; j++) {
    const a = (j + 0.014) * step - w * 0.5;
    const p = (u, h) => v(a + u * step, 1.682 + h, -0.101);
    local.face(p(0, -0.346), p(0.381, 0.346), p(0.951, 0.346), p(0.574, -0.346), orange);
  }
  for (let s of [-1, 1]) {
    local.cyl(s * (w * 0.5 - 0.316), 1.715, -0.123, 0.056, 0.081, iron, 6, end);
  }
  if (flash) {
    const u = w * 0.5 - 0.388;
    local.box(u, 2.165, 0, 0.179, 0.406, 0.127, black);
    local.cyl(u, 2.493, 0, 0.374, 0.293, iron, 16, end);
    lit.cyl(u, 2.493, -0.165, 0.306, 0.069, 0xff921d, 16, end);
  }
  b.append(local, x, 0, z, yaw);
  l.append(lit, x, 0, z, yaw);
  shadow.append(contact, x, 0, z, yaw);
}

function bench(b, x, z) {
  for (let k = 0; k < 6; k++) {
    b.box(x + (k - 2.5) * 0.289, 1.899, z, 0.271, 0.128, 6.429, 0x57412e);
    b.box(x + 0.944 + 0.051 * k, 2.212 + k * 0.289, z, 0.167, 0.261, 6.487, 0x523d2f, [0, 0, -0.131]);
  }
  for (let s of [-1, 1]) {
    const u = z + s * 2.48;
    b.beam(v(x - 0.574, 0.457, u), v(x - 0.341, 1.79, u), 0.172, 0.175, black);
    b.beam(v(x + 0.64, 0.488, u), v(x + 0.508, 1.788, u), 0.173, 0.174, black);
    b.box(x, 1.731, u, 1.892, 0.262, 0.182, black);
    b.beam(v(x + 0.869, 1.86, u), v(x + 1.304, 3.881, u), 0.147, 0.144, black);
    b.cable(
      [v(x - 0.764, 1.729, u), v(x - 0.754, 2.458, u), v(x + 0.409, 2.571, u), v(x + 0.98, 2.474, u)],
      0.096,
      black,
      13,
      8,
    );
  }
}
function commuter(b, x, z, angle, variant = 0) {
  const person = new Batch();
  const pants = variant ? 0x282f39 : 0x373638,
    coat = variant ? 0x7d442d : 0x30393d;
  const skin = variant ? 0xbe9273 : 0x975f48,
    hair = variant ? 0x513625 : 0x252222;
  const knit = variant ? 0x6d2721 : 0x40332b;
  for (let s of [-1, 1]) {
    const ankle = v(s * 0.331, 0.314, s * 0.206),
      knee = v(s * 0.237, 1.568, s * 0.14 - 0.118),
      hip = v(s * 0.226, 2.922, 0);
    person.round(ankle.x, 0.181, ankle.z - 0.107, 0.401, 0.343, 0.799, 0.129, 0x262127);
    person.line(ankle, knee, 0.191, pants, 12, 0.217);
    person.line(knee, hip, 0.214, pants, 14, 0.273);
    person.oval(knee.x, knee.y, knee.z, 0.221, 0.226, 0.209, pants);
    const shoulder = v(s * 0.599, 4.357, 0.042),
      elbow = v(s * 0.763, 3.711, -0.183);
    const hand = variant
      ? v(s * 0.339, 3.93, -0.75)
      : s < 0
        ? v(-0.641, 3.184, -0.273)
        : v(0.381, 3.612, -0.338);
    person.oval(shoulder.x, shoulder.y, shoulder.z, 0.248, 0.238, 0.247, coat);
    person.line(shoulder, elbow, 0.248, coat, 13, 0.211);
    person.oval(elbow.x, elbow.y, elbow.z, 0.218, 0.211, 0.208, coat);
    person.line(elbow, hand, 0.209, coat, 13, 0.15);
    person.oval(hand.x, hand.y, hand.z, 0.119, 0.187, 0.112, skin);
  }
  person.oval(0, 3.948, 0, 0.677, 0.911, 0.398, coat, null, 15, 11);
  person.oval(0, 3.134, 0, 0.623, 0.681, 0.443, coat, null, 14, 9);
  person.cyl(0, 3.536, 0, 0.555, 1.169, coat, 13, null, 0.473);
  person.cyl(0, 4.764, 0, 0.177, 0.356, skin, 12);
  person.oval(0, 4.62, 0, 0.508, 0.264, 0.439, knit);
  person.oval(0, 5.149, -0.07, 0.331, 0.431, 0.372, skin, null, 14, 9);
  person.oval(0, 5.181, 0.069, 0.352, 0.466, 0.384, hair, null, 13, 9);
  person.oval(0, 5.452, -0.097, 0.349, 0.213, 0.375, hair);
  person.oval(0, 5.067, -0.412, 0.074, 0.103, 0.087, skin);
  if (variant) {
    person.oval(0, 5.457, 0.031, 0.413, 0.239, 0.419, knit);
    person.cyl(0.3, 4.001, -0.79, 0.136, 0.396, 0xdeccad, 11, null, 0.177);
    person.cyl(0.3, 4.22, -0.79, 0.181, 0.061, 0x473525, 11);
  } else {
    person.round(0, 3.789, 0.479, 1.067, 1.39, 0.627, 0.244, 0x3b3230);
    person.box(-0.41, 4.19, 0.078, 0.129, 0.924, 0.883, 0x413a36, [0, 0, 0.074]);
  }
  b.append(person, x, 0.473, z, angle);
}
export function corner(parent, M, F) {
  const b = new Batch(),
    l = new Batch(),
    s = new Batch(),
    accents = [];
  const signals = [0, 1, 2].map(() => ({ glass: new Batch(), glow: [] }));
  lightPole(b, l, accents, 48.311, 3.59, 1, signals);
  lightPole(b, l, accents, 3.381, 5.98, -1, signals);
  const change = signals.map(({ glass, glow }, i) => {
    const housing = group(parent);
    glass.finish(housing, M.lamps, false, false);
    const halo = hazeLights(housing, glow, F);
    return (t, active) => {
      housing.visible = i === active;
      if (housing.visible) halo(t);
    };
  });
  barricade(b, l, s, 6.773, 0.109, 0.051, 5.67);
  barricade(b, l, s, 17.444, 14.378, -1.413, 6.76, false);
  barricade(b, l, s, 17.312, 22.789, -1.534, 6.941);
  bench(b, 50.19, 9.63);
  commuter(b, 51.984, 13.974, 1.974, 1);
  commuter(b, 49.88, 17.713, 0.338, 0);
  commuter(b, 0.944, 29.287, -1.214, 0);
  // Small pools of tungsten light make the shop thresholds and waiting
  // passengers a different temperature from the steelwork overhead.
  for (const [x, y, z, k] of [
    [50.882, 7.289, 11.53, 109],
    [0.787, 8.792, 4.66, 86],
  ]) {
    const source = new T.PointLight(0xffb86c, k, 15.719, 2.1);
    source.position.set(x, y, z);
    parent.add(source);
  }
  for (let [x, z] of [
    [51.984, 13.974],
    [49.88, 17.713],
    [0.944, 29.287],
    [50.28, 9.61],
  ]) {
    s.plane(x, 0.496, z, 3.669, Math.abs(z - 9.61) < 0.01 ? 9.917 : 3.14, 0xffffff, flat);
  }
  b.finish(parent, M.site, true, true);
  l.finish(parent, M.lamps, false, false);
  s.finish(parent, M.shade, false, false);
  const haze = hazeLights(parent, accents, F);
  return (t) => {
    const color = t < 3.609 ? 0 : t < 6.731 ? 1 : 2;
    change.forEach((set) => set(t, color));
    haze(t);
  };
}
