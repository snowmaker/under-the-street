// One sweep looks four feet to either side. Echoes are anonymous.
// A remembered return is only ever created by a charged scan.
export const archOffset = (dx) => Math.hypot(dx, 1) - 1;
export function echoes(s, px) {
  const out = [];
  for (const o of s.objs) {
    if (Math.abs(o.G.cx - px) > 80) continue;
    const q = o.G;
    const crown = q.t === 'circle' ? q.R : q.t === 'rect' ? q.hh : q.b;
    out.push({ x: o.x, depth: (q.cy - 150 - crown) / 20 });
  }
  return out;
}
export function scanLog(s, px) {
  const a = s.cart;
  const points = echoes(s, px);
  const x = px / 20;
  const bar = { x, time: s.t, points };
  a.passes++;
  a.last = bar;
  for (const point of points) if (!a.targets.some((p) => p.x === point.x)) a.targets.push(point);
  for (const slot of a.route) {
    if (Math.abs(slot.x - x) <= 0.41) slot.hit = true;
  }
  return points.length;
}
export function cart(s) {
  const b = s.box;
  const n = Math.ceil((b.x2 - b.x1) / 7.15);
  const route = Array.from({ length: n }, (_, i) => ({
    x: b.x1 + ((b.x2 - b.x1) * (i + 0.5)) / n,
    hit: false,
  }));
  return { x: route[0].x, z: b.z1 - 2.257, trigger: false, passes: 0, targets: [], route, last: null };
}
export function radarHint(s) {
  const a = s.cart;
  const aim = (code, text, hold = false, fine = false) => ({ code, text, hold, fine });
  const todo = a.route.find((slot) => !slot.hit);
  if (!todo) return aim('Digit1', 'skim above the echoes');
  const dx = todo.x - a.x;
  if (Math.abs(dx) < 0.375) return aim('Space', 'scan here · +5 min');
  return aim(dx < 0 ? 'KeyA' : 'KeyD', 'move the scanner', true, Math.abs(dx) < 1.65);
}
