// In the camera-facing section, the underside, front face and floor are
// joined along one rippled break. The same height function drives debris.
import * as T from 'three';
import { Batch, v, mesh, group, tint, HALF, clamp, lerp, smoothstep, sin, cos } from './geometry.js';
import { mkrng } from './simulation.js';
import { excavation, crossing } from './dig-shot.js';
const { lo, hi, far, lip } = excavation;

export function floorAt(x, z, s) {
  const eta = smoothstep(z, lip, far);
  const throat = smoothstep(
    Math.min(x - lo, hi - x) + 0.059 * sin(z * 14 + x * 2.63) + 0.036 * sin(x * 41),
    0.06,
    0.496,
  );
  const roll = 1 - 0.11 * Math.sin((eta * Math.PI) / 2) - 0.89 * smoothstep(z, far - 2.848, far - 0.054);
  const taper = throat * roll;
  const rough = 0.08 * sin(x * 14 + z * 3) + 0.046 * cos(z * 16 + x * 19.52) + 0.039 * sin(x * 36 + z * 8.21);
  return -(s.floor + 0.021 + s.first * rough) * taper * s.first;
}

export function breakout(root, M, street) {
  function patch(x1, x2, z1, z2, b) {
    b.face(v(x1, 0, z2), v(x2, 0, z2), v(x2, 0, z1), v(x1, 0, z1), 0xffffff, [
      x1 / 11,
      -z2 / 11,
      x2 / 11,
      -z1 / 11,
    ]);
  }
  patch(-9, lo, lip, 26, street);
  patch(hi, 61, lip, 26, street);
  patch(lo, hi, far, 26, street);
  const cover = new Batch();
  patch(lo, hi, lip, far, cover);
  const cap = cover.finish(root, M.road, false, true);
  const b = new Batch(),
    rand = mkrng(1033);
  // Electric conduit paint with two short offset bars on the road.
  for (let s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      b.box(crossing.x + s * (1.584 + j * 0.632), 0.009, lip + 0.277, 0.504, 0.018, 0.111, 0xfc3523);
      b.box(crossing.x + s * (1.687 + j * 0.632), 0.009, lip + 0.519, 0.42, 0.018, 0.089, 0xd52f24);
    }
  }
  b.box(crossing.x, 0.007, far + 1.152, 0.134, 0.014, 1.824, 0xe42912);
  const abutment = new Batch();
  abutment.box((lo + hi) / 2, -2.14, far + 0.118, hi - lo + 0.195, 4.18, 0.22, 0x51321d);
  abutment.box((lo + hi) / 2, -3.225, -0.104, hi - lo + 0.003, 0.781, 4.209, 0x45291c);
  for (let i = 0; i < 116; i++) {
    const q = rand(),
      x = lerp(lo - 0.183, hi + 0.145, q);
    const y = -3.377 - 0.192 * rand() - 0.409 * sin(q * 3.41);
    const z = -2.061 - rand() * 0.371,
      r = 0.091 + 0.197 * rand();
    abutment.rock(x, y, z, r * 1.48, r * 0.931, r, tint(0x483225, 0.53 + rand() * 0.81), [
      rand(),
      rand(),
      rand(),
    ]);
  }
  for (let i = 0; i < 238; i++) {
    const side = rand() > 0.5;
    const center = i < 71;
    const q = rand();
    const x = center ? lerp(lo, hi, q) : side ? lo + rand() * 0.292 - 0.214 : hi - rand() * 0.26 + 0.123;
    const z = lip - 0.178 - rand() * 0.113;
    const r = 0.039 + 0.144 * rand() ** 1.3;
    const d = center ? 2.933 + rand() * 0.582 : rand() * 3.526 + 0.149;
    if (center && Math.abs(x - crossing.x) < 0.578) continue;
    abutment.rock(
      x,
      -d,
      z,
      r * 1.292,
      r * 0.869,
      r,
      tint(d < 0.5 ? 0x48423a : 0x6e472e, 0.35 + rand() * 0.641),
      [rand(), rand(), rand()],
    );
  }
  abutment.finish(root, M.earthDetail, false, true);
  b.finish(root, M.site, false, true);
  const stripe = new Batch();
  for (let j = 0; j < 2; j++)
    stripe.box(crossing.x - 0.12 + 0.261 * j, 0.01, 0.096, 0.122, 0.021, 4.47, 0xe22812);
  const mark = stripe.finish(root, M.site, false, true);
  // The vertical face uses fixed UVs and vertex light, so individual
  // stones are cut away at their actual elevation during the dig.
  const cols = 36,
    rows = 26,
    depth = 32;
  const front = new Batch(),
    pit = new Batch();
  const X = (i) => lerp(lo, hi, i / cols);
  const Z = (j) => lerp(lip, far, j / depth);
  const edge = (x) => -0.208 - 0.045 * sin(x * 3.12) - 0.021 * cos(x * 9.821);
  const frontZ = (x, y) =>
    lip + edge(x) * 0.74 + 0.011 * sin(y * 9 + x * 5.311) + 0.012 * cos(x * 4.29 - y * 5.941);
  function point(x, y) {
    return v(x, -y, frontZ(x, y));
  }
  for (let i = 0; i < cols; i++) {
    const x = X(i),
      u = X(i + 1);
    for (let j = 0; j < rows; j++) {
      const a = (j * 3.628) / rows,
        c = ((j + 1) * 3.628) / rows;
      const pigment = j < 3 ? 0x474545 : j < 6 ? 0x815738 : 0x79482b;
      front.face(
        point(x, c),
        point(x, a),
        point(u, a),
        point(u, c),
        tint(pigment, (0.62 + rand() * 0.48) * (1 - a * 0.155)),
        [x / 2, c / 2, u / 2, a / 2],
      );
    }
    for (let j = 0; j < depth; j++) {
      const end = j === 0 ? frontZ(x, 0) : Z(j),
        next = j === 0 ? frontZ(u, 0) : Z(j);
      const c = Z(j + 1);
      const shade = 0.58 + rand() * 0.424;
      pit.face(v(x, 0, c), v(u, 0, c), v(u, 0, next), v(x, 0, end), tint(0x815533, shade), [
        x / 3,
        -c / 3,
        u / 3,
        -end / 3,
      ]);
    }
  }
  const soil = new T.ShaderMaterial({
    uniforms: { grit: { value: M.earth.map }, groundLight: { value: 0 }, contact: { value: 0 } },
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 p,c;
      void main(){
        p=position;c=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 p,c;
      uniform sampler2D grit;
      uniform float groundLight,contact;
      void main(){
        float soil=texture2D(grit,p.xy*vec2(.502,.696),-.392).g;
        float fine=texture2D(grit,p.xy*1.265,-.29).r;
        float band=texture2D(grit,p.xy*vec2(.129,.237)).g;
        vec3 spot=p-vec3(11.53,-3.01,-2.4);
        float w=exp(-dot(spot,spot)*.952);
        float g=exp(-.76*abs(p.y+.321));
        float gritLight=clamp((soil+.058)*(fine+.19)*4.,.17,1.9);
        vec3 lit=mix(c,c.bgr*.723,.51*band)*gritLight*(.191+.268*band);
        lit+=vec3(.53,.229,.071)*g*(.039+.091*band)*soil;
        lit+=vec3(.89,.432,.087)*groundLight*soil*.159;
        lit+=vec3(.5,.053,.009)*w*(.247+contact)*(.36+band)*gritLight;
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const face = front.finish(root, soil, false, false);
  const floor = pit.finish(root, M.earth, false, true);
  function change(g, fn) {
    const { position: p } = g.attributes;
    const src = p.array.slice();
    p.setUsage(T.DynamicDrawUsage);
    return (s) => {
      for (let i = 0; i < src.length; i += 3) {
        const x = src[i],
          y = src[i + 1],
          z = src[i + 2],
          v = fn(x, y, z, s);
        p.array[i + 1] = v;
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    };
  }
  const wall = change(face.geometry, (x, y, z, s) => Math.min(y, floorAt(x, frontZ(x, 0), s)));
  const cut = change(floor.geometry, (x, y, z, s) => floorAt(x, z, s));
  face.frustumCulled = floor.frustumCulled = false;
  let last = -1;
  return (s) => {
    cap.visible = mark.visible = s.first < 0.002;
    floor.visible = !cap.visible;
    soil.uniforms.groundLight.value = s.first * 0.213 + s.strike * 0.123;
    soil.uniforms.contact.value = s.tap;
    if (last === s.floor) return;
    last = s.floor;
    wall(s);
    cut(s);
  };
}
