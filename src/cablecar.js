// Short, double-ended cable car. The open platforms, grip lever, roof
// lantern and timber frames can also be seen from the side on Market.
import * as T from 'three';
import { Batch, group, texture, canvas, v, PI, HALF, tint, lerp } from './geometry.js';
import { hazeLights } from './illumination.js';
import { carMotion } from './cable-route.js';
import { hillStreet } from './hillside.js';

const rail = 0x181d23,
  under = 0x271c1b,
  cream = 0xf2dcb4,
  wood = 0x70332a,
  red = 0x892728;
const gold = 0xe6a750,
  bright = 0xffd596,
  brass = 0xc4853f;
const tread = 0.988,
  bogie = 7.94,
  tip = 13.215;
const alongX = [0, 0, HALF],
  alongZ = [HALF, 0, 0];
export const tramSize = { bogie, tread, tip, halfLength: 13.96, halfWidth: 4.34, top: 11.842 };

function carSigns(destination) {
  const tex = texture(
    canvas(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#121810';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ad8146';
      ctx.lineWidth = 6;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.fillStyle = '#fedc94';
      ctx.font = 'bold 72px Georgia,serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(destination, 256, 69, 460);
    }),
  );
  return new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide });
}
function rider(b, x, z, coat, hair, skin, standing = false, dir = 1) {
  const y = standing ? 2.62 : 1.63;
  const cx = x + (standing ? 0 : dir * 0.18);
  const crown = y + 5.025;
  b.cyl(cx, y + 2.995, z, 0.557, 2.224, coat, 7, null, 0.639);
  b.cyl(cx, y + 4.278, z, 0.229, 0.481, skin, 7);
  b.oval(cx, y + 4.822, z, 0.336, 0.483, 0.357, skin, null, 8, 5);
  b.oval(cx, y + 5.136, z, 0.384, 0.235, 0.407, hair, null, 7, 4);
  b.oval(cx + dir * 0.11, crown, z, 0.371, 0.071, 0.475, hair, null, 7, 3);
  if (standing) b.oval(cx, crown, z + 0.297, 0.394, 0.073, 0.425, rail, null, 8, 4);
  for (let s of [-1, 1]) {
    const hip = v(cx + s * (standing ? 0.291 : 0), y + 2.33, z + (standing ? 0 : s * 0.252));
    const knee = v(hip.x + (standing ? 0 : dir * 1.36), standing ? y + 1.17 : y + 2.183, hip.z);
    b.line(hip, knee, 0.227, rail, 6, 0.21);
    b.line(knee, v(knee.x, y + (standing ? 0.111 : 0.284), hip.z), 0.185, rail, 6, 0.136);
    b.box(
      knee.x + (standing ? 0 : 0.16 * dir),
      y + (standing ? 0.032 : 0.266),
      knee.z + (standing ? 0.161 : 0),
      standing ? 0.348 : 0.722,
      0.256,
      standing ? 0.732 : 0.338,
      under,
    );
    const shoulder = v(cx + (standing ? 0.54 * s : 0), y + 3.751, z + (standing ? 0 : s * 0.503));
    const elbow = v(
      shoulder.x + dir * (standing ? 0.06 : 0.32),
      y + 2.844,
      shoulder.z + (standing ? 0.355 : s * 0.124),
    );
    const hand = v(
      cx + (standing ? 0.39 * s : dir * 0.991),
      y + (standing ? 3.391 : 2.566),
      z + (standing ? 1.194 : s * 0.246),
    );
    b.line(shoulder, elbow, 0.215, coat, 6, 0.188);
    b.line(elbow, hand, 0.182, coat, 6, 0.125);
    b.oval(hand.x, hand.y, hand.z, 0.113, 0.146, 0.148, skin, null, 6, 4);
  }
}
export function cableCar(parent, M, F, { destination = 'HYDE', people = true } = {}) {
  const g = group(parent),
    b = new Batch(),
    l = new Batch(),
    windows = new Batch();
  const logos = new Batch(),
    halo = [],
    ground = new Batch(),
    metal = new Batch();
  const head = 0xffe8b6;
  g.name = 'Cable car';
  // Heavy running gear, steel ring tyres and slatted pilot under each end.
  b.box(0, 1.783, 0, 4.07, 1.13, 24.72, under);
  b.box(0, 2.324, 0, 7.161, 0.543, 26.582, wood);
  b.box(0, 2.622, 0, 7.114, 0.12, 26.513, brass);
  b.box(0, 1.181, 0, 0.232, 2.405, 0.638, rail);
  for (const e of [-1, 1]) {
    const yaw = e === 1 ? 0 : PI,
      direction = [0, yaw, 0];
    for (const a of [-1, 1]) {
      const z = bogie * e + a * 1.786;
      b.cyl(0, tread, z, 0.228, 4.834, rail, 8, alongX);
      for (const s of [-1, 1]) {
        const x = hillStreet.gauge * 0.5 * s;
        metal.cyl(x, tread, z, tread, 0.332, 0x817268, 16, alongX);
        b.cyl(x + 0.181 * s, tread, z, 0.826, 0.075, rail, 12, alongX);
        b.cyl(x + 0.319 * s, tread, z, 0.272, 0.537, 0x433933, 8, alongX);
      }
    }
    b.box(0, 2.142, tip * e, 8.577, 0.54, 0.648, rail);
    for (let j = -6; j <= 6; j++)
      b.box(j * 0.431, 1.152, 12.845 * e, 0.404, 1.571, 0.248, tint(wood, 0.71), [-e * 0.273, 0, 0]);
    b.box(0, 0.427, 13.061 * e, 5.694, 0.18, 0.231, rail);
    // Painted panels wrap the end, sliding windows set into each stile.
    for (let j = -1; j <= 1; j++) {
      const x = 2.377 * j,
        z = e * (tip - 0.298 * Math.abs(j));
      const angle = j * 0.22 * e;
      const panel = (y, w, h, d, c, shift = 0, section = b) => {
        section.box(x + shift * Math.sin(angle) * e, y, z + shift * Math.cos(angle) * e, w, h, d, c, [
          0,
          angle,
          0,
        ]);
      };
      panel(3.723, 2.458, 2.568, 0.221, cream);
      panel(3.761, 2.286, 2.223, 0.025, 0xb68a59, 0.119);
      panel(3.761, 2.166, 2.091, 0.026, cream, 0.132);
      if (F.hero) {
        panel(3.748, 2.031, 1.912, 0.031, 0x7d402d, 0.164);
        panel(3.748, 1.898, 1.79, 0.034, 0xd2a864, 0.186);
        panel(3.748, 1.827, 1.705, 0.035, j ? 0x552722 : 0x382421, 0.207);
        panel(4.911, 2.397, 0.126, 0.124, 0x93552b, 0.131, metal);
        for (let w of [-1, 1]) {
          const sx = x + w * 1.035 * Math.cos(angle),
            sz = z - w * 1.035 * Math.sin(angle);
          for (let y of [2.956, 4.531, 5.096])
            metal.cyl(sx, y, sz + e * 0.216, 0.057, 0.065, brass, 8, alongZ);
        }
        for (let m = 0; m < 4; m++)
          panel(8.651 + 0.084 * m, 2.197, 0.047, 0.115, m % 2 ? 0x291712 : 0x955e36, 0.126);
        panel(5.572, 2.247, 0.065, 0.11, 0xf3b853, 0.127, metal);
      }
      panel(5.117, 2.511, 0.214, 0.294, red);
      panel(5.261, 2.514, 0.057, 0.337, brass);
      panel(9.262, 2.582, 0.583, 0.345, wood);
      panel(9.129, 2.512, 0.284, 0.361, 0xb86d36);
      panel(9.082, 2.493, 0.046, 0.382, bright, 0, l);
      panel(6.363, 2.428, 0.076, 0.128, brass);
      panel(7.171, 2.352, 3.74, 0.035, 0xab9c83, 0, windows);
      for (let a of [-1, 1]) {
        const p = x + a * Math.cos(angle) * 1.147;
        const depth = z - a * Math.sin(angle) * 1.147;
        b.box(p, 7.126, depth, 0.153, 3.887, 0.19, wood, [0, angle, 0]);
        metal.box(p, 7.126, depth + e * 0.137, 0.062, 3.887, 0.068, brass, [0, angle, 0]);
      }
    }
    if (F.hero) {
      for (let s of [-1, 1]) {
        b.box(s * 3.553, 3.824, (tip - 0.426) * e, 0.128, 2.789, 0.213, 0xd8b47c);
        metal.cyl(s * 3.715, 3.481, (tip - 0.396) * e, 0.054, 2.193, brass, 9);
        for (let y of [2.478, 4.48])
          metal.cyl(s * 3.588, y, (tip - 0.402) * e, 0.079, 0.359, brass, 8, alongX);
        b.box(s * 3.811, 2.169, (tip - 0.491) * e, 0.474, 0.46, 0.901, rail);
      }
      b.cyl(0, 3.68, (tip + 0.194) * e, 0.728, 0.117, 0xd09662, 30, alongZ);
      metal.ring(0, 3.68, (tip + 0.444) * e, 0.484, 0.051, 0xdb9b47, null, 24, 7);
      for (let n = 0; n < 12; n++) {
        const a = (n * PI) / 6;
        metal.cyl(
          0.614 * Math.cos(a),
          3.68 + 0.614 * Math.sin(a),
          (tip + 0.273) * e,
          0.051,
          0.066,
          0xe6c793,
          7,
          alongZ,
        );
      }
      b.box(0, 2.019, (tip + 0.341) * e, 8.241, 0.131, 0.103, 0x97633c);
      for (let j = -6; j <= 6; j++)
        metal.box(j * 0.427, 1.012, e * 13.098, 0.086, 1.173, 0.064, 0x7b6d64, [-e * 0.267, 0, 0]);
      metal.box(0, 0.708, 13.214 * e, 5.485, 0.118, 0.077, 0xb58648);
    }
    metal.cyl(0, 3.68, (tip + 0.194) * e, 0.557, 0.413, brass, 18, alongZ);
    b.cyl(0, 3.68, (tip + 0.417) * e, 0.461, 0.079, rail, 18, alongZ);
    l.cyl(0, 3.68, (tip + 0.485) * e, 0.354, 0.069, e < 0 ? 0xe44222 : head, 20, alongZ);
    halo.push({
      x: 0,
      y: 3.68,
      z: (tip + 0.567) * e,
      size: e > 0 ? (F.hero ? 5.315 : 6.67) : 2.75,
      color: e > 0 ? head : 0xfa4c24,
      strength: e > 0 ? 1.032 : 0.812,
    });
    for (const s of [-1, 1]) {
      l.cyl(s * 3.633, 2.112, e * (tip + 0.342), 0.129, 0.086, bright, 10, alongZ);
      halo.push({ x: 3.633 * s, y: 2.113, z: (tip + 0.44) * e, size: 1.638, color: bright, strength: 0.887 });
    }
    b.box(0, 10.791, 13.123 * e, 4.715, 1.342, 0.534, wood);
    logos.plane(0, 10.821, 13.396 * e, 4.252, 1.084, 0xffffff, direction);
    metal.box(0, 11.487, 13.123 * e, 4.947, 0.139, 0.791, brass);
    b.box(0, 11.321, 12.102 * e, 4.815, 0.19, 2.119, wood);
    // Glazed doors to the enclosed compartment and warm ceiling fixtures.
    b.box(0, 3.821, 5.553 * e, 7.062, 2.64, 0.154, wood);
    b.box(0, 7.421, 5.548 * e, 0.199, 4.53, 0.181, wood);
    for (let j of [-1, 1]) b.box(j * 1.79, 7.421, 5.548 * e, 0.193, 4.53, 0.204, wood);
    b.cyl(0, 9.262, 7.079 * e, 0.573, 0.147, rail, 11);
    l.oval(0, 9.109, 7.079 * e, 0.401, 0.222, 0.411, bright, null, 10, 5);
  }
  for (const s of [-1, 1]) {
    b.box(s * 3.456, 3.832, 0, 0.134, 2.734, 11.286, red);
    b.box(s * 3.499, 7.273, 0, 0.081, 4.035, 11.286, 0x7c5734);
    l.box(s * 3.54, 7.157, 0, 0.102, 3.732, 10.923, 0xf6b868);
    b.box(s * 3.455, 5.068, 0, 0.354, 0.237, 11.26, brass);
    b.box(s * 3.476, 8.995, 0, 0.226, 0.21, 11.29, wood);
    for (let i = -3; i <= 3; i++) b.box(s * 3.566, 7.271, i * 1.827, 0.237, 4.158, 0.138, wood);
    b.box(s * 3.519, 2.412, 0, 0.225, 0.315, 26.712, rail);
    b.box(s * 3.91, 1.584, 0, 0.86, 0.231, 26.513, rail);
    metal.box(s * 4.297, 1.599, 0, 0.083, 0.22, 26.529, brass);
    for (let k of [-1, 1]) {
      b.box(s * 2.263, 3.69, k * 9.195, 1.833, 0.244, 6.897, brass);
      for (let j = 0; j < 4; j++) b.box(s * 1.413, 3.81 + 0.343 * j, k * 9.193, 0.149, 0.285, 6.831, wood);
      for (let j = 0; j < 3; j++) {
        const z = k * (5.623 + 3.515 * j);
        b.cyl(s * 3.48, 6.137, z, 0.093, 6.99, brass, 8);
        b.box(s * 3.516, 2.022, z, 1.097, 0.621, 0.124, rail);
        b.cyl(s * 3.48, 9.041, z, 0.142, 0.738, wood, 7);
        for (let h of [3.451, 8.23]) metal.cyl(s * 3.48, h, z, 0.12, 0.141, bright, 7);
      }
      b.box(s * 3.465, 9.387, k * 8.911, 0.31, 0.361, 7.723, red);
      for (let j of [6.854, 11.067]) {
        metal.cyl(s * 2.75, 9.141, k * j, 0.278, 0.347, brass, 9);
        l.oval(s * 2.751, 8.926, k * j, 0.224, 0.2, 0.224, 0xffce86, null, 8, 4);
      }
      halo.push({ x: s * 2.75, y: 8.876, z: k * 11.067, color: bright, size: 4.31, strength: 0.557 });
    }
    // Clerestory above the wider lower eaves.
    b.box(2.111 * s, 10.422, 0, 0.202, 1.254, 22.826, wood);
    l.box(2.235 * s, 10.517, 0, 0.086, 0.624, 21.785, 0xffbf6d);
    for (let j = -6; j <= 6; j++) b.box(2.31 * s, 10.523, j * 1.796, 0.131, 0.731, 0.138, wood);
    for (let [h, w, z] of [
      [9.448, 4.126, 27.449],
      [10.983, 2.658, 23.136],
    ]) {
      const r = [0, 0, -s * 0.118];
      b.box(s * w * 0.5, h + 0.224, 0, w + 0.159, 0.327, z, tint(wood, 0.491), r);
      b.box(s * w * 0.5, h + 0.451, 0, w + 0.161, 0.152, z, 0x50332d, r);
      metal.box(s * w, h - 0.037, 0, 0.116, 0.176, z, brass);
    }
  }
  b.cyl(0, 11.591, 8.472, 0.311, 0.393, brass, 12, null, 0.096);
  metal.cyl(0, 11.853, 8.477, 0.114, 0.128, brass, 8);
  // Grip and wheel brakes at the near platform.
  b.line(v(0, 2.72, 9.931), v(0, 6.063, 9.26), 0.065, rail, 8);
  b.cyl(0, 6.049, 9.26, 0.096, 1.191, brass, 8, alongX);
  if (F.hero) {
    const light = new T.PointLight(0xffc077, 42.78, 9.48, 2.1);
    light.position.set(1.197, 8.874, 11.48);
    g.add(light);
    const lamp = new T.PointLight(0xffc986, 13.52, 12.12, 2.1);
    lamp.position.set(-0.367, 4.397, 16.163);
    g.add(lamp);
  }
  if (people) {
    rider(b, 0, 8.113, 0x39516c, 0x222831, 0xe9ad7f, true);
    rider(b, -1.924, 10.264, 0x283342, 0x47261d, 0x915445, false, -1);
    rider(b, 1.893, -8.206, 0x545438, 0x17181d, 0xc3885e);
    rider(b, -1.958, -10.122, 0x9d5532, 0x17191f, 0xd99c79, false, -1);
  }
  const glass = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    side: T.DoubleSide,
    opacity: 0.097,
  });
  windows.finish(g, glass, false, false);
  b.finish(g, M.vehicle, true, true);
  metal.finish(g, M.metal, false, true);
  l.finish(g, M.lamps, false, false);
  logos.finish(g, carSigns(destination), false, false);
  ground.plane(0, 0.023, 0, 13.773, 34.571, 0xffffff, [-HALF, 0, 0]);
  ground.finish(g, M.shade, false, false);
  const spill = new Batch();
  spill.plane(0, 0.026, 16.554, 10.63, 8.513, 0xffc789, [-HALF, 0, 0]);
  for (let s of [-1, 1]) spill.plane(s * 3.33, 0.028, 0, 10.1, 29, 0xd98a38, [-HALF, 0, 0]);
  spill.finish(
    g,
    new T.MeshBasicMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      map: M.shade.map,
      opacity: F.rain ? 0.362 : 0.194,
      vertexColors: true,
    }),
    false,
    false,
  );
  const glow = hazeLights(g, halo, F);
  return { g, glow };
}

export function hillCar(parent, M, F, profile, sign) {
  const { g, glow } = cableCar(parent, M, F);
  const cc = hillStreet.down,
    head = v();
  return (t) => {
    const { dist } = carMotion(t);
    const front = profile(sign * (dist - bogie)),
      back = profile(sign * (dist + bogie));
    g.position.set(cc, (front + back) * 0.5 + 0.082, sign * dist);
    g.rotation.set(-Math.atan((front - back) / (2 * bogie)), sign < 0 ? 0 : PI, 0, 'YXZ');
    glow(t);
    return head
      .set(0, 3.68, tip + 0.487)
      .applyQuaternion(g.quaternion)
      .add(g.position);
  };
}
