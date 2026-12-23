import { insideBox } from './field.js';
import { MeshBasicMaterial } from 'three';
import { TOL, CELL, X0, Z0, X1, NX, NZ, BUCKET, SPOIL, SLUMP, cellX, cellZ } from './field.js';
import { contactShade } from './contact-shade.js';
import { Contour } from './contour.js';
import { cutEarth } from './cut-earth.js';
import { waterLine } from './floodwater.js';
import { v, tint, rgb, clamp, min, max, sin, cos } from './geometry.js';
import { mkrng, PX, SURF } from './simulation.js';

const n = NX * NZ;
const neighbours = [NX, 1, -NX, -1];
// Plane vertices go from the near left corner counterclockwise as seen
// from above. Both sides of a vertical step use the same XZ corners.
const corners = [NX, NX + 1, 1, 0];
const pitch = CELL;
const offset = 0.5 * pitch;
const asph = 0x494744;
const stone = 0x99938a;
const inkScale = 1 / 50;

// Intact road is emitted in long runs. Only cells at the broken edge
// need individual patches. Pitch stays fixed in the simulation. Varying
// each meeting point ONCE keeps the fracture watertight on a diagonal.
export function workSurface(g, S, game, M, paintM, rocks, topFace, colorAt) {
  const field = S.field;
  const finish = cutEarth(M.earth, Z0, Z0 + NZ * CELL);
  const contact = contactShade();
  const road = M.road.clone();
  road.onBeforeCompile = M.road.onBeforeCompile;
  contact.receive(paintM);
  contact.receive(finish.material);
  const street = new Contour(g, contact.receive(road), 196),
    signs = new Contour(g, paintM, 196),
    dirt = new Contour(g, finish.material, 1024),
    pool = new Contour(g, M.water, 128);
  // Render the peek survey on the same fractured quads as the cut.
  // Depth testing hides the marks behind the teeth, ledges and barrels.
  const contour =
    S.box &&
    new Contour(
      g,
      new MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      }),
      Math.max(12, field.targets.length),
    );
  let surveyed = -1,
    surveyLine = -50;
  dirt.node.castShadow = true;
  const h = field.h;
  const state = new Uint8Array(n);
  // A face only sees the four cells sharing each of its corners.
  // Rebuild those nine cells after an edit. Preserve the existing batch
  // order so a growing cut still costs a single draw for all the soil.
  const patches = new Map();
  const dirty = new Uint8Array(n);
  const floors = new Float32Array(4 * n);
  const px = new Float32Array(n + NX + 1),
    pz = new Float32Array(n + NX + 1);
  const jitter = mkrng(S.seed ^ 195476);
  const chi = new Float32Array(n + NX + 1),
    psi = new Float32Array(n + NX + 1);
  for (let j = 0; j < px.length; j++) {
    chi[j] = (jitter() - 0.5) * 0.179;
    psi[j] = (jitter() - 0.5) * 0.179;
    px[j] = X0 + (j % NX) * CELL;
    pz[j] = Z0 + Math.floor(j / NX) * CELL;
  }
  const loose = (j) => state[j] === 2 || state[j - 1] === 2 || state[j - NX] === 2 || state[j - NX - 1] === 2;
  const xAt = (j) => px[j] + (loose(j) ? chi[j] : 0);
  const zAt = (j) => pz[j] + (loose(j) ? psi[j] : 0);
  const at = (j, y) => v(xAt(j), y, zAt(j));
  let rev = -1,
    wet = -1,
    lastWater = Infinity;
  const y0 = (i, j) => floors[4 * i + j];
  function smooth(i) {
    // Share the height of a low step with adjoining rows. Keep a steep
    // drop vertical to preserve the undercut darkness of the asphalt.
    const y = h[i];
    for (let k = 0; k < 4; k++) {
      const j = i + corners[k];
      let total = 0,
        count = 0;
      for (const d of corners) {
        const m = j - d;
        if (state[m] !== 2 || Math.abs(h[m] - y) > 0.239) continue;
        total += h[m];
        count++;
      }
      floors[4 * i + k] = total / max(1, count);
    }
  }
  function patch(i) {
    const [a, b, c, d] = corners.map((k) => at(i + k, 0));
    const surface = (g, scale, oy) => {
      g.face(a, b, c, d, 0xffffff, [0, 0, 0, 0]);
      let q = g.count * 8 - 8;
      for (const pt of [a, b, c, d]) {
        g.uv[q++] = pt.x * scale;
        g.uv[q++] = oy === 0 ? -pt.z * scale : (10 - pt.z) / 22;
      }
    };
    surface(street, 1 / 11, 0);
    for (const pt of [a, b, c, d]) pt.y = 0.012;
    surface(signs, inkScale, 1);
  }
  function run(x1, x2, z1, z2) {
    if (x1 >= x2 || z1 >= z2) return;
    topFace(street, x1, x2, z1, z2);
    if (z1 < 10 && z2 > -12) topFace(signs, x1, x2, max(-12, z1), min(10, z2), true, 0.012);
  }
  function pavement() {
    const bottom = 26;
    let start = -26;
    // Keep a flat outer ring even when a load lands on the return road.
    for (let r = max(0, field.first - 1); r < min(field.end + 1, NZ); r++) {
      const z = Z0 + r * CELL;
      if (z >= bottom) break;
      let left = NX,
        right = -1;
      for (let c = 0; c < NX; c++)
        if (state[r * NX + c]) {
          left = min(left, c);
          right = c;
        }
      if (right < 0) continue;
      run(-5, 55, start, z);
      let x = -5;
      const end = min(z + CELL, bottom);
      for (let c = left; c <= right; c++) {
        const i = r * NX + c;
        if (!state[i]) continue;
        const l = X0 + c * CELL;
        run(x, l, z, end);
        if (state[i] === 1) patch(i);
        x = l + CELL;
      }
      run(x, 55, z, end);
      start = end;
    }
    run(-5, 55, start, bottom);
  }
  function wall(i, k, rand) {
    const j = i + neighbours[k];
    const high = h[j] || 0;
    const floor = h[i];
    // Emit every step once from the lower side. Spoil above a road needs
    // its own toe. Adjacent top patches meet along the same two vertices.
    const out = state[j] !== 2;
    if (!out && (high < floor || (high === floor && i > j))) return;
    const u = (k + 1) % 4,
      m = i + corners[k],
      l = i + corners[u];
    const a = y0(i, k),
      b = y0(i, u);
    const c = out ? 0 : y0(j, (k + 2) % 4),
      d = out ? 0 : y0(j, (k + 3) % 4);
    const rise = max(Math.abs(a - d), Math.abs(b - c));
    if (rise < 0.0001) return;
    const length = min(13, max(1, Math.ceil(rise / 0.35)));
    let A = at(m, a),
      B = at(l, b);
    // Rasterized sidewall courses follow strata. The chipped asphalt
    // lip gets a thin light crown distinct from the dark fractured base.
    for (let t = 1; t <= length; t++) {
      const v = t / length;
      const C = at(l, b + (c - b) * v),
        D = at(m, a + (d - a) * v);
      const depth = -(C.y + A.y + B.y + D.y) * 0.25;
      const looseSoil = depth < -0.001;
      const base = looseSoil ? 0x946643 : colorAt(S, depth);
      const variation = 0.76 + rand() * 0.36;
      const bright = looseSoil ? 0.869 : depth < 0.47 ? 0.73 : 1.031;
      dirt.face(A, B, C, D, tint(base, bright * variation), [1.2, (rise * (t - 1)) / length, 1.2, rise * v]);
      A = D;
      B = C;
    }
    const lip = out && floor < -0.079;
    if (rise < 0.109) return;
    const vx = xAt(m),
      vz = zAt(m),
      dx = xAt(l) - vx,
      dz = zAt(l) - vz;
    if (lip) {
      // Break the bright sprayed edge with gravel inside and outside
      // the rim. All particles are instanced in one reusable buffer.
      for (let p = 0; p < 4; p++) {
        const pct = rand(),
          edge = p === 0,
          r = edge ? 0.071 + 0.136 * rand() ** 1.54 : 0.016 + rand() ** 2 * 0.059;
        const dist = edge ? -0.036 : rand() * 0.309;
        const x = vx + dx * pct + (dist * dz) / CELL,
          z = vz + dz * pct - (dist * dx) / CELL;
        rocks.rock(
          x,
          edge ? -0.027 : 0.008,
          z,
          (edge ? 1.42 : 1.03) * r,
          (0.22 + rand() * 0.21) * r,
          (0.56 + rand() * 0.53) * r,
          tint(p === 2 ? stone : asph, 0.61 + rand() * 0.59),
          [rand() ** 2 * 0.49, rand() * 3, rand() ** 2 * 0.39],
        );
      }
    }
    const qty = lip ? 2 : 1;
    for (let l = 0; l < qty; l++) {
      const pct = rand(),
        r = 0.026 + 0.093 * rand();
      const x = vx + dx * pct,
        z = vz + dz * pct;
      const y = a + (b - a) * pct;
      rocks.rock(
        x,
        y + 0.019,
        z,
        r * 1.51,
        r * 0.73,
        r * 1.15,
        tint(lip ? 0x584c41 : 0x815c3f, 0.51 + rand() * 0.45),
        [rand(), rand(), rand()],
      );
    }
  }
  function digCell(i) {
    if (state[i] !== 2) return;
    const y = h[i];
    const rand = mkrng(i ^ S.seed ^ 1788);
    const heap = y > 0.003 || field.by[i] >= SPOIL;
    const color = heap ? 0x94633e : colorAt(S, -y);
    const span = neighbours.map((step) => h[i + step] - y);
    // Soil at the foot of a wall receives less sky. Carry the amount
    // to each corner. The other UV component is the local rake coordinate.
    const shades = span.map((v) => clamp(1.13 - v * 0.947, 0.024, 1.16));
    const shade = (k) => min(shades[k], shades[(k + 3) % 4], 0.75);
    const rake = field.by[i] === BUCKET ? field.rake[i] : 9;
    const tone = (heap ? 0.78 : 0.69) * (0.84 + 0.315 * rand()) * clamp(1 + 0.062 * y, 0.56, 1.346);
    const pts = corners.map((q, k) => at(i + q, y0(i, k)));
    dirt.face(...pts, tint(color, tone), [0, 0, 0, 0]);
    const k = dirt.count * 8 - 8;
    for (let c = 0; c < 4; c++) {
      dirt.uv[k + 2 * c] = shade(c);
      dirt.uv[k + 2 * c + 1] = rake;
    }
    const x = cellX(i),
      z = cellZ(i);
    if ((rand() < 0.47 || heap) && y !== 0) {
      const r = 0.018 + 0.067 * rand() ** 2;
      rocks.rock(
        x + rand() * 0.19 - 0.095,
        y + 0.009,
        z + rand() * 0.19 - 0.095,
        r * 1.22,
        r * 0.772,
        r,
        tint(rand() < 0.16 ? 0x625349 : color, 0.35 + rand() * 0.457),
        [rand(), rand(), rand()],
      );
    }
    for (let k = 0; k < 4; k++) wall(i, k, rand);
  }
  function survey() {
    if (!contour) return;
    const show = !S.done && S.drive.peek && game.tool !== 3;
    contour.node.visible = show && contour.count > 0;
    if (!show) return;
    const y = Math.max(-10, (SURF - waterLine(game)) / PX);
    if (surveyed === rev && Math.abs(y - surveyLine) < 0.01) return;
    surveyed = rev;
    surveyLine = y;
    contour.reset();
    for (const i of field.changed) {
      const x = cellX(i),
        z = cellZ(i);
      if (!insideBox(S.box, x, z)) continue;
      if (
        S.objs.some(
          (o) =>
            !o.find &&
            o.exposed &&
            Math.abs(x - o.x) < (o.r || o.w / 2) &&
            h[i] <= -o.d + (o.r || o.h / 2) + 0.067,
        )
      )
        continue;
      if (state[i] !== 2 || h[i] >= -0.001 || h[i] < y - 0.003) continue;
      const err = h[i] + S.box.grade;
      const color = err < -TOL ? 0xff4928 : err <= TOL ? 0x28ef99 : 0xffba2e;
      const center = v(cellX(i), h[i] + 0.044, cellZ(i));
      const pts = corners.map((q, k) => at(i + q, y0(i, k) + 0.012).lerp(center, 0.113));
      contour.face(...pts, color, [0, 0, 1, 1]);
    }
    contour.commit();
  }
  function rebuild() {
    let repave = rev < 0;
    dirty.fill(0);
    for (const i of field.changed) {
      if (field.stamp[i] <= rev) continue;
      if ((state[i] === 2) !== !!(field.cut[i] || h[i] >= 0.003)) repave = true;
      for (let k = i - NX; k <= i + NX; k += NX) dirty[k - 1] = dirty[k] = dirty[k + 1] = 1;
    }
    rev = field.revision;
    dirt.reset();
    rocks.reset();
    if (repave) {
      street.reset();
      signs.reset();
      state.fill(0);
      for (const i of field.changed) {
        if (!field.cut[i] && h[i] < 0.003) continue;
        if (i % NX < 1 || i % NX > NX - 2 || i < NX || i >= n - NX) continue;
        for (let z = -NX; z <= NX; z += NX) {
          for (let x = -1; x <= 1; x++) state[i + x + z] ||= 1;
        }
        state[i] = 2;
      }
      pavement();
      street.commit();
      signs.commit();
    }
    for (const i of field.changed) if (state[i] === 2 && dirty[i]) smooth(i);
    for (const i of field.changed) {
      if (state[i] !== 2) continue;
      let patch = patches.get(i);
      if (patch && !dirty[i]) {
        dirt.append(patch);
        rocks.append(patch);
      } else {
        const face = dirt.count,
          chip = rocks.count;
        digCell(i);
        if (rocks.remember) {
          if (!patch) patches.set(i, (patch = {}));
          dirt.remember(face, patch);
          rocks.remember(chip, patch);
        }
      }
    }
    dirt.commit();
    rocks.commit();
    wet = -1;
  }
  function flood() {
    const line = waterLine(game);
    finish.damp(S, line);
    if (!Number.isFinite(line) || line >= 600) {
      pool.node.visible = false;
      return;
    }
    const y = (SURF - line) / PX;
    if (wet !== rev || Math.abs(lastWater - y) > 0.027) {
      pool.reset();
      for (const i of field.changed) {
        if (state[i] !== 2 || h[i] > y) continue;
        const shade = neighbours.map((step) => (h[i + step] >= y ? 0 : 0.75));
        pool.face(...corners.map((q) => at(i + q, 0)), 0xffffff, [0, 0, 0.7, 0.7]);
        const k = pool.count * 8 - 8;
        for (let c = 0; c < 4; c++) {
          pool.uv[k + 2 * c] = shade[c];
          pool.uv[k + 2 * c + 1] = shade[(c + 3) % 4];
        }
      }
      pool.commit();
      wet = rev;
      lastWater = y;
    }
    pool.node.position.y = y;
    pool.node.visible = pool.count > 0;
  }
  return () => {
    if (rev !== field.revision) rebuild();
    contact.update(S.xray || game.tool !== 1 ? null : S.tip);
    finish.locate(S);
    survey();
    flood();
  };
}
