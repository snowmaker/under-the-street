// A standing, articulated member of the same crew as the cab operator.
// Local -Z is forward, +/- X the two shoulders. Feet follow a short gait
// and the gaze and forward lean respond to the active tool.
import * as T from 'three';
import { Batch, v, group, mesh, clamp, tint, lerp, cos, sin, PI, HALF, TAU } from './geometry.js';
import { head, vestBody, glove } from './crew.js';
const shell = 0xbdb52c,
  reflector = 0xd2d0a6,
  boot = 0x272624,
  rubber = 0x202323;
export function fieldCrew(parent, M, style = 'wand') {
  const root = group(parent),
    waist = group(root, 0, 3.055, 0),
    helmet = group(waist, 0, 2.159, -0.204);
  const torso = new Batch(),
    face = new Batch(),
    helmetShell = new Batch(),
    arms = new Batch();
  vestBody(torso);
  head(face, helmetShell, style === 'flag' ? 0xe69028 : 0xf1ece0);
  torso.oval(0, 0.053, 0.04, 0.539, 0.31, 0.391, 0x343839);
  torso.box(0.39, 0.682, -0.426, 0.239, 0.471, 0.143, 0x373b39);
  torso.cyl(0.383, 0.937, -0.428, 0.028, 0.282, 0x2b2b28, 6);
  torso.finish(waist, M.fabric);
  face.finish(helmet, M.fabric);
  helmetShell.finish(helmet, M.metal);
  const legs = [];
  const grips = [];
  let signal;
  for (let sign of [-1, 1]) {
    const leg = group(root, sign * 0.316, 3.044, 0),
      shin = group(leg, 0, -1.294, 0);
    const upper = new Batch(),
      lower = new Batch();
    upper.line(v(0, 0, 0), v(0.047 * sign, -1.304, -0.034), 0.286, shell, 14, 0.228);
    upper.box(sign * 0.254, -0.749, 0.019, 0.158, 0.536, 0.391, tint(shell, 0.78));
    upper.oval(0.027 * sign, -1.221, -0.088, 0.232, 0.342, 0.252, 0x3a403a, null, 12, 7);
    upper.finish(leg, M.fabric);
    lower.line(v(sign * 0.046, -0.023, 0), v(sign * 0.116, -1.363, 0.09), 0.225, shell, 14, 0.162);
    for (let y of [-0.51, -0.91])
      lower.cyl(0.095 * sign, y, 0.052, 0.222, 0.146, reflector, 14, [0, 0, 0.053 * sign]);
    lower.cyl(0.118 * sign, -1.194, 0.046, 0.207, 0.271, 0x3e423d, 14);
    lower.round(0.116 * sign, -1.459, -0.055, 0.461, 0.432, 0.827, 0.124, boot, [0, -sign * 0.08, 0]);
    lower.round(0.116 * sign, -1.667, -0.072, 0.472, 0.134, 0.881, 0.051, rubber, [0, -sign * 0.08, 0]);
    lower.finish(shin, M.fabric);
    legs.push({ leg, shin, sign });
    const wave = style === 'flag' && sign < 0;
    const arm = wave ? new Batch() : arms;
    const shoulder = v(0.63 * sign, 1.328, -0.108);
    const bend = v(0.804 * sign, 0.724, -0.529);
    const hand =
      style === 'wand'
        ? v(0.121 * sign, 0.291 + 0.248 * sign, -1.163 + 0.159 * sign)
        : style === 'radar'
          ? v(sign * 0.613, 0.281, -1.242)
          : v(0.822 * sign, 0.034, -0.166);
    if (wave) {
      bend.set(-0.817, 0.608, -0.006);
      hand.set(-0.87, -0.015, -0.477);
    }
    arm.oval(shoulder.x, shoulder.y, shoulder.z, 0.247, 0.245, 0.269, shell);
    arm.line(shoulder, bend, 0.247, shell, 14, 0.18);
    arm.oval(bend.x, bend.y, bend.z, 0.211, 0.213, 0.21, tint(shell, 0.74));
    arm.line(bend, hand, 0.209, shell, 14, 0.137);
    for (let [a, b, r] of [
      [shoulder, bend, 0.237],
      [bend, hand, 0.187],
    ]) {
      arm.line(a.clone().lerp(b, 0.363), a.clone().lerp(b, 0.539), r, reflector, 12, r * 0.954);
    }
    arm.line(hand.clone().lerp(bend, 0.21), hand, 0.179, 0x353734, 12, 0.14);
    glove(arm, hand, sign);
    if (wave) {
      signal = group(waist, ...shoulder.toArray());
      const bundle = arm.finish(signal, M.fabric);
      bundle.position.copy(shoulder).negate();
      const stripe = new Batch();
      stripe.line(hand.clone().lerp(bend, 0.24), hand.clone().lerp(bend, 0.131), 0.176, 0xf49335, 10, 0.169);
      for (let j = 0; j < 4; j++)
        stripe.oval(
          hand.x - 0.039 + j * 0.058,
          hand.y - 0.077,
          hand.z - 0.274,
          0.048,
          0.068,
          0.196 - 0.036 * Math.abs(j - 1),
          0xf89734,
          [-0.41, 0, 0],
        );
      stripe.finish(signal, M.fabric).position.copy(bundle.position);
    }
    grips.push(hand.clone().add(v(0, 0.057, -0.134)));
  }
  arms.finish(waist, M.fabric);
  const shade = new Batch();
  shade.plane(0, 0.037, 0, 3.7, 2.224, 0xffffff, [-HALF, 0, 0]);
  shade.finish(root, M.shade, false, false);
  function flag(angle) {
    if (signal) signal.rotation.x = angle;
  }
  function update(t, x, y, z, yaw = PI, walk = 0, bend = 0.32, phase = t * 7.1) {
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    waist.rotation.x = -bend - 0.025 * sin(t * 2.623);
    waist.position.y = 3.061 + 0.026 * sin(t * 2.623) + walk * 0.043 * cos(phase * 2);
    helmet.rotation.x = -0.112 - bend * 0.51;
    helmet.rotation.y = 0.094 * cos(t * 1.413);
    for (let { leg, shin, sign } of legs) {
      leg.rotation.x = 0.099 + sign * (0.161 + walk * 0.311 * sin(phase));
      leg.rotation.z = 0.066 * sign;
      shin.rotation.x = -0.162 - walk * Math.max(0, -sign * cos(phase)) * 0.52;
    }
    waist.updateWorldMatrix(true, false);
  }
  function grip(out, index = 0) {
    return out.copy(grips[index]).applyMatrix4(waist.matrixWorld);
  }
  return { root, waist, helmet, update, grip, flag };
}

// A rigid cylinder scales only along its axis. Used for telescoping arm
// sections, the lance, holding brackets and the jet of water.
export function link(parent, M, r0, r1, color, sides = 12) {
  const geo = new T.CylinderGeometry(r1, r0, 1, sides, 1);
  const col = new T.Color(color),
    colors = new Float32Array(geo.attributes.position.count * 3);
  for (let j = 0; j < colors.length; j += 3) {
    colors[j] = col.r;
    colors[j + 1] = col.g;
    colors[j + 2] = col.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  const m = mesh(parent, geo, M);
  const dir = v(),
    up = v(0, 1, 0);
  function set(a, b) {
    m.position.copy(a).lerp(b, 0.5);
    dir.copy(b).sub(a);
    m.scale.y = Math.max(0.001, dir.length());
    m.quaternion.setFromUnitVectors(up, dir.normalize());
    return m;
  }
  set.mesh = m;
  return set;
}

// Parallel transport keeps the corrugations stable as the flexible hose
// moves. Positions and normals share fixed GPU buffers throughout a shift.
export function tube(parent, M, r, color, n = 108, sides = 10, corrugated = false) {
  const geo = new T.BufferGeometry(),
    total = (n + 1) * sides;
  const p = new T.BufferAttribute(new Float32Array(total * 3), 3),
    norm = new T.BufferAttribute(new Float32Array(total * 3), 3);
  const col = new T.BufferAttribute(new Float32Array(total * 3), 3),
    indices = [];
  const base = new T.Color(color);
  for (let i = 0; i <= n; i++)
    for (let j = 0; j < sides; j++) {
      const k = i * sides + j,
        k1 = i * sides + ((j + 1) % sides);
      const fade = corrugated ? (i % 3 === 1 ? 0.296 : i % 3 === 0 ? 0.76 : 1) : 1;
      col.setXYZ(k, base.r * fade, base.g * fade, base.b * fade);
      if (i) indices.push(k - sides, k1 - sides, k, k1 - sides, k1, k);
    }
  geo.setIndex(indices);
  geo.setAttribute('position', p.setUsage(T.DynamicDrawUsage));
  geo.setAttribute('normal', norm.setUsage(T.DynamicDrawUsage));
  geo.setAttribute('color', col);
  const tube = mesh(parent, geo, M);
  tube.frustumCulled = false;
  const path = new T.CatmullRomCurve3(),
    a = v(),
    b = v(),
    dir = v(),
    bin = v(),
    N = v(),
    axis = v(),
    prev = v();
  const frame = new T.Quaternion();
  // The knuckle, elbow and nozzle are unequally spaced. Parameterizing
  // the coil by raw spline t stretches the middle ribs and bunches the
  // ends. Use a reusable chord table and feed hose from inside the cuff.
  const samples = 240,
    lengths = corrugated ? new Float64Array(samples + 1) : null;
  const pitch = 0.19 / 3;
  function draw(points) {
    path.points = points;
    let last = n,
      seg = 1,
      step = 0;
    if (corrugated) {
      path.getPoint(0, b);
      for (let i = 1; i <= samples; i++) {
        path.getPoint(i / samples, a);
        lengths[i] = lengths[i - 1] + a.distanceTo(b);
        b.copy(a);
      }
      const extent = lengths[samples];
      last = clamp(Math.ceil(extent / pitch), 3, n);
      step = Math.max(extent / n, pitch);
      geo.setDrawRange(0, last * sides * 6);
    }
    for (let i = 0; i <= last; i++) {
      let t = i / last;
      if (corrugated && i < last) {
        const d = i * step;
        while (seg < samples && lengths[seg] < d) seg++;
        t = (seg - 1 + (d - lengths[seg - 1]) / Math.max(1e-10, lengths[seg] - lengths[seg - 1])) / samples;
      }
      path.getPoint(t, a);
      path.getTangent(t, dir);
      if (i === 0) {
        N.set(0, 0, 1);
        if (Math.abs(N.dot(dir)) > 0.896) N.set(1, 0, 0);
        N.addScaledVector(dir, -dir.dot(N)).normalize();
      } else {
        frame.setFromUnitVectors(prev, dir);
        N.applyQuaternion(frame);
      }
      bin.crossVectors(dir, N).normalize();
      const rad = r * (corrugated && i % 3 === 1 ? 0.929 : 1);
      for (let j = 0; j < sides; j++) {
        const theta = (TAU * j) / sides,
          k = i * sides + j;
        axis.copy(N).multiplyScalar(cos(theta)).addScaledVector(bin, sin(theta));
        p.setXYZ(k, a.x + rad * axis.x, a.y + rad * axis.y, a.z + rad * axis.z);
        if (corrugated) axis.addScaledVector(dir, i % 3 === 0 ? 0.393 : i % 3 === 2 ? -0.381 : 0).normalize();
        norm.setXYZ(k, axis.x, axis.y, axis.z);
      }
      prev.copy(dir);
    }
    for (const attr of [p, norm]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, (last + 1) * sides * 3);
      attr.needsUpdate = true;
    }
  }
  draw.mesh = tube;
  return draw;
}
