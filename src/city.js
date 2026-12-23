import { ridge } from './ridge.js';
import { downtownFront, shopArt } from './storefronts.js';
import { hillCar } from './cablecar.js';
import { railSection, blueHour } from './hillside.js';
import { yardAtlas, shopFront, shipyard } from './shipyard.js';
import { downpour } from './downpour.js';
import { officeFront, skyline } from './towers.js';
import { marketArt, marketFront, lanterns } from './market.js';
import { nightBlock, taskLights } from './illumination.js';
import { furniture } from './furniture.js';
import { traffic } from './traffic.js';
import { workZone } from './site.js';
import { planting, plantingKit } from './planting.js';
import * as T from 'three';
import {
  disposeTree,
  v,
  Batch,
  tint,
  rgb,
  PI,
  HALF,
  TAU,
  group,
  mesh,
  clamp,
  lerp,
  sin,
  cos,
  max,
  min,
  smoothstep,
} from './geometry.js';
import { mkrng } from './simulation.js';
import { facadeKit } from './facades.js';
import { makeAtlas, tile } from './streetsigns.js';
import { forecast, atmosphere, setLight } from './daylight.js';

const X0 = 26;
export const LEFT = 5.11,
  RIGHT = 46.89;
export const apron = 26;
const lotWidth = 24.66;
const hillProfile = {
  mission: [-0.034, 0.124],
  sunset: [0.016, 0.053],
  sunsetfog: [0.012, 0.064],
  fidi: [0.02, 0.055],
  chinatown: [0.021, 0.102],
  dogpatch: [0.006, 0.016],
  russian: [-0.177, -0.118],
};
export function streetProfile(key) {
  const [first, last] = hillProfile[key] || hillProfile.mission;
  return (z) => {
    const a = max(0, Math.abs(z) - apron);
    const u = max(0, a - 84);
    const s = min(u, 54);
    return first * a + (last - first) * ((s * s) / 108 + max(0, u - 54));
  };
}

function materials(F, M) {
  const walls = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide });
  walls.onBeforeCompile = (shader) => {
    shader.uniforms.wallNoise = { value: M.earth.map };
    const tag = 'varying vec3 vBuilding;varying vec2 vTimber;\n';
    shader.vertexShader =
      tag +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vBuilding=position;vTimber=uv;',
      );
    shader.fragmentShader =
      tag +
      'uniform sampler2D wallNoise;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 wuv=vBuilding.zy+vBuilding.x*vec2(.89,.17);
      float wall=texture2D(wallNoise,wuv*.051).r;
      float speck=texture2D(wallNoise,wuv*.547).g;
      float drip=texture2D(wallNoise,wuv*vec2(.158,.0063)).r;
      float horizon=smoothstep(-.41,2.62,vBuilding.y+wall);
      diffuseColor.rgb*=(.663+.22*wall+.2*speck+.182*drip)*mix(.67,1.,horizon);
      if(vTimber.x>23.5){
        float grain=texture2D(wallNoise,(vTimber-vec2(24.,0.))*vec2(.91,1.31)).g;
        float streak=texture2D(wallNoise, vTimber*vec2(1.62,.43)).r;
        diffuseColor.rgb*=.34+1.6*grain+.45*streak;
      }
    `,
      );
  };
  return {
    walls,
    art: makeAtlas(F, F.hero ? shopArt : F.key === 'chinatown' ? marketArt : F.dusk ? yardAtlas : null),
    ...plantingKit(F),
  };
}

function roadRibbon(b, x0, x1, z0, z1, height, c = 0xffffff, h = 0, tex = 11) {
  const y0 = height(z0) + h,
    y1 = height(z1) + h;
  b.face(v(x0, y1, z1), v(x1, y1, z1), v(x1, y0, z0), v(x0, y0, z0), c, [
    x0 / tex,
    -z1 / tex,
    x1 / tex,
    -z0 / tex,
  ]);
}
function blockRoad(g, M, kit, F, height, sign, rand) {
  const pavement = new Batch(),
    hard = new Batch(),
    paint = new Batch();
  const turn = sign > 0;
  const edge = (x0, x1, start, end, y, c, b = hard) => {
    const z0 = turn ? start : -end,
      z1 = turn ? end : -start;
    roadRibbon(b, x0, x1, z0, z1, height, c, y);
  };
  const vertical = (x, z1, z2, y1, y2, c) => {
    const a = height(z1),
      b = height(z2);
    hard.face(v(x, a + y1, z1), v(x, a + y2, z1), v(x, b + y2, z2), v(x, b + y1, z2), c);
  };
  const length = 375;
  for (let start = apron; start < length; start += 4) {
    const end = start + 4;
    edge(-9, 61, start, end, 0, 0xffffff, pavement);
    if (!(start > 118 && start < 163) && (!(F.sunset || F.key === 'mission') || start < 346)) {
      for (let side of [-1, 1]) {
        const x = X0 + side * 0.474;
        if (!F.hill && !F.hero) edge(x - 0.165, x + 0.165, start, end, 0.027, 0xc3a33f, paint);
        const p = X0 + side * 13.96;
        edge(p - 0.073, p + 0.073, start, end, 0.031, 0xc4bfac, paint);
      }
    }
  }
  // Far crosswalk, stop marks and the side streets beyond the houses.
  for (let a of F.sunset || F.key === 'mission' ? [117, 160, 347] : [117, 160]) {
    for (let j = 0; j < 12; j++) edge(6.3 + j * 3.413, 7.81 + j * 3.413, a, a + 6.11, 0.054, 0xd1cdbf, paint);
    edge(6, 46, a - 0.85, a - 0.571, 0.05, 0xd4d2ba, paint);
  }
  for (let side of [-1, 1]) {
    const curbx = side < 0 ? LEFT : RIGHT;
    // Bring both curbs under the observer on the working side. The
    // cutaway still needs to stop exactly at the plane of the cut.

    for (let i = 0; i < 75; i++) {
      const a = i * 5.07 - sign * 2.2,
        b = a + 5.07;
      if (a > 121 && a < 157) continue;
      const next = rand;
      const x0 = curbx + side * 0.644,
        x1 = curbx + side * 11.19;
      const color = tint(0xadab9f, 0.84 + next() * 0.263);
      const curb = i === 3 || i === 4 || i % 23 >= 20 ? 0x9f4640 : 0xbab5a6;
      const z1 = a * sign,
        z2 = b * sign;
      if (i === 0 && turn && !F.hero) {
        // X-ray slices both sidewalks flush with the exposed road base.
        // Vertices on the lip face the section camera at negative Z.
        const lo = min(x1, curbx),
          hi = max(x1, curbx);
        hard.face(v(lo, -0.039, z1), v(lo, 0.46, z1), v(hi, 0.46, z1), v(hi, -0.039, z1), 0x74716b);
        hard.face(
          v(lo, 0.354, z1 - 0.001),
          v(lo, 0.462, z1 - 0.001),
          v(hi, 0.462, z1 - 0.001),
          v(hi, 0.354, z1 - 0.001),
          0x9a9893,
        );
      }
      vertical(curbx, z1, z2, 0.019, 0.47, curb);
      edge(min(curbx, x0), max(curbx, x0), a, b, 0.47, curb);
      edge(min(x0, x1), max(x0, x1), a, b, 0.462, color);
      edge(min(x0, x1), max(x0, x1), b - 0.038, b, 0.474, 0x655f57);
      if (a < 72) {
        const xg = curbx - side * 1.18;
        edge(min(xg, curbx), max(xg, curbx), a, b, 0.023, tint(0x87847e, 0.79 + next() * 0.254));
        edge(min(xg, curbx), max(xg, curbx), b - 0.038, b, 0.028, 0x534e48);
        const xh = (x0 + x1) / 2;
        edge(xh - 0.043, xh + 0.043, a, b, 0.471, 0x655f57);
      }
    }
  }
  pavement.finish(g, M.road, false, true);
  hard.finish(g, kit.walls, false, true);
  paint.finish(g, M.solid, false, true);
}

function horizon(g, F, M, kit, height, sign, rand) {
  const distant = new Batch(),
    wall = new Batch(),
    windows = new Batch();
  if (F.sunset || F.key === 'mission') {
    ridge(distant, F, height, sign);
  } else {
    // Low layers of the neighboring hill, with staggered roofs and spires.
    for (let row = 0; row < 3; row++) {
      const z = sign * (364 + row * 39);
      const line = height(368);
      for (let i = 0; i < 61; i++) {
        const x = 26 + (i - 30) * 8.722;
        const t = x * 0.022 + row * 0.53;
        const h = (0.56 + 0.44 * cos(t * 1.04)) * (8 + row * 4.2) + 4 * sin(t + 4.1) + rand() * 7;
        const top = h + line + row * 4.4;
        const c = rand() < 0.49 ? 0xa28b6c : rand() < 0.7 ? 0x6c795c : 0x605a59;
        distant.box(x, top - 44, z, 9.25, 88, 15, tint(c, 0.58 + rand() * 0.66));
        if (rand() < 0.64) distant.box(x, top + 0.11, z, 9.71, 0.74, 15.24, 0x897359);
        if (rand() < 0.29) distant.rock(x, top + 1, z - 3 * sign, 5, 5 + rand() * 5, 5, 0x34432e, null, 1);
      }
    }
  }
  if (F.dark) {
    const z = sign * 330,
      y0 = height(z);
    for (let k = -4; k < 5; k++) {
      const line = 26 + k * 21.48,
        h = 33 + rand() * 34;
      wall.box(line, y0 + h * 0.5 - 2, z, 20.76, h + 4, 16.8, 0x47394a);
      windows.plane(
        line,
        y0 + h * 0.5,
        z - sign * 8.43,
        20.4,
        h - 0.472,
        tint(0xffffff, 0.897),
        [0, sign < 0 ? 0 : PI, 0],
        tile(48 + 2 * ((k + 4) % 4), 2, 2),
      );
    }
    wall.finish(g, M.solid, false, false);
    windows.finish(g, kit.art, false, false);
  }
  distant.finish(g, M.solid, false, false);
}

function buildings(g, M, kit, F, height, sign, rand) {
  const batch = new Batch(),
    art = new Batch(),
    lit = new Batch(),
    far = new Batch(),
    farArt = new Batch();
  for (let side of [-1, 1]) {
    const x = X0 + side * 30.22;
    // The two streets meet at the section face. The operator can now
    // see both blocks from inside the turntable.
    let line = -sign * 2.19;
    for (let i = 0; i < (F.dusk ? 7 : 12); i++) {
      const w = lotWidth + rand() * 1.94 - 1;
      if (i === 5) line = 160;
      const z = (line + w * 0.5) * sign;
      const y = height(z) + 0.47;
      const lod = i < 2 ? 0 : i < 4 ? 1 : i === 4 ? 2 : 3;
      const row = facadeKit(F, rand);
      if (F.dusk) shopFront(row, w, i, side, lod, rand);
      else if (F.hero) downtownFront(row, w, i, side, lod, rand);
      else if (F.key === 'fidi') officeFront(row, w, i, side, lod, rand);
      else if (F.key === 'chinatown') marketFront(row, w, i, side, lod, rand);
      else if (lod === 3) row.distant(w, i);
      else
        row.home(
          w,
          F.sunset ? 'rowhouse' : 'victorian',
          lod,
          i,
          side,
          F.key === 'mission' && i === 1 && side === 1,
        );
      const x0 = x + side * (0.04 + rand() * 0.72 + (F.hero && i >= 5 ? 18 : 0));
      const rot = -side * HALF;
      (lod < 2 ? batch : far).append(row.b, x0, y, z, rot);
      (lod < 2 ? art : farArt).append(row.art, x0, y, z, rot);
      lit.append(row.lit, x0, y, z, rot);
      line += w;
    }
  }
  batch.finish(g, kit.walls, false, true);
  art.finish(g, kit.art, false, false);
  lit.finish(g, M.lamps, false, false);
  far.finish(g, kit.walls, false, false);
  farArt.finish(g, kit.art, false, false);
}

export function city(parent, S, M, scene, sun, ambient) {
  const g = group(parent),
    F = forecast(S);
  F.hv = S.spec.tools.includes(2);
  const kit = materials(F, M);
  const height = streetProfile(F.key);
  const sky = atmosphere(g, F, M);
  const rain = F.rain ? downpour(g, F, height) : null;
  const blocks = [],
    moving = [],
    lightTicks = [],
    incline = [];
  taskLights(g, F);
  for (let side of [-1, 1]) {
    const block = group(g);
    const rand = mkrng(40256 + 71 * side + F.key.charCodeAt(0) * 37);
    blockRoad(block, M, kit, F, height, side, rand);
    const accents = [];
    if (F.hill) railSection(block, M, height, side, side < 0 ? 2.48 : 6.47, 374, undefined, side < 0);
    if (F.key === 'fidi') skyline(block, M, kit, F, height, side, accents);
    else if (F.hill) {
      const face = blueHour(block, M, F, height, side, accents);
      const car = hillCar(block, M, F, height, side);
      incline.push((t, minutes) => {
        face(minutes);
        return car(t);
      });
    } else if (F.dusk) shipyard(block, M, kit, F, height, side, accents);
    else horizon(block, F, M, kit, height, side, rand);
    buildings(block, M, kit, F, height, side, rand);
    if (F.key !== 'chinatown' && !F.dusk) planting(block, M, kit, F, height, side, rand);
    moving.push(traffic(block, F, M, height, side, F.key.length * 37 + F.key.charCodeAt(0), accents));

    const lamps = furniture(block, F, M, kit, height, side, rand);
    if (F.key === 'chinatown') lanterns(block, M, F, height, side, accents);
    lightTicks.push(nightBlock(block, M, F, height, side, lamps, accents));
    blocks.push(block);
  }
  // Retain the street and its atlases when the job changes. The small
  // batches of barricades and traffic cones are the only moving parts here.
  const keep = new Set([M.site, M.lamps, M.shade]);
  let staged,
    closures = [];
  function restage(seed, job) {
    const id = job?.base?.endless ? seed + '-' + job.shift : seed;
    if (closures.length && staged === id) return;
    for (const group of closures) disposeTree(group, keep);
    closures = blocks.map((block, i) => {
      const crew = group(block);
      workZone(crew, M, kit, F, i ? 1 : -1, seed, job);
      return crew;
    });
    staged = id;
  }
  restage(S.seed, S);
  function relight() {
    setLight(scene, sun, ambient, F);
  }
  function update(t, reverse, view, width, h, minutes, reduce = false, camera) {
    const lamp = incline[reverse ? 1 : 0]?.(t, minutes);
    rain?.update(t, reverse, view, width, h, reduce);
    sky(t);
    kit.wind(t);
    // Each block is authored for its own approach. Keep the return
    // traffic live through a turn, and omit offscreen streets when the
    // eye is looking squarely up or down the road. The two sets of
    // safety furniture are alternatives for the section and play views.
    const turn = camera ? camera.matrixWorld.elements[10] : 1;
    const span = camera ? camera.aspect * Math.tan((camera.fov * PI) / 360) : 0;
    const narrow = width / h < 1.77 && span < 1.29 && view === 'cab';
    blocks[0].visible = !reverse;
    blocks[1].visible = reverse || !narrow || turn < 0.983;
    for (let i = 0; i < 2; i++) {
      closures[i].visible = i === Number(reverse);
      if (!blocks[i].visible) continue;
      moving[i](t);
      lightTicks[i](t);
    }
    return lamp;
  }
  relight();
  return { g, F, rain, update, relight, restage };
}

// The traffic continues up a second hill behind the junction. The
// surface and the wheel paths must agree along the vertical curves.
export function financialHill(z) {
  const run = max(0, z - 26),
    rise = max(0, run - 49),
    a = min(rise, 66);
  return run * 0.013 + 0.079 * ((a * a) / 132 + max(0, rise - 66));
}

// A one-sided downtown set, built from the same lots and street atlas.
// The rail and work lanes have their own moving traffic in this view.
export function heroBlock(parent, M, scene, sun, ambient) {
  const g = group(parent);
  const F = forecast({ scKey: 'fidi', scene: { light: 'night', rain: true } });
  Object.assign(F, { hero: true, haze: 0.00297, horizon: 0x162c3e, zenith: 0x050e1b });
  const kit = materials(F, M);
  const grade = financialHill,
    stars = [];
  const r = mkrng(9227);
  const sky = atmosphere(g, F, M);
  blockRoad(g, M, kit, F, grade, 1, r);
  buildings(g, M, kit, F, grade, 1, r);
  skyline(g, M, kit, F, grade, 1, stars);
  planting(g, M, kit, F, grade, 1, r);
  const lamps = furniture(g, F, M, kit, grade, 1, r);
  const lights = nightBlock(g, M, F, grade, 1, lamps, stars);
  setLight(scene, sun, ambient, F);
  return {
    g,
    F,
    grade,
    update(t) {
      sky(t);
      kit.wind(t);
      lights(t);
    },
  };
}
