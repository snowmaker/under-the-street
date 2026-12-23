import { machinery, slotOpening } from './cable-channel.js';
import { hillStreet } from './hillside.js';
import { sediment } from './section-soil.js';
import { cutProfile } from './section-street.js';
// The diorama is a second view of this block. Coordinates and working depths
// of all job utilities come directly from the exact same generated objects.
import * as T from 'three';
import {
  v,
  Batch,
  group,
  mesh,
  PI,
  HALF,
  TAU,
  clamp,
  lerp,
  smoothstep,
  sin,
  cos,
  max,
  min,
  abs,
  sqrt,
  rgb,
  tint,
} from './geometry.js';
import { mkrng, CS, PX, R0, GX } from './simulation.js';

export const INK = {
  gas: 0xffd01c,
  steam: 0xffbe39,
  water: 0x3497ff,
  awss: 0x2788fc,
  fiber: 0xff761d,
  electric: 0xff3d31,
  deadduct: 0xb39b78,
  sewer: 0x79d66b,
  cistern: 0x36cfff,
  vault: 0xf1a750,
  ship: 0x66d3d4,
  find: 0xf5bc5c,
};
export const LABEL = {
  gas: 'Gas',
  steam: 'Steam',
  water: 'Water',
  awss: 'Fire main',
  fiber: 'Fiber',
  electric: 'Electric',
  deadduct: 'Unmarked duct',
  sewer: 'Combined sewer',
  cistern: 'Fire cistern',
  vault: 'Cable channel',
  ship: 'Gold Rush hull',
};
export const soils = {
  asphalt: 0x3e4146,
  fill: 0x846344,
  rubble: 0x734e3b,
  cove: 0x644f3b,
  dune: 0xa68758,
  mud: 0x36494b,
  rock: 0x454848,
};
export const SOIL_TAG = {
  asphalt: 'Asphalt',
  fill: 'Fill',
  rubble: '1906 rubble',
  cove: 'Cove fill',
  dune: 'Dune sand',
  mud: 'Bay mud',
  rock: 'Bedrock',
};

function pocket(id, x, d, hw, hh, rad, props = {}) {
  return { id, x, d, hw, hh, rad, color: INK[id] || INK.find, ...props };
}
export function sectionData(S) {
  const downtown = S.scKey === 'fidi' || S.scKey === 'chinatown';
  const hill = S.scKey === 'russian';
  const soil = [],
    pockets = [];
  let from = 0;
  for (let [to, k] of S.strata) {
    if (to > 25 && k === 'cove') to = 14.5;
    if (to > 25 && k === 'dune' && downtown) to = 11.5;
    soil.push({ from, to, k });
    from = to;
  }
  if (from < 13) {
    soil.push({ from, to: 14.5, k: 'cove' });
    from = 14.5;
  }
  if (from < 25) soil.push({ from, to: 99, k: 'mud' });
  // Context is its own deterministic stream. Revealing it must never
  // advance the street RNG or change a score, a find or a surveyed depth.
  const random = mkrng(
    S.seed ^ 0x51e708 ^ Math.imul(S.i + 1, 0x85ebca6b) ^ (S.base.endless ? Math.imul(S.shift, 0x274c33) : 0),
  );
  const choose = (a, b) => lerp(a, b, random());
  const profile = cutProfile(S);
  const box = S.box;
  const jobs = S.objs.filter((o) => !o.find).sort((a, b) => a.x - b.x);
  for (let i = 0; i < jobs.length; i++) {
    const o = jobs[i],
      x = o.x;
    const left = jobs[i - 1],
      right = jobs[i + 1];
    const clearance = o.r || 0.98;
    const start = max(1.4, x - (o.id === 'fiber' ? 5.9 : 9.3), left ? (x + left.x) * 0.5 + 0.23 : -Infinity);
    const end = min(50, x + (o.id === 'fiber' ? 6.3 : 9.3), right ? (x + right.x) * 0.5 - 0.23 : Infinity);
    // The visible lateral for an outside service ends in the bank.
    // Only real crossings are allowed through the working width.
    let a = min(start, x - clearance - 0.22),
      b = max(end, x + clearance + 0.22);
    if (box && x < box.x1) {
      let lip = box.x1;
      while (lip > x + clearance + 0.72 && profile[Math.floor((lip - 0.25) * 4)] > 0.22) lip -= 0.25;
      b = min(b, max(lip - 0.632, x + clearance + 0.267));
    }
    if (box && x > box.x2) {
      let lip = box.x2;
      while (lip < x - clearance - 0.72 && profile[Math.floor((lip + 0.25) * 4)] > 0.22) lip += 0.25;
      a = max(a, min(lip + 0.632, x - clearance - 0.267));
    }
    // A lateral is a view into the bank. Between adjacent exposures
    // only the surveyed crossing continues through the eight-foot cut.
    const open = (at) => profile[clamp(Math.floor(at * 4), 0, GX - 1)] > o.d - clearance;
    const inside = (at) => box && at > box.x1 - 0.28 && at < box.x2 + 0.28;
    const trimmed = !!o.r && inside(x) && (open(x) || profile.some((d) => d > o.d - clearance));
    const tray = o.shape === 'duct' && inside(x);
    const stopA = !!tray || !!(trimmed && (inside(a) || open(a)));
    const stopB = !!tray || !!(trimmed && (inside(b) || open(b)));
    if (stopA) a = x - clearance - 0.169;
    if (stopB) b = x + clearance + 0.169;
    const half = o.id === 'electric' ? 1.08 : o.id === 'fiber' ? 0.74 : clearance + 0.42;
    const corner = stopA && stopB ? min(half, (b - a) * 0.494) : min(half * 0.82, 0.68);
    pockets.push(
      pocket(o.id, (a + b) / 2, o.d, (b - a) / 2, half, corner, {
        o,
        a,
        b,
        anchor: x,
        real: true,
        stopA,
        stopB,
      }),
    );
  }
  const utilities = pockets.slice();
  // Split the gap between nearest neighbours. A very tight crossing
  // can have a flush fitting but the barrel itself keeps its radius.
  for (const p of utilities) {
    const o = p.o;
    if (!o.r) continue;
    let gap = Infinity;
    for (const q of jobs)
      if (q !== o) {
        gap = min(gap, Math.hypot(o.x - q.x, o.d - q.d) - o.r - (q.r || q.w / 2));
      }
    p.collar = o.r + max(0, min(0.442 * gap, o.r * (o.id === 'fiber' ? 0.98 : 0.197)));
  }
  // Deeper city systems run outside the job, behind and below the cut.
  // Surface jobs keep the prototype inventory, even on grade's empty site.
  const system = (id, a, b, d, r = 0.51) =>
    pockets.push(
      pocket(id, (a + b) / 2, d, (b - a) / 2, r + 0.43, 0.42, {
        a,
        b,
        anchor: a + (b - a) * 0.32,
        r,
        context: true,
      }),
    );
  if (!jobs.some((o) => o.id === 'electric'))
    system('electric', choose(37.6, 39.7), choose(45.42, 47.32), choose(5.65, 6.16), 0.89);
  if (!jobs.some((o) => o.id === 'awss'))
    system(
      'awss',
      choose(15.98, 19.7),
      hill ? choose(29.2, 30.62) : choose(34.87, 36.64),
      choose(5.89, 6.4),
      0.74,
    );
  if (!jobs.some((o) => o.id === 'fiber'))
    system('fiber', choose(2.17, 5.11), choose(12.76, 14.73), choose(5.46, 6.17), 0.44);
  // Preserve a full arch plus intact masonry between independent vaults.
  const west = random() > 0.5;
  const wellX = hill ? hillStreet.circleX : west ? choose(11.37, 15.8) : choose(36.81, 40.29);
  const drainX = hill
    ? choose(11.79, 14.76)
    : !downtown
      ? choose(18.43, 33.09)
      : west
        ? choose(wellX + 11.89, 32.85)
        : choose(19.32, wellX - 11.89);
  const drainD = choose(10.974, 11.724),
    wellD = choose(11.822, 12.375);
  pockets.push(pocket('sewer', drainX, drainD, 5.44, 3.055, 1.33, { context: true, arch: true }));
  if (downtown || hill)
    pockets.push(
      pocket('cistern', wellX, wellD, hill ? 4.335 : 4.82, 3.881, 2.526, { context: true, arch: true }),
    );
  if (hill) {
    const { x, d, w, h } = machinery;
    pockets.push(pocket('vault', x, d, w, h, 0.517, { context: true }));
  }
  if (downtown) {
    const x = west ? choose(24.15, 32.41) : choose(19.15, 27.81);
    const sx = choose(0.89, 1.112),
      h = choose(3.781, 4.013);
    const high = abs(x - wellX) > 14.4 * sx + 4.87 ? drainD + 3.055 : wellD + 3.881;
    const d = max(high + h + 0.363, drainD + 3.811 + h) + 0.638 * random();
    pockets.push(pocket('ship', x, d, 13.11 * sx, h, 3.1, { context: true, hull: true, sx }));
  }
  // The first load leaves a real bite but no grade rectangle. In the
  // yard the surface stays closed. Do not park over the truck just
  // because the driver was last looking that way.
  let center = S.target?.x ?? (box ? (box.x1 + box.x2) * 0.5 : (S.rodeo?.goalpost.x ?? 26.56));
  if (!box && !S.target) {
    let deepest = 0;
    for (let i = 0; i < profile.length; i++)
      if (profile[i] > deepest) {
        deepest = profile[i];
        center = ((i + 0.5) * CS) / PX;
      }
  }
  let at = clamp(Math.floor((center * PX) / CS), 0, GX - 1);
  for (let step = 0; step < 72; step++) {
    const col = at + Math.ceil(step * 0.5) * (step % 2 ? 1 : -1);
    if (profile[col] > 0.56) {
      at = col;
      break;
    }
  }
  // A single scoop is smaller than the parked steel in this lens.
  // Leave the entire white outline visible beside the resting bucket.
  if (S.lesson) {
    const edge = profile.findIndex((depth) => depth > 0.003);
    if (edge >= 0) at = max(0, edge - Math.ceil((2.01 * PX) / CS));
  } else if (S.rodeo) at = Math.round((clamp(center, 22.55, 28.5) * PX) / CS);
  const lip = profile[at];
  const resting = v((at + 0.5) * 0.25, lip ? -min(lip - 0.073, 1.18) : 0.14, -2.438);
  resting.pitch = 1.109;
  const finds = S.objs.filter((o) => o.find).map((o) => pocket('find', o.x, o.d, 0.66, 0.64, 0.47, { o }));
  for (const f of finds) {
    // These are two-dimensional surveyed finds. A projected crossing can
    // otherwise cover the whole artifact, even though it has a label.
    const clash = pockets.some(
      (q) => q.id !== 'find' && abs(q.x - f.x) < q.hw + 0.32 && abs(f.d - q.d) < q.hh + 0.34,
    );
    f.face = clash ? (f.o.card === 'rail' ? -2.972 : -2.648) : -1.71;
    pockets.push(f);
  }
  return { pockets, utilities, soil, finds, downtown, hill, box: S.box, profile, resting };
}

// The soil face is a mesh with recessed channels. In those channels a thin
// translucent veil sits in front of full 3D equipment. Distance to the same
// opening also controls the colored light cast into its immediate surroundings.
export function strataFace(parent, S, M, data) {
  const { soil, pockets, excavation: slot } = data;
  const inGap = (x, d, margin = 0) => slot && d < 3.32 && x > slot.lo - margin && x < slot.hi + margin;
  const random = mkrng(1906 + S.seed);
  const nx = 382,
    ny = 165,
    xMin = -5,
    xMax = 58,
    bottom = 26;
  const total = (nx + 1) * (ny + 1);
  const pos = new Float32Array(total * 3),
    col = new Float32Array(total * 3),
    uv = new Float32Array(total * 2);
  const glow = new Float32Array(total * 3),
    idx = [];
  const step = (xMax - xMin) / nx;
  // The cut face is a fresh break through older oxidized soil. Align
  // the tint to the same layer boundaries used by the survey markers.
  const bank = { fill: 0x916f4b, rubble: 0x764939, cove: 0x73624e, dune: 0xdaba87, mud: 0x384d50 };
  const earth = soil.map((a) => ({ ...a, base: rgb((!slot && bank[a.k]) || soils[a.k]) }));
  // Carry the actual bed boundary into the shader. A fixed height would
  // make a band of sand run straight through the wavy base of the fill.
  const dune = !slot && soil.some((s) => s.k === 'dune') ? new Uint8Array(total) : null;
  const field = pockets.map((o) => {
    const out = { ...o, c: rgb(o.color) };
    // A cylindrical service is a foot behind the lip. Cut its window
    // for the viewing direction from the street, leaving a little more
    // room for the upper bolts. Keep the pipe and survey marker fixed.
    const round = (o.r || o.o?.r) && o.id !== 'fiber';
    if (!slot && round) {
      out.d -= min(0.19, 0.026 * (o.d + 1.4));
      out.hh -= o.id === 'awss' ? 0.041 : 0.095;
      out.rad = min(out.rad, out.hh * 0.93, out.hw * 0.99);
    }
    return out;
  });
  if (data.hill) {
    const throat = slotOpening(pockets.find((p) => p.id === 'vault'));
    field.push({ ...throat, c: rgb(throat.color) });
  }
  // Work in world space so the weathered edge continues smoothly across
  // triangles. The tiny independent aggregate moves the skin, not the light.
  for (let i = 0; i <= nx; i++) {
    // Low-density perimeter extends past ultrawide views without spending
    // many vertices away from the utility zone.
    const x = lerp(xMin, xMax, i / nx) + 26 * (max(0, (i + 30 - nx) / 30) ** 2 - max(0, (30 - i) / 30) ** 2);
    const row = (cx) => data.profile[cx];
    const cx = clamp(Math.floor((x * PX) / CS), 0, GX - 1);
    const drop = (row(cx) * 2 + row(max(0, cx - 1)) + row(min(GX - 1, cx + 1))) * 0.25;
    // Turn the unexcavated outer banks toward the viewer. Taper
    // back to the survey plane both at the open trench and around
    // every service so that its measured position never changes.
    const wing = slot ? 0 : 6.31 * smoothstep(abs(x - 26.56), 9.44, 25.71);
    for (let j = 0; j <= ny; j++) {
      const k = j * (nx + 1) + i,
        k3 = k * 3;
      const depth = (bottom * j) / ny + 21 * max(0, (j + 16 - ny) / 16) ** 2;
      const variation =
        sin(x * 0.76 + 0.5 * sin(x * 2.5)) * 0.09 +
        sin(x * 0.21 + depth * 0.37) * 0.23 +
        sin(x * 4.71 + depth * 0.57) * 0.038;
      // Compress rows only directly under the cut. From a little below
      // the floor, restored row spacing keeps pipes and masonry from
      // stretching vertically near the two sides of a narrow pothole.
      const remap = 1 - clamp(depth / max(0.5, drop * 1.153), 0, 1);
      const d = depth + drop * remap + 0.007 * random();
      const layer =
        earth.find((s) => d + (s.k === 'asphalt' ? variation * 0.26 : variation) < s.to) ?? earth.at(-1);
      if (dune && layer.k === 'dune') dune[k] = 255;
      const grain = random();
      const noise = (grain - 0.5) * 0.14 + sin(2.3 * x - 3.2 * d) * 0.047 + sin(13 * d + x) * 0.025;
      let dst = 100,
        source = null;
      for (const o of field) {
        const dy = abs(d - o.d) - o.hh + o.rad;
        if (dy > dst + o.rad) continue;
        const dx = abs(x - o.x) - o.hw + o.rad;
        const distance = sqrt(max(dx, 0) ** 2 + max(dy, 0) ** 2) + min(0, max(dx, dy)) - o.rad;
        if (distance < dst) {
          dst = distance;
          source = o;
        }
      }
      const contour =
        sin(x * 2.944 - d * 1.811) * 0.031 +
        sin(d * 6.766 + 0.811 * x) * 0.019 +
        sin(d * 4.763 - x * 7.113) * 0.011;
      const edge = dst + (slot ? noise * 0.693 : contour + noise * 0.121);
      const reveal = 1 - smoothstep(edge, -0.52, slot ? 0.153 : 0.057);
      const sh = source?.hull;
      const offset = source?.recess ?? (sh ? 5.6 : source?.arch ? 8.21 : 4.24);
      const undulation = 0.097 * sin(1.62 * x + sin(d * 1.42)) + 0.063 * cos(d * 3.541 + sin(x * 4.031));
      const skin = slot
        ? noise * 1.86
        : (undulation + noise * 0.559) * (1 - 0.466 * smoothstep(0.07, 0.31, dst * -1));
      const shoulder = slot ? 0 : max(0, min(wing, 0.84 * (dst - 0.096), 0.732 * (d - drop - 0.148)));
      const z = -2.21 + (layer.k === 'asphalt' ? noise * 0.63 : skin) + reveal * offset - shoulder;
      pos[k3] = x;
      pos[k3 + 1] = -d;
      pos[k3 + 2] = z;

      const fade = (1 - smoothstep(d, 19, 28)) * (1 - smoothstep(abs(x - 26), 24, 34));
      const soilDarken = (0.284 + 0.61 * Math.exp(-d * 0.175)) * fade;
      const density = 0.41 + 0.89 * grain + sin(x * 5.224 + d * 8.8) * 0.2;
      const face = slot
        ? density
        : 0.524 +
          0.425 * density +
          0.085 * sin(x * 0.821 + 2.11 * d + 0.641 * sin(x * 4.659)) +
          0.081 * sin(d * 4.122 + x * 1.194);
      let intensity = face * soilDarken * (1 - 0.96 * reveal);
      if (!slot) {
        const depthInLayer = d + variation - layer.from;
        const toBed = layer.to - d - variation;
        // Narrow shadow below each seam. The exposed aggregate along
        // the opposite, overhanging edge catches the site lights.
        const crease = 1 - 0.61 * (1 - smoothstep(min(depthInLayer, toBed), 0.018, 0.26));
        const ridge = 0.59 * (1 - smoothstep(abs(toBed - 0.317), 0.068, 0.302));
        const beds =
          0.981 +
          0.102 * sin(5.128 * depthInLayer + 0.662 * sin(0.755 * x)) +
          0.076 * sin(11.62 * d + x * 0.113);
        intensity *= (crease + ridge) * beds;
      }
      col[k3] = layer.base.r * intensity;
      col[k3 + 1] = layer.base.g * intensity;
      col[k3 + 2] = layer.base.b * intensity;
      if (source) {
        let blend = reveal > 0.18 ? smoothstep(edge, -0.53, 0.341) : 1;
        if (!slot && source.a != null) {
          // Diffuse light reflected from the sleeve reaches even the
          // far side of the opening. A brass surface reflects more.
          const strength =
            source.id === 'gas'
              ? 1.567
              : source.id === 'steam'
                ? 1.212
                : source.id === 'deadduct'
                  ? 0.679
                  : 1.07;
          blend = strength * (0.489 + 0.511 * smoothstep(edge, -0.614, 0.106));
        } else if (!slot && source.id === 'find') blend *= 0.49;
        const amp = blend * (sh ? 0.028 : source.arch ? 0.64 : source.id === 'vault' ? 0.683 : 0.923) * fade;
        glow[k3] = source.c.r * amp;
        glow[k3 + 1] = source.c.g * amp;
        glow[k3 + 2] = source.c.b * amp;
      }
      uv[k * 2] = edge;
      uv[k * 2 + 1] = (1 - reveal) * fade;
      if (i && j && !inGap(x - step * 0.5, d, 0.023))
        idx.push(k - nx - 2, k - nx - 1, k, k - nx - 2, k, k - 1);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [k, a, l] of [
    ['position', pos, 3],
    ['color', col, 3],
    ['lightSpill', glow, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(k, new T.BufferAttribute(a, l));
  geo.setIndex(idx);
  if (dune) geo.setAttribute('dune', new T.BufferAttribute(dune, 1, true));
  const material = sediment(M.earth, !!slot, !!dune);
  mesh(parent, geo, material, false, false);
  const back = mesh(
    parent,
    new T.PlaneGeometry(slot ? 400 : 812, slot ? 180 : 512),
    new T.MeshBasicMaterial({ color: slot ? 0x090909 : 0x000000, side: T.DoubleSide, fog: false }),
    false,
    false,
  );
  back.position.set(26, slot ? -90.053 : -256.053, data.back ?? 8.35);
  const rock = new Batch();
  // Front clods have their own extent. Leave room for the service, the
  // cut ends and the small finds even on a steeply stepped trench floor.
  const room = (x, d, pad) =>
    slot ||
    !field.some((o) => {
      if (abs(x - o.x) > o.hw + pad) return false;
      return abs(d - o.d) < (o.o?.r ?? o.r ?? o.hh) + pad;
    });
  // Jagged upper skin and horizontal brick inclusions in the 1906 band.
  for (let i = 0; i < nx; i++) {
    const x = pos[3 * i],
      d = pos[3 * i + 1];
    if (inGap(x, -d, 0.058)) continue;
    for (let j = 0; j < 3; j++) {
      const radius = 0.06 + random() * 0.165;
      const x0 = x + (random() - 0.5) * step,
        y0 = d - radius * 0.67 - random() * 0.14,
        z = -2.21 + random() * 0.19;
      const c = tint(0x4a423c, 0.29 + random() * 0.59),
        rot = [random(), random(), random()];
      if (room(x0, -y0, radius * 1.56 + 0.094))
        rock.rock(x0, y0, z, radius * 1.56, radius * 0.81, radius, c, rot);
    }
  }
  // Find the skin directly under an inclusion, even along a curved
  // bank. Its contact shadow modifies the same soil vertex colors.
  const chips = mkrng(S.seed ^ 1906);
  function bed(a, x, y, width) {
    const ix = a % (nx + 1),
      iy = Math.floor(a / (nx + 1));
    let best = 0.39,
      at = a;
    for (let b = max(0, iy - 3); b <= min(iy + 3, ny); b++)
      for (let i = max(0, ix - 3); i <= min(nx, ix + 10); i++) {
        const j = i + b * (nx + 1),
          k = j * 3;
        const dx = x - pos[k],
          dy = y - pos[k + 1];
        const f = dx * dx + dy * dy;
        if (f < best) {
          at = j;
          best = f;
        }
        // Compact the sediment just below this clast.
        const shadow =
          1 - 0.659 * max(0, 1 - ((dx - 0.024) ** 2 + 0.954 * (dy - 0.057) ** 2) / (width * width));
        if (shadow < 1) {
          col[k] *= shadow;
          col[k + 1] *= shadow;
          col[k + 2] *= shadow;
        }
      }
    return pos[at * 3 + 2];
  }
  for (let i = 0; i < 1630; i++) {
    const a = Math.floor(random() * total),
      x = pos[a * 3],
      y = pos[a * 3 + 1],
      z = pos[a * 3 + 2];
    if (inGap(x, -y, 0.117) || z > -2.05 || y < -24.3 || x < -0.84 || x > 52.3) continue;
    const layer = earth.find((s) => -y < s.to);
    if (layer?.k === 'rubble' && random() < 0.282) {
      const theta = random() * 0.94 - 0.51;
      const carry = cos(theta),
        rise = sin(theta);
      // Do not grow a row of loose bricks out across an excavated
      // recess. Test each projected piece against the same openings as
      // the displaced soil, including the small working-cable chamber.
      for (let n = 0; n < 2 + random() * 1.73; n++) {
        const amount = n * 0.384;
        const tx = x + amount * carry,
          ty = -y - amount * rise;
        if (field.some((q) => abs(tx - q.x) < q.hw + 0.451 && abs(ty - q.d) < q.hh + 0.33)) break;
        if (!slot) {
          const color = chips() < 0.27 ? 0x744330 : chips() < 0.37 ? 0x96452b : 0x7d3f29;
          const atX = tx + 0.1 * (chips() - 0.5),
            atY = -ty + 0.133 * (chips() - 0.5);
          const z0 = bed(a, atX, atY, 0.319);
          const pitch = theta + (chips() - 0.43) * 0.583;
          const size = 0.236 + chips() * 0.237;
          // A few pieces survive as a pair. Most are tilted shards
          // with broken joints and a rind of old, dirty mortar.
          rock.box(
            atX,
            atY,
            z0 + 0.042 + 0.055 * chips(),
            size,
            0.139 + 0.163 * chips(),
            0.216,
            tint(color, 0.164 + 0.262 * chips()),
            [pitch * 0.56, (chips() - 0.51) * 0.941, pitch],
          );
          const r = 0.11 + chips() * 0.124;
          rock.rock(
            atX + 0.091 * chips(),
            atY - 0.115,
            z0 + 0.036,
            r * 1.48,
            r * 0.638,
            r * 0.631,
            tint(0x746259, 0.136 + chips() * 0.271),
            [chips() * 0.2, 0.416 * chips(), pitch - 0.04],
          );
          rock.rock(
            atX - 0.165,
            atY + 0.079,
            z0 + 0.046,
            0.194,
            0.061,
            0.142,
            tint(0x695549, 0.133 + chips() * 0.16),
            [0.161, 0.243, pitch + 0.387],
          );
          if (chips() < 0.54) break;
        } else {
          rock.box(
            x + amount * carry,
            y + amount * rise,
            z + 0.043,
            0.285 + random() * 0.15,
            0.187 + random() * 0.13,
            0.21,
            tint(0x924832, 0.143 + random() * 0.293),
            [theta * 0.7, random() * 0.36, theta + 0.065 * random()],
          );
          rock.rock(
            x + 0.134 + amount * carry,
            y - 0.167 + amount * rise,
            z + 0.05,
            0.322,
            0.171,
            0.167,
            tint(0x79685b, 0.125 + random() * 0.26),
            [theta, 0.2, theta],
          );
        }
      }
    } else {
      const r = 0.031 + random() ** 3 * 0.148;
      if (room(x, -y, r * 1.41 + 0.064)) {
        const base = slot ? z - 0.026 : bed(a, x, y, 0.114 + r * 1.21) + r * 0.116;
        const sunset = layer?.k === 'dune' ? 1 - 0.786 * smoothstep(-y, 12, 22) : 1;
        const dark = slot
          ? 1
          : (0.531 + 0.341 * chips()) * (1 - 0.591 * smoothstep(-y, 5.29, 18.46)) * sunset;
        rock.rock(
          x,
          y,
          base,
          r * 1.41,
          r * 0.83,
          r * 0.72,
          tint(layer?.base || 0x534233, dark * (0.19 + random() * 0.37)),
          [random(), random(), random()],
        );
      }
    }
  }
  rock.finish(parent, M.earthDetail, false, false);
  const veil = mesh(
    parent,
    new T.PlaneGeometry(62, 26),
    new T.MeshBasicMaterial({
      color: 0x614532,
      map: M.earth.map,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.037,
      depthWrite: false,
      fog: false,
    }),
    false,
    false,
  );
  veil.position.set(26, -13, -2.57);
}
