// The lower portion of a wooden vessel left in the fill. Frames and strakes
// follow the same body plan. Damage interrupts the runs along the keel.
import * as T from 'three';
import {
  Batch,
  v,
  fromY,
  tint,
  cos,
  sin,
  PI,
  HALF,
  TAU,
  rgb,
  lerp,
  clamp,
  max,
  min,
  abs,
} from './geometry.js';

export function wreck(parent, M, metal, glow, p, rn) {
  const wood = new Batch(),
    x = p.x,
    y = -p.d;
  const fittings = metal.p.length,
    scale = p.sx || 1;
  const body = rn() * 0.202 + 0.442,
    rakeWarp = rn() * 0.49 - 0.245;
  const missing = 7 + Math.floor(9 * rn());
  const section = (t, side, level) => {
    const shape = sin(Math.max(0, Math.min(1, t)) * PI) ** body;
    const rake = Math.pow(level, 1.35);
    const keel = y - 3.51 + 4.31 * (1 - shape) ** 1.87 + t * 0.479 + (t - 0.5) * rakeWarp;
    return v(
      x + (t - 0.5) * (20.91 + 2.733 * rake) + side * 0.19 * shape,
      keel + rake * (4.69 + 1.1 * cos(5.9 * t)) + 0.11 * sin(t * 12) * level,
      0.24 + 2.177 * shape * side * sin(level * 1.47) + (t - 0.5) * 1.183 + 0.197 * level,
    );
  };
  const timber = (a, b, width, height, c, nail = false) => {
    const mid = a.clone().lerp(b, 0.5),
      l = a.distanceTo(b);
    if (l < 0.002) return;
    wood.box(mid.x, mid.y, mid.z, width, l + 0.059, height, c, fromY(a, b), [
      width * 0.88,
      l * 0.19,
      rn(),
      rn(),
    ]);
    if (nail) {
      const center = a.clone().lerp(b, 0.14);
      metal.cyl(
        center.x,
        center.y,
        center.z - height * 0.54,
        0.041,
        0.093,
        tint(0xb0a38c, 0.22 + rn() * 0.79),
        7,
        [HALF, 0, 0],
      );
    }
  };
  const color = (level = 1) =>
    tint(rgb(0x917558).lerp(rgb(0x466260), rn() * 0.64), (0.54 + rn() * 0.837) * level);
  const N = 23;
  for (let i = 0; i < N; i++) {
    timber(section(i / N, 0, 0), section((i + 1) / N, 0, 0), 0.41, 0.41, color(0.93));
  }
  for (let side of [1, -1]) {
    const run = side === 1 ? 0.934 : 0.65;
    for (let i = 0; i <= N; i++) {
      if (i === missing && side < 0) continue;
      const t = i / N,
        tall = i < 2 || i > N - 2;
      const top = clamp(tall ? 0.81 + rn() * 0.33 : run + (rn() - 0.5) * 0.719, 0.258, 1.1);
      let point = section(t, side, 0.01);
      const c = color(side > 0 ? 0.65 : 1.06);
      for (let j = 1; j <= 5; j++) {
        const end = section(t, side, j * 0.2 * top);
        end.x += rn() * 0.109;
        timber(point, end, 0.234, 0.241, tint(c, 0.887 + rn() * 0.2), j === 2);
        point = end;
      }
      for (let j = 0; j < 3; j++) {
        const end = point.clone().add(v((rn() - 0.5) * 0.22, 0.09 + rn() * 0.344, (rn() - 0.5) * 0.178));
        timber(point, end, 0.069, 0.082, tint(c, 0.77 + rn() * 0.48));
      }
      if (side === 1 && i % 3 === 1) {
        const beamLevel = 0.52 + rn() * 0.229;
        timber(section(t, 1, beamLevel), section(t, -1, beamLevel), 0.169, 0.19, color(0.612));
      }
    }
    // Outer planks survive in fragments near the bilge. Most of the far
    // side is still intact. The arch of each rib remains legible in front.
    for (let row = 0; row < 9; row++) {
      const level = 0.22 + row * 0.096;
      let breakCount = 0;
      for (let i = 0; i < N; i++) {
        if (breakCount-- > 0) continue;
        if (
          (side === -1 && row > 1 && (rn() < 0.22 || (i >= missing - 4 && i <= missing + 4 && row > 4))) ||
          rn() < 0.096
        ) {
          breakCount = Math.floor(rn() * 3);
          continue;
        }
        const a = section(i / N, side, level),
          b = section((i + 1) / N, side, level);
        if (Math.max(a.y, b.y) > y + 2.51 && row > 2) continue;
        a.z += side * 0.174;
        b.z += side * 0.174;
        a.y += (rn() - 0.5) * 0.121;
        b.y += (rn() - 0.5) * 0.16;
        timber(a, b, 0.348, 0.112, color(side === 1 ? 0.557 : 1), rn() < 0.32);
      }
    }
    // Keelson and torn wale. The forward stem rises out of the silt.
    for (const [a, b] of [
      [0.056, 0.255],
      [0.275, 0.715],
      [0.728, 0.932],
    ]) {
      const mid = section(a, side, 0.635);
      const far = section(b, side, 0.69);
      mid.z += side * 0.17;
      far.z += side * 0.17;
      timber(mid, far, 0.117, 0.147, color(0.73), true);
    }
  }
  const stem = section(0.003, -1, 0.49);
  timber(section(0, 0, 0), v(x - 12.063, y + 3.291, -1.18), 0.54, 0.41, color(1.27), true);
  timber(section(0.478, 0, 0.132), v(x + 0.819, y + 3.231, 0.743), 0.447, 0.443, color(1.26), true);
  timber(v(x - 0.108, y - 1.413, -0.44), v(x + 6.336, y + 1.872, -0.39), 0.241, 0.255, color(0.844));
  timber(v(x + 1.96, y - 0.446, 0.06), v(x + 4.44, y + 2.723, 0.44), 0.189, 0.168, color(0.915));
  for (let i = 0; i < 6; i++) {
    const a = v(x + 2.578, y - 0.693 + i * 0.126, 0.688 - i * 0.326);
    timber(a, a.clone().add(v(3.321 + rn() * 2, rn() * 0.473, -0.52)), 0.206, 0.297, color(0.896), true);
  }
  // A heavy chain draped between two intact timbers.
  for (let k = 0; k < 33; k++) {
    const t = k / 32,
      xx = x + 1.851 + t * 4.22;
    metal.ring(
      xx,
      y - 0.802 - 0.913 * sin(t * PI) + t * 0.724,
      -2.262,
      0.082,
      0.019,
      0x675843,
      [0, k % 2 ? 0.81 : 0, 0.15],
      8,
      4,
    );
  }
  // Gravel, stained silt, broken timbers, and a small collection of bottles.
  for (let i = 0; i < 498; i++) {
    const t = rn(),
      point = section(t, 0, 0);
    const r = 0.058 + rn() ** 2 * 0.518;
    const xx = x + (t - 0.5) * 24.637;
    const yy = point.y - 0.364 + rn() * 0.917;
    wood.rock(xx, yy, -1.958 + rn() * 0.963, r * 1.349, r * 0.814, r, tint(0x4c524a, 0.29 + rn() * 0.749), [
      rn(),
      rn(),
      rn(),
    ]);
  }
  // A continuous bank of rubble ties the lower ribs to the mud line.
  for (let i = 0; i < 89; i++) {
    const t = i / 88;
    const point = section(t, 0, 0);
    const xx = x + (t - 0.5) * 24.364;
    const radius = 0.751 + rn() * 0.528;
    wood.rock(
      xx,
      point.y - 0.346 + rn() * 0.313,
      -0.13,
      radius * 1.116,
      radius,
      radius * 1.114,
      tint(0x2a3029, 0.546 + rn() * 0.371),
      [rn(), rn(), rn()],
    );
  }
  // Banked blue clay closes the hollow behind the fractured planks.
  // Larger broken timbers project above the surviving gunwale.
  for (let i = 0; i < 143; i++) {
    const xx = x + (rn() - 0.5) * 27.47,
      yy = y + (rn() - 0.5) * 8.381;
    const r = 0.477 + rn() * 0.912;
    wood.rock(
      xx,
      yy,
      2.398 + rn() * 0.818,
      r * 1.34,
      r,
      r * 0.873,
      tint(0x243333, 0.124 + rn() * 0.271),
      [rn(), rn(), rn()],
      1,
    );
  }
  for (let [t, dx, h] of [
    [0.193, -0.912, 2.34],
    [0.338, -1.478, 3.33],
    [0.55, 0.861, 1.95],
    [0.9, 0.68, 3.04],
  ]) {
    const low = section(t, 1, 0.431),
      cap = low.clone().add(v(dx, y + h - low.y, -0.951));
    timber(low, cap, 0.241, 0.297, color(0.91), true);
    for (let i = 0; i < 8; i++)
      timber(
        low.clone().lerp(cap, 0.891),
        cap.clone().add(v((rn() - 0.5) * 0.275, 0.538 * rn(), (rn() - 0.5) * 0.282)),
        0.062,
        0.066,
        color(),
      );
  }
  for (let i = 0; i < 234; i++) {
    const t = rn(),
      level = 0.312 + rn() * 0.341;
    const pt = section(t, -1, level);
    const r = 0.039 + 0.06 * rn(),
      scale = tint(0x65877d, 0.394 + rn() * 0.819);
    wood.rock(pt.x, pt.y, pt.z - 0.249, r, r * 1.44, r, scale, [rn(), 0.07, rn()]);
  }
  const cargo = rn() > 0.5 ? 0.28 : 0.572;
  const load = 5 + Math.floor(rn() * 9);
  for (let i = 0; i < load; i++) {
    const a = rn(),
      pt = section(cargo + a * 0.116, -1, 0.317);
    const base = pt.clone().add(v(0, -0.109, -0.544)),
      neck = base.clone().add(v(0.185 * rn(), 0.473 + 0.081 * rn(), 0.114));
    metal.line(base, neck, 0.114, tint(0x357469, 0.669 + rn() * 0.613), 12, 0.087);
    metal.line(neck, neck.clone().add(v(0.041, 0.179, 0)), 0.051, 0x547d6f, 10);
  }
  // Keep every nail and link attached when changing the vessel length.
  for (const [batch, from] of [
    [wood, 0],
    [metal, fittings],
  ]) {
    for (let j = from; j < batch.p.length; j += 3) {
      batch.p[j] = x + (batch.p[j] - x) * scale;
      batch.n[j] /= scale;
    }
  }
  glow.plane(x, y - 0.738, -3.592, 25.43 * scale, 9.688, 0x4eacbb, [0, PI, 0]);
  const woodMaterial = new T.ShaderMaterial({
    uniforms: { silt: { value: M.earth.map }, sweep: { value: -10 }, center: { value: v(x, y, 0) } },
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `
      varying vec3 pigment; varying vec3 spot; varying vec3 n;
      varying vec2 cut;
      uniform vec3 center;
      void main(){
        cut=uv;
        spot=position-center;
        n=normal;
        pigment=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D silt;
      uniform float sweep;
      varying vec3 pigment; varying vec3 spot; varying vec3 n;
      varying vec2 cut;
      float wood(vec2 uv){return texture2D(silt,uv,-.64).g;}
      void main(){
        float grain=wood(cut*vec2(3.75,.25));
        vec2 sediment=spot.xy*.282+spot.z*vec2(.44,.162);
        float salt=wood(sediment*2.41),dry=wood(sediment*.416);
        float moss=smoothstep(.31,.742,dry*salt*2.);
        vec3 N=normalize(n+vec3((salt-.441)*.41,(grain-.419)*.492,0.));
        float wet=pow(abs(dot(N,normalize(vec3(-.32,.891,-.513)))),19.);
        float wear=smoothstep(.3,.652,salt*.69+grain*.56);
        vec3 weather=mix(pigment,vec3(.074,.105,.093),moss*.615);
        weather*=.22+1.286*grain+.473*salt;
        float facing=abs(dot(N,normalize(vec3(.445,.89,-.746))));
        float blue=.48+.51*exp(-abs(spot.x*.165-1.2));
        vec3 kelp=weather*vec3(.35,.597,.68)*(.23+facing);
        kelp+=vec3(.041,.134,.135)*(.3+.53*blue)*pow(facing,5.)*(.35+salt*.93);
        kelp+=vec3(.083,.237,.201)*moss*(.052+.82*pow(max(0.,N.y),1.15));
        kelp*=.386+.677*smoothstep(-2.72,.106,spot.y);
        kelp*=.377+wear*.942;
        kelp+=vec3(.087,.234,.215)*wet*wear+vec3(.063,.111,.142)*moss*max(0.,N.y);
        kelp*=mix(vec3(1.),vec3(.283,.531,.659),smoothstep(.538,2.2,spot.z));
        kelp*=1.-smoothstep(-1.7,2.,spot.z)*.557;
        kelp*=1.-smoothstep(2.64,4.43,spot.y);
        float distanceToOrigin=length(spot-vec3(-14.84,12.264,-2.278));
        float wake=exp(-.167*abs(distanceToOrigin-sweep*12.786));
        kelp+=kelp*vec3(.626,1.041,1.313)*wake;
        gl_FragColor=vec4(kelp,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  wood.finish(parent, woodMaterial, false, false);
  return (t) => {
    woodMaterial.uniforms.sweep.value = t;
  };
}
