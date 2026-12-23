// Feet and cubic feet. The surface may move in either direction when a
// bucket opens a low pocket or an embankment falls in. Keep the quantity
// of water and solve again for its horizontal free surface.
import { AREA, CELL, NX, SLUMP, cellX, cellZ, setHeight, workArea, height } from './field.js';
import { clip } from './controls.js';
const { min, max, abs, hypot, pow } = Math;
export const rainPool = () => ({
  volume: 0,
  inflow: 0,
  drained: 0,
  overflow: 0,
  level: -Infinity,
  bottom: 0,
  area: 0,
  stress: 0,
  alert: false,
  revision: -1,
  lastFlow: -100,
});
const beside = [-1, 1, NX, -NX];
function capacity(f, pool) {
  let open = 0,
    low = 0,
    banks = 0,
    cells = 0;
  for (const i of f.changed) {
    const y = f.h[i];
    if (y >= 0) continue;
    open -= y;
    cells++;
    if (y < low) low = y;
    if (
      y < -1.1 &&
      (f.h[i + 1] > y + 1.084 || f.h[i - 1] > y + 1.084 || f.h[i + NX] > y + 1.084 || f.h[i - NX] > y + 1.084)
    )
      banks++;
  }
  pool.bottom = low;
  pool.area = cells * AREA;
  pool.capacity = open * AREA;
  pool.banks = banks;
  pool.revision = f.revision;
}
export function surface(f, pool) {
  if (pool.revision !== f.revision) capacity(f, pool);
  const water = min(pool.capacity, pool.volume);
  pool.overflow += pool.volume - water;
  pool.volume = water;
  if (water <= 0) return (pool.level = pool.bottom);
  // Starting at road height is an upper bound. Eliminate dry shelves
  // in batches, averaging the remaining depths. The interval only shrinks.
  let level = 0;
  for (let k = 0; k < 24; k++) {
    let total = water / AREA,
      wet = 0;
    for (const i of f.changed) {
      const y = f.h[i];
      if (y >= level) continue;
      total += y;
      wet++;
    }
    if (!wet) break;
    const y = min(0, total / wet);
    if (y >= level - 0.0000001) {
      level = y;
      break;
    }
    level = y;
  }
  return (pool.level = level);
}
function stain(s, pool) {
  const y = pool.level,
    band = clip(Math.round(255 + 10 * y), 1, 255);
  let change = false;
  for (const i of s.field.changed) {
    if (s.field.h[i] >= y) continue;
    const lo = Math.floor((cellX(i) - 0.5 * CELL) * 4),
      hi = Math.floor((cellX(i) + 0.5 * CELL) * 4);
    for (let k = lo; k <= hi; k++)
      if (s.watermarks[k] < band) {
        s.watermarks[k] = band;
        change = true;
      }
  }
  if (change) s.stainRevision++;
}
// Prefer a long, steep wet face. Slide an irregular wedge from that
// shoulder onto its own foot. Neither remove soil nor create it.
export function failBank(s, random, parts) {
  const f = s.field,
    pool = s.pool;
  let score = 0,
    front = 0,
    normal = 0;
  for (const i of f.changed) {
    if (f.h[i] > -1.07) continue;
    for (const d of beside) {
      const j = i + d;
      if (!workArea(cellX(j), cellZ(j)) || f.h[j] < f.h[i] + 1.06) continue;
      const interval = f.h[j] - max(f.tops[j % NX], f.h[i]);
      const wet = max(0, pool.level - f.h[i]);
      const candidate = interval * (0.79 + 0.53 * random()) * (0.7 + min(wet, 1.6));
      if (candidate > score && interval > 0.63) {
        score = candidate;
        front = i;
        normal = d;
      }
    }
  }
  if (!front) return false;
  const side = abs(normal) === 1 ? NX : 1;
  const impacts = [];
  let lo = Infinity,
    hi = -Infinity,
    deep = 0,
    count = 0,
    volume = 0;
  for (let k = -3; k <= 3; k++) {
    const toe = front + k * side,
      crest = toe + normal;
    if (!f.cut[toe] || !workArea(cellX(crest), cellZ(crest))) continue;
    const floor = f.h[toe],
      lip = f.h[crest];
    const a = lip - max(floor, f.tops[crest % NX]);
    if (a < 0.59) continue;
    const loss = min(1.14, a * (0.35 + random() * 0.11)) * (1 - 0.161 * abs(k));
    const moved = setHeight(f, crest, lip - loss, SLUMP);
    const back = toe - normal;
    const apron = f.cut[back] && f.h[back] < floor + 0.38 ? 0.28 : 0;
    if (apron) setHeight(f, back, f.h[back] + (apron * moved) / AREA, SLUMP);
    setHeight(f, toe, floor + ((1 - apron) * moved) / AREA, SLUMP);
    count += apron ? 3 : 2;
    volume += moved;
    if (floor < pool.level && moved > 0) {
      // A fracture may already be underwater. Use its own lip, not
      // street level, for the fall time of the first clay clod.
      const drop = max(0, lip - pool.level);
      impacts.push({
        x: cellX(toe),
        z: cellZ(toe),
        delay: Math.sqrt((2 * drop) / 32.174),
        speed: Math.sqrt(2 * 32.174 * drop),
        volume: moved,
      });
    }
    const x = cellX(crest),
      z = cellZ(crest),
      u = cellX(toe) - x,
      v = cellZ(toe) - z;
    lo = min(lo, x);
    hi = max(hi, x);
    deep = max(deep, -floor);
    for (let j = 0; j < 9; j++)
      parts.push({
        x: x + u * 0.46 + (random() - 0.5) * CELL,
        y: lip + 0.064 + 0.128 * random(),
        z: z + v * 0.46 + (random() - 0.5) * CELL,
        vx: u * (1 + random() * 5.05) + (random() - 0.5) * 1.66,
        vz: v * (1 + random() * 5.05) + (random() - 0.5) * 1.66,
        vy: 0.22 + random() * 3.67,
        l: 0.36 + random() * 0.21,
        size: 0.036 + 0.159 * random() ** 2,
        aspect: 0.6 + 0.38 * random(),
        c: random() < 0.31 ? 0x4f473e : 0x8b5f46,
      });
  }
  if (!count) return false;
  s.caves++;
  s.slump = {
    left: lo,
    right: hi,
    x: cellX(front),
    z: cellZ(front),
    depth: deep,
    count,
    volume,
    surface: pool.level,
    impacts,
    delay: impacts.length ? Math.min(...impacts.map((p) => p.delay)) : 0,
    time: s.t,
  };
  return true;
}
function enterWater(s, old, dt, pool, events) {
  const p = s.tip,
    level = pool.level;
  if (!old || p === old || (s.wakes[0] && s.t - s.wakes[0].time < 0.15)) return;
  if (p.y > level === old.y > level) return;
  const clearance = level - height(s.field, p.x, p.z);
  if (clearance < 0.036) return;
  const strength = clip(abs((p.y - old.y) / dt) * 0.19, 0.07, 1) * clip(clearance * 1.92, 0.18, 1);
  s.wakes.unshift({
    x: p.x,
    z: p.z,
    height: level,
    time: s.t,
    vx: (p.x - old.x) / dt,
    strength,
    down: old.y > level ? 1 : -1,
  });
  if (s.wakes.length > 2) s.wakes.pop();
  if (strength > 0.27) events.onEffect?.(old.y > level ? 'plunge' : 'runoff', s, strength);
}
export function runoff(s, dt, old, events, say, random, parts) {
  const f = s.field,
    pool = s.pool;
  if (!s.scene.rain || s.done || s.rodeo) return;
  if (f.revision !== pool.revision) capacity(f, pool);
  if (!pool.area) return;
  const rain = dt * (0.021 + 0.00164 * min(28, pool.area));
  pool.inflow += rain;
  pool.volume += rain;
  surface(f, pool);
  let wet = pool.level - pool.bottom;
  const wetFace = pool.banks >= 2;
  if (!wetFace || wet < 0.186) {
    // A deliberate pump-down stabilizes a nearly drained bank.
    // Moving the nozzle to dry land alone cannot reset the timer.
    const relief = s.t - pool.lastFlow < 2.85 ? 0.226 : 0.021;
    pool.stress = max(0, pool.stress - dt * relief);
  } else {
    const pressure = clip((wet - 0.164) / 1.12, 0, 1.96);
    pool.stress = min(1, pool.stress + dt * (0.00264 + 0.0139 * pow(pressure, 1.53)));
  }
  if (!pool.alert && pool.stress > 0.74) {
    pool.alert = true;
    if (s.t - s.hitTime > 2.1)
      say(
        s.spec.tools.includes(2)
          ? 'Bank slipping. Press 2 to blast and vacuum.'
          : 'Bank slipping · Finish the cut soon',
        3.15,
      );
  }
  if (pool.stress < 0.4) pool.alert = false;
  if (pool.stress >= 1) {
    if (failBank(s, random, parts)) {
      surface(f, pool);
      wet = pool.level - pool.bottom;
      s.shake = 0.295;
      events.onEffect?.('slump', s);
      say('Cave-in · Clear the fallen soil' + (s.caves === 1 ? ' · −1 star' : ''), 3.53);
    }
    pool.stress = 0;
    pool.alert = false;
  }
  s.water = max(0, 20 * wet);
  s.maxDugY = 150 - 20 * pool.bottom;
  if (s.water > 1) {
    stain(s, pool);
    enterWater(s, old, dt, pool, events);
  }
}
