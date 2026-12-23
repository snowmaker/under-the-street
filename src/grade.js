// Ground samples projected into the survey. Only the exposed surface
// is available. A hidden service can never tell the player where to dig.
import { CELL, cellX, cellZ, TOL } from './field.js';
import { PX, SURF } from './simulation.js';
export function dryRuns(S, water, emit) {
  if (!S.box || !S.field) return;
  for (const i of S.field.targets) {
    const depth = -S.field.h[i],
      x = cellX(i);
    if (SURF + PX * depth > water || depth < S.box.grade - TOL) continue;
    emit(x - CELL / 2, x + CELL / 2, depth > S.box.grade + TOL ? -1 : 1);
  }
}
export function highPatch(S, water = Infinity) {
  if (!S.box || !S.field || S.done || S.progress < 0.25) return;
  let high = TOL,
    best = -1;
  for (const i of S.field.targets) {
    const y = S.field.h[i];
    if (y + S.box.grade > high && SURF - y * PX < water) {
      high = y + S.box.grade;
      best = i;
    }
  }
  if (best >= 0) return { x: cellX(best), z: cellZ(best), depth: -S.field.h[best], high };
}
// The shoulder cameras face the whole work plane. An oblique photographic
// lens can cut through it. Never connect a projected point behind the eye
// to one in front: that draws the complementary segment through the sky.
export const inFront = (p) => p.z >= -1 && p.z <= 1 && Number.isFinite(p.x + p.y);
export function projectTape(screen, left, right, grade) {
  const a = screen(left, -grade),
    b = screen(right, -grade);
  const l = inFront(a),
    r = inFront(b);
  if (l && r) return [a, b];
  if (!l && !r) return null;
  let near = l ? left : right,
    far = l ? right : left;
  for (let i = 0; i < 14; i++) {
    const x = (near + far) * 0.5;
    if (inFront(screen(x, -grade))) near = x;
    else far = x;
  }
  const end = screen(near, -grade);
  return l ? [a, end] : [end, b];
}

// A recorded crossing is a horizontal survey fix on the grade tape. Use
// the actual line position only after the crew has uncovered the utility.
// Never consult depth, the condition of the floor or unopened ground.
const tags = {
  gas: ['G', '#ffdb30'],
  water: ['W', '#60b7ff'],
  fiber: ['F', '#ff943a'],
  electric: ['E', '#ff6a51'],
  steam: ['S', '#ffe993'],
  awss: ['HP', '#76ceff'],
  deadduct: ['U', '#e8d9bf'],
};
export function surveyFixes(S, screen, scale) {
  if (!S.box || S.done) return [];
  const { x1, x2, grade } = S.box;
  const fixes = [];
  for (const o of S.objs) {
    if (!o.exposed || o.find || o.x < x1 || o.x > x2) continue;
    const p = screen(o.x, -grade);
    if (!inFront(p)) continue;
    const [text, color] = tags[o.id] || tags.deadduct;
    fixes.push({ x: p.x, y: p.y, text, color });
  }
  // If two pipes pass over one another, keep the true x of both
  // crossings. Put the second notch on the opposite side of the scale.
  const ordered = fixes.slice().sort((a, b) => a.x - b.x);
  let prev;
  for (const fix of ordered) {
    fix.width = (fix.text.length > 1 ? 25 : 17) * scale;
    const spacing = prev && (fix.width + prev.width) / 2 + 3.1;
    fix.side = prev?.side === 1 && fix.x - prev.x < spacing ? -1 : 1;
    prev = fix;
  }
  for (const fix of fixes) {
    const space = fixes.reduce(
      (d, f) => (f === fix || f.side !== fix.side ? d : Math.min(d, Math.abs(f.x - fix.x))),
      Infinity,
    );
    if (space < fix.width + 3.1) fix.width = 0;
    fix.radius = Math.max(0.5, Math.min(6.4 * scale, (space - 3.1) * 0.5));
  }
  return fixes;
}
