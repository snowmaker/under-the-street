import * as T from 'three';
import { Batch, mesh, v, rgb, tint, HALF } from './geometry.js';

// A single dynamic-facing plane batch carries the spill of small street
// fixtures into the haze, keeping the lamps occluded by real geometry.
export function hazeLights(parent, lights, F) {
  if (!lights.length) return () => {};
  const pos = [],
    uv = [],
    col = [],
    param = [],
    indices = [];
  let i = 0;
  for (const lamp of lights) {
    const { x, y, z, size, color } = lamp,
      c = rgb(color);
    const power = lamp.strength ?? 0.83;
    for (let [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(x, y, z);
      uv.push(u, v);
      col.push(c.r, c.g, c.b);
      param.push(size, power);
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    i += 4;
  }
  const geometry = new T.BufferGeometry();
  for (let [name, data, d] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['tint', col, 3],
    ['lamp', param, 2],
  ]) {
    geometry.setAttribute(name, new T.Float32BufferAttribute(data, d));
  }
  geometry.setIndex(indices);
  const material = new T.ShaderMaterial({
    uniforms: { fogD: { value: F.haze }, time: { value: 0 } },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 tint;
      attribute vec2 lamp;
      uniform float time;
      uniform float fogD;
      varying vec2 vUv; varying vec3 vColor; varying float intensity;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float distanceFog=mv.z*fogD;
        float pulse=.989+.011*sin(time*1.317+3.47*position.x);
        intensity=lamp.y*pulse*exp(-distanceFog*distanceFog*.754);
        // Push a halo toward the lens along the view ray. A straight
        // Z offset slides the glow off the lamp at the edges of the frame.
        mv.xyz*=1.-min(.244,.121*lamp.x/max(.1,-mv.z));
        mv.xy+=(uv-.5)*lamp.x;
        gl_Position=projectionMatrix*mv;
        vUv=uv-.5;vColor=tint;
      }
    `,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vColor; varying float intensity;
      void main(){
        float r=length(vUv)*2.;
        float halo=.36*exp(-r*r*6.1)+.59*exp(-r*r*47.);
        float bar=exp(-abs(vUv.y)*126.)*exp(-abs(vUv.x)*7.3);
        float alpha=intensity*(halo+.128*bar)*(1.-smoothstep(.77,1.,r));
        gl_FragColor=vec4(vColor,alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const obj = mesh(parent, geometry, material, false, false);
  obj.renderOrder = 4;
  obj.frustumCulled = false;
  return (t) => {
    material.uniforms.time.value = t;
  };
}

// Radial pools on the road for distant streetlamps and shop windows. These
// follow the road grade, including on the far side of an intersection.
function lampPools(g, M, F, lamps, height) {
  const b = new Batch();
  const pool = (x, z, rw, rh, c) => {
    const rows = Math.ceil(rh / 8);
    for (let i = 0; i < rows; i++) {
      const a = i / rows,
        d = (i + 1) / rows;
      const z1 = z + (a - 0.5) * rh,
        z2 = z + (d - 0.5) * rh;
      const y1 = height(z1) + 0.084,
        y2 = height(z2) + 0.084;
      b.face(
        v(x - rw * 0.5, y2, z2),
        v(x + rw * 0.5, y2, z2),
        v(x + rw * 0.5, y1, z1),
        v(x - rw * 0.5, y1, z1),
        c,
        [0, 1 - d, 1, 1 - a],
      );
    }
  };
  for (const p of lamps) {
    if (p.size < 5 || Math.abs(p.z) < 12 || Math.abs(p.z) > 300) continue;
    if (p.strength === 0) pool(p.x, p.z, 3.946, 9.412, tint(p.color, 0.674));
    else pool(p.x, p.z, p.size * 5.16, p.size * 6.129, tint(p.color, F.dark ? 0.54 : 0.24));
  }
  const mat = new T.MeshBasicMaterial({
    map: M.shade.map,
    vertexColors: true,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: F.dark ? 0.255 : 0.124,
    depthWrite: false,
  });
  b.finish(g, mat, false, false);
}

export function nightBlock(parent, M, F, height, sign, lamps, accents) {
  if (!F.dark && !F.rain && !F.dusk && !F.hill && !F.fog) return () => {};
  const g = parent;
  const street = lamps.slice();
  if (F.key === 'chinatown') {
    for (let side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const z = sign * (12.11 + i * 24.74);
        street.push({
          x: 26 + side * 24.27,
          y: height(z) + 4.67,
          z,
          size: 6.182,
          color: i % 3 === 0 ? 0xff7952 : 0xffbc6d,
          strength: 0.339,
        });
      }
  }
  // Headlights make separate soft patches in the next few feet of lane.
  for (const l of accents)
    if (l.color === 0xffda98) street.push({ ...l, y: 0.086, z: l.z - sign * 2.84, size: 5.1, strength: 0 });
  lampPools(g, M, F, street, height);
  const glows = [...street.filter((l) => l.strength !== 0), ...accents];
  const heads =
    sign === -1
      ? [[F.hv ? 36.34 : 37.74, 8.52, -18.918]]
      : [
          [39.649, 8.812, 11.893],
          [5.819, 8.26, 7.812],
        ];
  if (!F.hero)
    for (let [x, y, z] of heads)
      glows.push({
        x,
        y: y + 0.52,
        z,
        size: F.fog ? 9.744 : 8.81,
        color: 0xffd593,
        strength: F.fog ? 0.653 : 0.97,
      });
  const tick = hazeLights(g, glows, F);
  return tick;
}

// Full 3D lights cover the active trench and the back of the bucket. Their
// finite range keeps the cool sky separate from the warm working pool.
export function taskLights(parent, F) {
  if (!F.dark && !F.rain && !F.dusk && !F.hill && !F.fog) return;
  const key = F.dark ? 1 : F.rain ? 0.643 : 0.315;
  const flood = new T.SpotLight(0xffbf7a, 1094 * key, 45, 1.019, 0.754, 2);
  flood.position.set(24.62, 12.46, 8.917);
  flood.target.position.set(26.961, -2.841, 0.229);
  if (F.dark || F.dusk) {
    flood.castShadow = true;
    flood.shadow.mapSize.set(1024, 1024);
    flood.shadow.camera.near = 1.1;
    flood.shadow.focus = 0.91;
    flood.shadow.bias = -0.00024;
    flood.shadow.normalBias = 0.021;
    flood.shadow.intensity = 0.588;
  }
  const rim = new T.PointLight(0xffb567, 183 * key, 32, 2);
  rim.position.set(F.hv ? 35.87 : 37.19, 8.831, -17.686);
  parent.add(flood, flood.target, rim);
}
