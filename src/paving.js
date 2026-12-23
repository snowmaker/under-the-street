// Select the next strip from public paint and the surface. Do not read
// the index of grade cells here. An excluded cell would give away a pipe.
import { column, row, NX, cellX, cellZ, insideBox, TOL } from './field.js';
import { clip } from './controls.js';
import { polar, RIG } from './machine.js';
const { abs, min, max, hypot } = Math;

// After the hose locates the crossings, choose one shallow pass with
// material still above the lip. Only survey exposed metal and dry cells.
export function postLocateStrip(s) {
  const b = s.box,
    f = s.field;
  const known = s.objs.filter((o) => o.exposed && !o.find);
  if (!s.spec.inBox?.length || !s.spec.inBox.every((id) => known.some((o) => o.id === id))) return;
  const water = s.water > 1 ? (150 - s.maxDugY + s.water) / 20 : -Infinity;
  const high = [];
  for (let r = row(b.z1); r <= row(b.z2); r++)
    for (let c = column(b.x1); c <= column(b.x2); c++) {
      const i = r * NX + c,
        x = cellX(i),
        z = cellZ(i),
        y = f.h[i];
      if (!insideBox(b, x, z) || y < water || y <= -0.18) continue;
      high.push({ x, z, depth: y + 0.18 });
    }
  let best,
    score = 0;
  for (const patch of high) {
    const x = clip(patch.x, b.x1 + 0.64, b.x2 - 0.64),
      z = patch.z;
    // Include the heel and the draw toward the cab. Reserve a quarter
    // foot below the deepest normal skim (-0.63 ft) for stopping travel.
    const yaw = polar(s.arm.base, x, z).yaw;
    const sweep = RIG.half + abs(Math.sin(yaw)) * (b.z2 - z + 2.5) + 0.36;
    let gap = Infinity;
    for (const o of known) {
      const clearance = abs(o.x - x) - (o.r || o.w / 2);
      if (clearance < sweep && o.d - (o.r || o.h / 2) < 0.88) {
        gap = -Infinity;
        break;
      }
      gap = min(gap, clearance);
    }
    if (gap < 0) continue;
    let volume = 0;
    for (const p of high) if (abs(p.x - x) < RIG.half - 0.2 && p.z >= z) volume += p.depth;
    const value = volume * (1 + min(gap, RIG.half));
    if (value > score) {
      score = value;
      best = { x, z };
    }
  }
  return best;
}
export function nextStrip(s) {
  const b = s.box,
    f = s.field;
  if (s.stripPlan?.revision === f.revision) return s.stripPlan;
  const cx = (b.x1 + b.x2) / 2,
    cz = (b.z1 + b.z2) / 2;
  const marks = s.objs
    .flatMap((o) => (o.mark && !o.exposed ? [o.mark.x] : []))
    .concat(s.clues)
    .filter((x) => x >= b.x1 - 0.55 && x <= b.x2 + 0.55);
  let priority = Infinity,
    spots = 0,
    loose = 0,
    unbroken = 0,
    best;
  for (let r = row(b.z1); r <= row(b.z2); r++)
    for (let c = column(b.x1); c <= column(b.x2); c++) {
      const i = r * NX + c,
        x = cellX(i),
        z = cellZ(i);
      if (!insideBox(b, x, z)) continue;
      spots++;
      if (f.cut[i]) {
        if (
          f.h[i] > -b.grade + TOL &&
          !s.objs.some(
            (o) =>
              !o.find &&
              o.exposed &&
              abs(o.x - x) < (o.r || o.w * 0.5) &&
              f.h[i] <= -o.d + (o.r || o.h * 0.5) + 0.06,
          )
        )
          loose++;
        continue;
      }
      unbroken++;
      const delta = marks.reduce((m, x0) => min(m, abs(x0 - x)), 6);
      const score = delta + abs(z - cz) * 0.43 + 0.009 * (x - b.x1);
      if (score < priority) {
        priority = score;
        best = { x: clip(x, b.x1 + 0.64, b.x2 - 0.64), z };
      }
    }
  return (s.stripPlan = { revision: f.revision, x: best?.x ?? cx, z: best?.z ?? cz, spots, loose, unbroken });
}
