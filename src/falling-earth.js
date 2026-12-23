// Spoil in the split shot is evaluated in absolute time. Five groups are
// emitted at the cutting edge, from the curled heel and at the dump. The
// ballistic paths are in feet. Clods just in front of the slice fall free.
import * as T from 'three';
import { v, PI, HALF, TAU, group, mesh, sin, cos, clamp, lerp, smoothstep, tint, Batch } from './geometry.js';
import { mkrng } from './simulation.js';
import { shot, excavation, crossing, pavementTime, dumpTime, touchTime } from './dig-shot.js';
import { floorAt } from './breakout.js';
const g = 32.174;
function mound(x, z) {
  const dx = (x - 8.151) / 2.254,
    dz = (z - 2.773) / 2.007;
  const r = Math.hypot(dx, dz);
  return Math.max(0, 1.761 * (1 - r ** 1.463) + 0.092 * sin(8 * x) + 0.077 * cos(11 * z + 3.689 * x));
}
function land(x, z, s) {
  if (z < excavation.lip - 0.065) return -12;
  if (x >= excavation.lo && x <= excavation.hi && z < excavation.far) return floorAt(x, z, s);
  return mound(x, z) * s.spill;
}

export function clods() {
  const r = mkrng(883),
    stones = [];
  const rnd = () => r() * 2 - 1;
  function add(group, t, px, py, pz, vx, vy, vz, rad, hue, flat = false) {
    const dims = v(
      1 + r() * 0.4,
      flat ? 0.471 + r() * 0.33 : 0.693 + r() * 0.441,
      0.731 + r() * 0.407,
    ).multiplyScalar(rad);
    const color = tint(hue, 0.53 + 0.587 * r());
    const axis = v(rnd(), rnd(), rnd()).normalize(),
      spin = (6 + 17 * r()) * (flat ? 0.725 : 1);
    let time = 0.25;
    for (let k = 0; k < 4; k++) {
      const h = land(px + vx * time, pz + vz * time, shot(t + time)) + dims.y * 0.373;
      time = Math.max(0.035, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (py - h)))) / g);
    }
    // Solve contact against the crown once. A clod already resting on
    // the surface cannot resume its original trajectory on leaving it.
    const crown = -crossing.d + crossing.r + rad * 0.47;
    const touch = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (py - crown)))) / g;
    const hit =
      touch >= 0 &&
      touch < time &&
      Math.abs(px + touch * vx - crossing.x) < crossing.r + rad &&
      pz + touch * vz > crossing.end;
    if (hit) time = touch;
    const endY = py + time * (vy - g * time * 0.5);
    const endX = px + time * vx,
      endZ = pz + time * vz;
    const free = endY < -6;
    const bounce = 0.112 * (g * time - vy);
    const settle = Math.max(0, (2 * bounce) / g);
    const life = free
      ? Math.min(1.027, time - 0.049)
      : time + (group === 'dump' ? 0.62 : 0.883) + 0.341 * r();
    stones.push({
      group,
      t,
      px,
      py,
      pz,
      vx,
      vy,
      vz,
      rad,
      axis,
      dims,
      color,
      spin,
      time,
      endX,
      endY,
      endZ,
      life,
      bounce,
      settle,
      persist: !hit && !free && (group === 'chip' || group === 'dump') && endY >= 0 && r() < 0.813,
    });
  }
  for (let i = 0; i < 93; i++) {
    const t = pavementTime - 0.064 + 0.337 * r() ** 2,
      rx = rnd(),
      s = rx > 0 ? 1 : -1;
    add(
      'chip',
      t,
      11.65 + rx * 0.953,
      -0.053 + r() * 0.151,
      -2.083 + rnd() * 0.3,
      s * (1.211 + r() * 5.973),
      2.221 + 9.65 * r(),
      -0.731 + rnd() * 2.711,
      0.038 + 0.138 * r() ** 2,
      i % 4 ? 0x423e37 : 0x986644,
      true,
    );
  }
  for (let [n, a, b, tag] of [
    [86, 3.53, 4.755, 'cut'],
    [58, 4.769, 5.691, 'shed'],
    [191, dumpTime - 0.054, 7.156, 'dump'],
    [59, 9.537, 10.589, 'fines'],
    [43, 11.062, 12.44, 'shed'],
  ]) {
    for (let j = 0; j < n; j++) {
      const t = lerp(a, b, r()),
        s = shot(t),
        dump = tag === 'dump',
        spare = tag === 'shed',
        dust = tag === 'fines';
      const rx = rnd(),
        sign = rx > 0 ? 1 : -1;
      const offset = spare ? 0.796 * sign + rx * 0.216 : rx * 0.896;
      const x = s.x + offset;
      const y = s.y + 0.11 + 0.41 * r();
      const z = s.z + (dump ? 0.321 : -0.211) + 0.19 * rnd();
      const speed = dump ? 2.971 : spare ? 1.48 : 2.284;
      const throwY = dump ? -0.219 - 2.97 * r() : spare ? s.vy * 0.41 : 2.4 * r();
      const hue = dump && r() < 0.143 ? 0x423d3c : r() < 0.071 ? 0x9e3d26 : 0x925c32;
      add(
        tag,
        t,
        x,
        y,
        z,
        rx * speed * 0.71 + rnd() * 1.53,
        throwY,
        rnd() * speed - (dump ? 0 : 1.533),
        0.023 + r() ** 1.41 * (dust ? 0.066 : dump ? 0.184 : 0.121),
        hue,
      );
    }
  }
  return stones;
}
export function arc(o, s, out) {
  const u = s.t - o.t;
  if (u < 0 || (u > o.life && !o.persist)) return 0;
  const a = Math.min(u, o.time),
    b = clamp(u - o.time, 0, o.settle);
  const x = o.px + o.vx * (a + 0.26 * b),
    z = o.pz + o.vz * (a + 0.26 * b);
  let y = o.py + a * (o.vy - 0.5 * g * a) + b * (o.bounce - b * g * 0.5);
  if (u >= o.time && o.persist) y = Math.max(y, land(x, z, s) + o.rad * 0.181);
  if (
    s.floor > 0.482 &&
    u > o.time &&
    o.group === 'chip' &&
    x > excavation.lo &&
    x < excavation.hi &&
    z <= excavation.far
  )
    return 0;

  out.set(x, y, z);
  return o.persist ? 1 : 1 - smoothstep(u, o.life * 0.67, o.life);
}
function pile(root, M) {
  const b = new Batch(),
    r = mkrng(363);
  const at = (a, f) => {
    const x = 8.151 + 2.217 * f * cos(a),
      z = 2.773 + 2.11 * f * sin(a);
    return v(x, mound(x, z) - 0.164, z);
  };
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n,
      q = ((i + 1) * TAU) / n;
    for (let j = 0; j < 9; j++) {
      const u = j / 9 + 0.0001,
        w = (j + 1) / 9;
      b.face(at(a, u), at(q, u), at(q, w), at(a, w), tint(0x875a38, 0.59 + 0.362 * r()), [
        i / 11,
        j / 13,
        (i + 1) / 11,
        (j + 1) / 13,
      ]);
    }
  }
  for (let i = 0; i < 203; i++) {
    const p = at(TAU * r(), r() ** 0.72),
      size = 0.088 + 0.229 * r();
    const slab = r() > 0.72;
    b.rock(
      p.x,
      p.y,
      p.z,
      size * 1.22,
      size * (slab ? 0.47 : 0.875),
      size,
      tint(slab ? 0x413d3b : 0x986844, 0.49 + r() * 0.674),
      [r(), r(), r()],
      i % 4 ? 0 : 1,
    );
  }
  const m = b.finish(root, M.earth, true, true);
  return (s) => {
    m.visible = s.spill > 0.001;
    m.scale.y = 0.019 + 0.981 * s.spill;
  };
}

export function earthfall(root, M) {
  const stones = clods(),
    ground = pile(root, M);
  const body = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    M.chips || new T.MeshStandardMaterial({ roughness: 0.94 }),
    stones.length,
  );
  body.castShadow = body.receiveShadow = true;
  root.add(body);
  body.frustumCulled = false;
  const pos = v(),
    scale = v(),
    quat = new T.Quaternion(),
    mat = new T.Matrix4();
  body.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return (s) => {
    ground(s);
    let count = 0;
    for (const o of stones) {
      const amount = arc(o, s, pos);
      if (!amount) continue;
      const age = s.t - o.t;
      const rot = Math.min(age, o.time) + 0.39 * clamp(age - o.time, 0, o.settle);
      quat.setFromAxisAngle(o.axis, o.spin * rot);
      scale.copy(o.dims).multiplyScalar(amount);
      mat.compose(pos, quat, scale);
      body.setMatrixAt(count, mat);
      body.setColorAt(count++, o.color);
    }
    body.count = count;
    if (count) {
      body.instanceMatrix.needsUpdate = true;
      body.instanceColor.needsUpdate = true;
    }
  };
}

// Modest, heavy mist hangs near the damp cut. Each patch moves and
// expands independently. The ground and bucket occlude the back half.
export function suspended(root, M) {
  const seed = mkrng(1863),
    alpha = [],
    field = [],
    wind = [],
    vertices = [],
    uv = [],
    idx = [];
  let n = 0;
  for (let [at, duration, count, px, py, pz, width, speed, lift, opacity] of [
    [pavementTime - 0.076, 0.406, 27, 11.674, -0.11, -2.301, 1.364, 2.44, 1.391, 0.193],
    [3.556, 1.783, 29, 11.597, -0.374, -2.141, 1.198, 1.518, 1.138, 0.123],
    [dumpTime + 0.29, 0.526, 32, 8.041, 0.69, 2.214, 1.006, 1.78, 1.659, 0.162],
    [9.737, 0.729, 23, 11.559, -2.141, -2.519, 0.643, 0.886, 0.728, 0.107],
    [11.623, 0.602, 19, 11.679, -0.927, -2.493, 0.977, 1.156, 1.271, 0.091],
  ]) {
    for (let j = 0; j < count; j++) {
      const q = seed() * 2 - 1,
        z = pz + seed() * 1.267 - 0.757;
      const x = px + q * width,
        y = py + seed() * 0.397;
      const start = at + seed() * duration,
        life = 0.65 + 0.994 * seed();
      const vx = q * speed + 0.137,
        vy = (0.633 + seed() * 0.639) * lift,
        vz = 0.951 * (seed() - 0.84);
      const r = 1.063 + 1.742 * seed();
      const shade = seed(),
        k = n * 4;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        vertices.push(x, y, z);
        uv.push(u, v);
        alpha.push(opacity, shade);
        field.push(start, life, r);
        wind.push(vx, vy, vz);
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      n++;
    }
  }
  const b = new T.BufferGeometry();
  for (let [attr, data, d] of [
    ['position', vertices, 3],
    ['uv', uv, 2],
    ['light', alpha, 2],
    ['clock', field, 3],
    ['drift', wind, 3],
  ])
    b.setAttribute(attr, new T.Float32BufferAttribute(data, d));
  b.setIndex(idx);
  const m = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, dust: { value: M.earth.map } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      attribute vec2 light;
      attribute vec3 clock,drift;
      varying vec2 cloud,noiseUV;
      varying float opacity;
      void main(){
        float a=clamp((time-clock.x)/clock.y,0.,1.);
        opacity=light.x*smoothstep(.0,.145,a)*(1.-smoothstep(.13,.987,a));
        vec3 p=position+drift*(a-a*a*.392)*clock.y;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float size=clock.z*(.234+sqrt(a)*.883);
        mv.xy+=(uv-.5)*vec2(1.,.836)*size;
        cloud=uv*2.-1.;
        noiseUV=uv*.41+vec2(light.y*2.76,-a*.161);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D dust;
      varying vec2 cloud,noiseUV;
      varying float opacity;
      void main(){
        float a=opacity*(1.-smoothstep(.0,.939,dot(cloud,cloud)));
        if(a<.002)discard;
        float n=texture2D(dust,noiseUV,-.271).g;
        vec3 c=mix(vec3(.159,.085,.049),vec3(.572,.384,.241),n);
        gl_FragColor=vec4(c,a*smoothstep(.103,.637,n));
        #include <colorspace_fragment>
      }
    `,
  });
  const fog = mesh(root, b, m, false, false);
  fog.renderOrder = 3;
  return (t) => {
    m.uniforms.time.value = t;
  };
}
