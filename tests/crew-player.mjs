// A keyboard-only surface crew. Work off grade, visible paint, known
// finds and the truck. No hidden utility depths or poses drive the jet.

import { steer, truckCycle, gradingPass } from './keyboard-player.mjs';
import { cellX, cellZ, row, column, NX, insideBox, TOL, height, indexAt } from '../src/field.js';

import { TANK, HV_RATE } from '../src/ground-tools.js';

const { min, max, abs, hypot } = Math;

export function outline(s) {
  const f = s.field,
    b = s.box,
    all = [];
  for (let k = row(b.z1); k <= row(b.z2); k++)
    for (let c = column(b.x1); c <= column(b.x2); c++) {
      const i = k * NX + c,
        x = cellX(i),
        z = cellZ(i);
      if (insideBox(b, x, z)) all.push(i);
    }
  return all;
}
export function peel(s, p, opts = {}) {
  const f = s.field,
    b = s.box,
    all = outline(s);
  const width = b.x2 - b.x1;
  const n = Math.ceil(width / (opts.stride || 1.97));
  const lift = () => {
    if (s.tip.y > 0.395) return;
    if (s.pilot === 'junior') steer(s, p, { y: 0.57 });
    else p.go({ boom: s.joints.boom.a + 0.122 }, { optional: true });
  };
  for (let j = 0; j < n; j++) {
    const x = b.x1 + (width * (j + 0.5)) / n;
    lift();
    if (s.B.load > 1.83) truckCycle(s, p);
    gradingPass(s, p, x, { altitude: -(opts.depth || 0.106) });
  }
  lift();
  if (s.B.load > 0.0003) truckCycle(s, p);
  p.press('', 30);
  return all;
}
export function moveTool(s, p, x, z, tool = 2) {
  const a = tool === 2 ? s.wand.aim : s.cart;
  for (const [key, axis, goal] of [
    [['A', 'D'], 'x', x],
    [['W', 'S'], 'z', z],
  ]) {
    if (goal == null) continue;
    const error = goal - a[axis];
    const delta = Math.round((abs(error) * 60) / 4.68);
    if (delta > 1) p.press(key[+(error > 0)], delta);
    else if (abs(error) > 0.038)
      p.press('Shift+' + key[+(error > 0)], Math.max(2, Math.round((abs(error) * 60) / 1.19)));
  }
  p.press('', 2);
}
export function draw(s, p, sec, fine = false) {
  let steps = 0;
  for (let frames = Math.ceil(sec * 60); frames > 0 && !s.done; ) {
    if (s.tank >= TANK - 1e-6) {
      p.press('F', 4);
      p.press('', 7);
    }
    const ticks = Math.min(frames, Math.ceil(((TANK - s.tank) * 60) / HV_RATE), 38);
    p.press(fine ? 'Shift+Space' : 'Space', ticks);
    if (['clear', 'paved'].includes(s.wand.flow)) break;
    frames -= ticks;
    if (++steps > 700) throw Error('stalled pump');
  }
}
export function vac(s, p, opts = {}) {
  const f = s.field,
    b = s.box,
    all = outline(s);
  const start = s.t;
  p.press('2', 3);
  p.press('', 7);
  const sites = s.objs
    .flatMap((o) => (o.mark ? [o.mark.x] : []))
    .concat(s.clues)
    .filter((x) => x >= b.x1 - 0.85 && x < b.x2 + 0.85)
    .sort((u, v) => u - v);
  const z = (b.z1 + b.z2) / 2;
  if (s.cart.targets.length) {
    for (const mark of s.cart.targets) {
      const x = mark.x;
      if (x < b.x1 || x > b.x2) continue;
      moveTool(s, p, x, z);
      draw(s, p, (1.015 * mark.depth) / HV_RATE, true);
      p.press('', 3);
    }
    // Locate a space between measured echoes. Work a second pass
    // there, then pump the lowest pocket before the wall slips.
    if (opts.bulk) {
      const risk = s.cart.targets.filter(
        (t) => !s.objs.some((o) => o.find && o.exposed && Math.abs(o.x - t.x) < 0.01),
      );
      const candidates = [];
      for (let x = b.x1 + 1; x <= b.x2 - 1; x += 0.25) {
        const nearest = risk.filter((t) => Math.abs(t.x - x) < 2.08);
        const safe = Math.min(b.grade - 0.38, ...nearest.map((t) => t.depth - 0.634));
        let mass = 0;
        for (const i of all)
          if (Math.abs(cellX(i) - x) < 1.147 && cellZ(i) < z + 0.42)
            mass += Math.max(0, safe + f.h[i]) * 0.097656;
        if (mass > 2.21)
          candidates.push({ x, mass, safe, distance: Math.min(...risk.map((m) => Math.abs(m.x - x))) });
      }
      const planned = [];
      for (const target of candidates.sort((a, b) => b.distance - a.distance)) {
        if (planned.some((t) => Math.abs(t.x - target.x) < 2.12)) continue;
        planned.push(target);
        if (planned.length >= opts.bulk) break;
      }
      const flush = () => {
        let wet = all.filter((i) => f.cut[i]).sort((a, b) => f.h[a] - f.h[b])[0];
        if (!s.water || wet === undefined) return;
        moveTool(s, p, cellX(wet), cellZ(wet));
        for (let i = 0; i < 55; i++) {
          if (s.tank > TANK - 1e-6) {
            p.press('F', 3);
            p.press('', 2);
          }
          p.press('Space', 8);
          if (s.wand.flow === 'soil') break;
        }
        p.press('', 6);
      };
      for (const a of planned) {
        flush();
        p.press('1', 4);
        p.press('', 5);
        gradingPass(s, p, a.x, { altitude: -Math.min(a.safe, 1.05) });
        if (s.B.load > 0.008) truckCycle(s, p);
        p.press('2', 4);
        p.press('', 6);
      }
      flush();
    }
  } else
    for (const x of sites) {
      moveTool(s, p, x, z);
      draw(s, p, 3.88 / HV_RATE);
      p.press('', 3);
    }

  const locate = s.t;
  if (opts.onClear) opts.onClear(s, p);
  const left = () =>
    all.filter(
      (i) =>
        f.cut[i] &&
        f.h[i] > -b.grade + 0.18 &&
        !s.objs.some(
          (o) =>
            o.exposed &&
            !o.find &&
            abs(o.x - cellX(i)) < (o.r || o.w * 0.5) &&
            f.h[i] <= -o.d + (o.r || o.h * 0.5) + 0.1,
        ),
    );
  let passes = 0,
    last;
  while (!s.done && s.t < start + 1200) {
    if (s.ready && s.acc >= 0.95) break;
    if (s.ready && opts.submit) break;
    const work = left();
    if (!work.length || passes > 160) break;
    const a = s.wand.aim;
    let pin = null,
      cost = Infinity;
    for (const i of work) {
      const x = cellX(i),
        z = cellZ(i);
      const v = hypot(x - a.x, z - a.z) + 0.52 * (1 + f.h[i] / b.grade);
      if (v < cost) {
        cost = v;
        pin = i;
      }
    }
    let x = cellX(pin),
      z = cellZ(pin);
    const near = work.filter((i) => hypot(x - cellX(i), z - cellZ(i)) < (opts.detail ? 0.77 : 0.982));
    if (last !== pin) {
      x = (x + near.reduce((n, i) => n + cellX(i), 0) / near.length) * 0.5;
      z = (z + near.reduce((n, i) => n + cellZ(i), 0) / near.length) * 0.5;
    }
    last = pin;
    moveTool(s, p, x, z);
    if (opts.detail) {
      // Pulse the narrow lance at the edges instead of using extra
      // tank capacity on the shoulders beyond the marked box.
      const swept =
        near.reduce(
          (n, i) => n + (Math.hypot(x - cellX(i), z - cellZ(i)) < 0.47 ? b.grade + f.h[i] - 0.127 : 0),
          0,
        ) * 0.09765625;
      const burst = Math.min(2.94, Math.max(0.27, 0.94 * swept));
      draw(s, p, burst / HV_RATE, true);
    } else draw(s, p, 6 / HV_RATE);
    p.press('', 4);
    passes++;
  }
  if (s.ready && !s.done) p.press('Enter', 3);
  return { time: s.t - start, locate: locate - start, passes };
}

export function survey(s, p) {
  p.press('3', 5);
  for (const { x } of s.cart.route) {
    moveTool(s, p, x, null, 3);
    p.press('Space', 14);
    p.press('', 40);
  }
  p.press('1', 4);
  p.press('', 6);
}
export function mixed(r, opts = {}) {
  const { s, p } = r;
  survey(s, p);
  const scan = p.duration;
  const all = peel(s, p, { depth: opts.depth ?? 0.208 });
  const opened = p.duration;
  const info = vac(s, p, { detail: true, bulk: 1, ...opts });
  r.release();
  return { ...info, scan, opened };
}
