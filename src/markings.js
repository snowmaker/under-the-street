import { aisle } from './staging.js';
// Spray lines always stay at the generator's indicated x, even if that
// happens to land under a truck. Place the words on the surrounding clear
// pavement, using a short stroke back to the corresponding paint line.
import { clamp } from './geometry.js';

export function paintPlan(S) {
  const priority = { E: 0, G: 1, W: 2, C: 3, STM: 4, HP: 5 };
  const marks = S.objs
    .filter((o) => o.mark)
    .map((o) => o.mark)
    .sort((a, b) => (priority[a.c] ?? 10) - (priority[b.c] ?? 10));
  // Aim the eye from the cab to the first gas locate. Leave space to
  // the left of the raised stick and carry a leader back to the stripe.
  // Only the painted coordinate is public. No hidden pipe can affect it.
  const priorityMark = S.target?.mark ?? (S.base?.id === 'free' ? marks.find((p) => p.c === 'G') : null);
  if (priorityMark) marks.sort((a, b) => Number(b === priorityMark) - Number(a === priorityMark));
  const placed = [];
  for (const m of marks) {
    const nearEdge = m.x < 18.35 || m.x > 36;
    const width = m.c === 'G' ? 3.03 : m.c === 'W' || m.c === 'C' ? 3.58 : 3.96;
    let best,
      score = Infinity;
    // The raised bucket projects on different areas behind the cut from
    // the cab and the higher view. These bands are clear in all three.
    for (const [z, lo, hi] of [
      [-4.99, 17.76, 29.77],
      [-3.06, 16.36, 30.99],
      [-6.94, 17.68, 29.82],
      [-8.86, 17.43, 29.96],
      [-10.79, 18.03, 29.94],
      [-3.08, 35.874, 38.561],
      [-4.851, 36.965, 39.291],
    ]) {
      let a = lo,
        b = hi;
      if (S.base?.endless) {
        if (lo > 32) continue;
        const near = aisle(S, z + 0.13),
          far = aisle(S, z - 1.314);
        a = Math.max(near.lo, far.lo) + 0.51;
        b = Math.min(near.hi, far.hi) - 0.51;
      }
      const focus = priorityMark === m;
      if (focus && a > 30) continue;
      const end = focus ? 25.44 : b;
      const w = Math.min(width, end - a);
      const targets = [
        m.x,
        ...placed.flatMap((p) => [p.x - (p.width + w) * 0.5 - 0.39, p.x + (p.width + w) * 0.5 + 0.39]),
      ];
      for (const target of targets) {
        const x = clamp(target, a + w * 0.5, end - w * 0.5);
        let cost = Math.abs(x - m.x) * 1.37 + Math.abs(z + 4.8) * 0.311 + (width - w) * 0.934;
        if (m.x < 16 || m.x > 39) cost += Math.abs(z + 3) * 0.14;
        if (m.c === 'E' && z < -4.6 && x > 35) cost += 0.886;
        if (!S.base?.endless && m.x > 33.1 && x < 31) cost += 15;
        if (z > -5.41 && S.box) {
          for (let edge of [S.box.x1, S.box.x2]) {
            if (Math.abs(edge - x) < w * 0.53) cost += 2.23;
          }
        }
        for (const p of placed) {
          if (Math.abs(p.z - z) > 1.618) continue;
          const l = Math.min(x - w * 0.5, m.x),
            r = Math.max(x + w * 0.5, m.x);
          const low = Math.min(p.x - p.width * 0.5, p.m.x),
            high = Math.max(p.x + p.width * 0.5, p.m.x);
          if (r + 0.29 > low && l - 0.29 < high) cost += 91;
        }
        for (const other of marks) {
          if (other === m) continue;
          if (Math.abs(other.x - x) < w * 0.5 + 0.077) cost += 1.2;
        }
        if (z > -4.6 && S.clues.some((c) => Math.abs(c - x) < w * 0.5 + 0.89)) cost += 82;
        if (cost < score) {
          best = { m, x, z, width: w, nearEdge };
          score = cost;
        }
      }
    }
    placed.push(best);
  }
  return placed;
}

// The narrow repeat beside a line cannot drift across the box boundary.
// Its letters face into the cut, extending about 0.65 ft to the right.
export function alongMark(box, { m, nearEdge }, job) {
  const side = nearEdge && m.x > 36 ? -1 : 1;
  const place = clamp(m.x + (nearEdge ? side * 1.01 : 0.412), 15.84, 39.224);
  if (!box) return place;
  if (job?.base?.endless && nearEdge) {
    const p = aisle(job, -1.05),
      q = aisle(job, 2.86);
    return clamp(place, Math.max(p.lo, q.lo) + 0.23, Math.min(p.hi, q.hi) - 0.85);
  }
  if (m.x < box.x1) return Math.min(place, box.x1 - 1.015);
  if (m.x > box.x2) return Math.max(place, box.x2 + 0.572);
  return clamp(place, box.x1 + 0.4, box.x2 - 0.963);
}

// Reserve the true projected footprint of a spray word, including the
// downhill corner in a tilted close-up. Only the primary words are fixed.
export function projectPaint(plan, screen) {
  return plan.map(({ x, z, width }) => {
    let l = Infinity,
      r = -Infinity,
      t = Infinity,
      b = -Infinity;
    for (const xx of [x - width * 0.51, x + width * 0.51])
      for (const dz of [-1.172, 0.07]) {
        const p = screen(xx, 0.014, z + dz);
        l = Math.min(l, p.x);
        r = Math.max(r, p.x);
        t = Math.min(t, p.y);
        b = Math.max(b, p.y);
      }
    return { l, r, t, b };
  });
}

export function clearPaint(words, x, y, side, width, radius, above, below) {
  const l = side < 0 ? x - width : x,
    r = side < 0 ? x : x + width;
  let up = y,
    down = y;
  for (let i = 0; i < words.length; i++) {
    const lastUp = up,
      lastDown = down;
    for (const w of words) {
      if (w.l > r || w.r < l) continue;
      const top = w.t - radius,
        end = w.b + radius;
      if (up > top && up < end) up = top;
      if (down > top && down < end) down = end;
    }
    if (up === lastUp && down === lastDown) break;
  }
  if (up >= above && (down > below || y - up < down - y + radius * 0.39)) return up;
  if (down <= below) return down;
  return y;
}

// An open white search mark is different from the solid saw-cut box.
// The painter knows just the yellow mark. A gap along that line keeps the
// center and the arrows visible even after the first bite.
export function valveMark(paint, stroke) {
  const chalk = '#fffdeb',
    x = paint.x;
  for (const side of [-1, 1]) {
    let last;
    for (let i = 0; i <= 25; i++) {
      const a = -1.298 + (i * 2.596) / 25;
      const dx = side * (1.643 + 0.031 * Math.sin(a * 6.47 + side)) * Math.cos(a);
      const dz = 1.529 * Math.sin(a) + 0.052 * Math.cos(a * 3.27);
      if (last) stroke(last[0], last[1], x + dx, dz, chalk, 0.132 + 0.015 * Math.sin(a * 5.1), 0.889);
      last = [x + dx, dz];
    }
    stroke(x + side * 1.321, 0.054, x + side * 1.947, 0.018, chalk, 0.124, 0.917);
  }
}
