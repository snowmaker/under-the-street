import { CS, PX } from './simulation.js';
import { clamp } from './geometry.js';
import { LABEL, INK, SOIL_TAG } from './geology.js';
import { CARDS } from './content.js';

// Most streets fit on the first grid. Only retry crowded labels at
// smaller fractions of the row height and the individual caption width.
function offsets(count, divisor, extra) {
  const steps = [...Array.from({ length: count }, (_, i) => (i + 1) / divisor), ...extra];
  return [0, ...steps.flatMap((x) => [x, -x])];
}
const grids = [
  {
    rows: [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6, -6, 7, -7],
    columns: [
      0, -0.28, 0.28, -0.55, 0.55, -0.78, 0.78, -1.06, 1.06, -1.31, 1.31, -1.61, 1.61, -2, 2, -2.4, 2.4, -3,
      3,
    ],
  },
  { rows: offsets(12, 3, [4.5, 5, 6, 7]), columns: offsets(10, 6, [2, 2.4, 3]) },
  { rows: offsets(20, 5, [4.5, 5, 6, 7]), columns: offsets(16, 9, [2, 2.4, 3]) },
];

// Trace the excavated face, including the step at every change of
// depth. An open span on either side of intact pavement stays separate.
export function sectionPath(profile, line) {
  const unit = CS / PX;
  let depth = 0;
  for (let i = 0; i <= profile.length; i++) {
    const next = profile[i] || 0;
    if (next === depth) continue;
    if (depth === 0) line(i * unit, 0, true);
    else line(i * unit, depth, false);
    line(i * unit, next, false);
    depth = next;
  }
}
function measuredCut(ctx, project, data, s) {
  if (!data.profile.some(Boolean)) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // The lip of the parked tool passes in front of the measured section.
  // Keep the line on the visible wall, never on the steel or teeth.
  if (data.resting) {
    const a = data.resting;
    const l = project(a.x + 1.448, a.y + 2.52, a.z);
    const r = project(a.x - 1.448, a.y - 0.151, a.z);
    ctx.beginPath();
    ctx.rect(-30, -30, 24000, 24000);
    ctx.rect(Math.min(l.x, r.x) - 1.7 * s, l.y, Math.abs(l.x - r.x) + 3.4 * s, r.y - l.y + 1.2 * s);
    ctx.clip('evenodd');
  }
  // A thumbnail find can sit on the very step we are tracing. Keep it
  // readable, as with the teeth, without moving either measured endpoint.
  for (const f of data.finds ?? []) {
    const pt = project(f.x, -f.d, f.face);
    const edge = project(f.x + 0.417, -f.d - 0.486, f.face);
    ctx.beginPath();
    ctx.rect(-30, -30, 24000, 24000);
    const rx = Math.max(4 * s, Math.abs(pt.x - edge.x)),
      ry = Math.max(6 * s, Math.abs(pt.y - edge.y));
    ctx.rect(pt.x - rx, pt.y - ry, rx * 2, ry * 2);
    ctx.clip('evenodd');
  }
  if (data.box) {
    const { x1, x2, grade } = data.box;
    const a = project(x1, -grade, -2.34),
      b = project(x2, -grade, -2.34);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = 1.21 * s;
    ctx.strokeStyle = '#eee9d1c4';
    ctx.setLineDash([5.6 * s, 4.2 * s]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  const top = [];
  sectionPath(data.profile, (x, d, begin) => {
    const a = project(x, -d, -2.34);
    if (!d) top.push(a);
    if (begin) ctx.moveTo(a.x, a.y);
    else ctx.lineTo(a.x, a.y);
  });
  ctx.strokeStyle = '#100d0ab8';
  ctx.lineWidth = 3.79 * s;
  ctx.stroke();
  ctx.strokeStyle = '#fff8d9f1';
  ctx.lineWidth = 1.58 * s;
  ctx.stroke();
  for (const { x, y } of top) {
    ctx.beginPath();
    ctx.moveTo(x - 4 * s, y);
    ctx.lineTo(x + 4 * s, y);
    ctx.strokeStyle = '#fff0be';
    ctx.lineWidth = 2.47 * s;
    ctx.stroke();
  }
  ctx.restore();
}

// In portrait a full layer name inside the block could span half a
// cistern. Keep short ticks on the face, with a compact key above the
// field list. Two rows also fit when an extra dune lies above the cove.
function portraitStrata(ctx, data, project, w, h, occupied, bar, sm, indexTop) {
  const bands = data.soil.filter((p) => p.k !== 'asphalt');
  const stripes = { dune: '#d1ae78', fill: '#d6caad', mud: '#73979c', rubble: '#c3815d', cove: '#a68b75' };
  const entries = [],
    items = [];
  sm = Math.min(13, Math.max(11, Math.round(w / 36)));
  ctx.font = 'bold ' + sm + 'px monospace';
  const pad = 10;
  ctx.fillStyle = '#e2c99977';
  ctx.fillRect(
    3,
    project(26, 0, -2.33).y,
    1,
    project(26, -bands.at(-1).from, -2.33).y - project(26, 0, -2.33).y + 5,
  );
  let width = 0;
  for (const { from, k } of bands) {
    const tick = project(26, -from, -2.33).y;
    const ink = stripes[k] || '#a89e92';
    ctx.fillStyle = '#000b';
    ctx.fillRect(3, tick - 2, 17, 4);
    ctx.fillStyle = ink;
    ctx.fillRect(3, tick - 1, 15, 2);
    ctx.fillRect(3, tick - 3, 2, 6);
    const text = from + '′ ' + SOIL_TAG[k].toUpperCase();
    const item = ctx.measureText(text).width + pad + 6;
    items.push({ text, ink, item });
    width += item;
  }
  if (width <= w - 24) entries.push({ row: items, width });
  else {
    let at = 0,
      cost = Infinity,
      offset = 0;
    for (let j = 0; j < items.length - 1; j++) {
      offset += items[j].item;
      const jump = Math.abs(width - 2 * offset);
      if (jump < cost) {
        cost = jump;
        at = j + 1;
      }
    }
    for (const row of [items.slice(0, at), items.slice(at)]) {
      entries.push({ row, width: row.reduce((x, r) => x + r.item, 0) });
    }
  }
  const bottom = (indexTop ?? h - Math.min(h * 0.32, 321) - 10) - 8;
  const step = sm + 8;
  let y = bottom - step * entries.length;
  for (const line of entries) {
    let x = Math.round((w - line.width) * 0.5);
    bar(x - 4, y, line.width + 8, step - 1, 'rgba(7,11,13,.89)', 4);
    occupied.push([x - 4, y, line.width + 8, step - 1]);
    for (const { text, ink, item } of line.row) {
      ctx.fillStyle = ink;
      ctx.fillRect(x + 3, y + 4, 3, step - 9);
      ctx.fillStyle = '#eee3d2';
      ctx.fillText(text, x + pad, y + step / 2);
      x += item;
    }
    y += step;
  }
}

export function geologicalLabels(ctx, project, data, w, h, scale, show = true, selected, indexTop) {
  if (!data || !show) return;
  const font = selected ? 12 : Math.max(11, Math.round(11.5 * scale)),
    sm = Math.max(10, Math.round(10.5 * scale));
  const fieldLimit = selected ? Math.min(h * 0.668, (indexTop ?? h) - 3) : h;
  const a = project(26, 0, -2.33);
  const y0 = a.y;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + sm + 'px monospace';
  const occupied = [];
  measuredCut(ctx, project, data, scale);
  function bar(x, y, ww, hh, color, corner = 4) {
    ctx.beginPath();
    ctx.roundRect(x, y, ww, hh, corner);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const left = 13 * scale;
  let nextLayer = 0;
  const intervals = data.pockets
    .filter((p) => p.a != null && p.b != null)
    .map((p) => {
      const x = project(p.b, -p.d, -2.56).x;
      const { y: t } = project(p.x, -p.d + p.hh, -2.56);
      const { y: b } = project(p.x, -p.d - p.hh, -2.56);
      return { x, t, b };
    })
    .sort((a, b) => a.t - b.t);
  // Discrete ticks track the projected depths at the face, even on the deep camera.
  if (selected) portraitStrata(ctx, data, project, w, h, occupied, bar, sm, indexTop);
  else
    for (const layer of data.soil) {
      const { from, to, k } = layer;
      if (k === 'asphalt') continue;
      const tick = project(26, -from, -2.33).y;
      let y = Math.max(nextLayer, tick);
      const txt = (from === 0.6 ? '0.6' : from) + '′  ' + SOIL_TAG[k].toUpperCase();
      const width = ctx.measureText(txt).width + 16 * scale;
      for (const run of intervals) {
        if (run.x > left + width + 6 * scale || run.b < y - 4 * scale || run.t > y + 23 * scale) continue;
        y = run.b + 4.2 * scale;
      }
      nextLayer = y + 19 * scale + 2;
      if (y > h - 24) continue;
      if (y > tick + 0.5) {
        ctx.fillStyle = 'rgba(245,226,199,.69)';
        ctx.fillRect(left - 3.5 * scale, tick, 1.3, y - tick + 7 * scale);
        ctx.fillRect(left - 3.5 * scale, tick, 15 * scale, 1.43);
        ctx.fillRect(left - 3.5 * scale, y + 7 * scale, 3.5 * scale, 1.05);
      }
      bar(left, y, width, 19 * scale, 'rgba(14,15,16,.78)', 3);
      ctx.fillStyle = '#e6d7bd';
      ctx.fillText(txt, left + 8 * scale, y + 10 * scale);
      ctx.fillStyle = 'rgba(245,226,199,.48)';
      ctx.fillRect(left, y, width, 1.2);
      occupied.push([left, y, width, 19 * scale]);
    }
  if (selected) {
    for (const p of data.pockets) {
      const pt = project(p.o?.x ?? p.anchor ?? p.x, -p.d, p.face ?? -2.56);
      const active = p === selected;
      if (pt.y >= fieldLimit) continue;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, active ? 9 : p.o?.find ? 2.15 : 3.25, 0, Math.PI * 2);
      ctx.lineWidth = active ? 2.2 : 1.1;
      const color = '#' + p.color.toString(16).padStart(6, '0');
      ctx.strokeStyle = active ? color : '#171316';
      ctx.fillStyle = active ? '#1012165c' : color;
      ctx.fill();
      ctx.stroke();
    }
    scale = 1.04;
  }
  const items = selected ? [selected] : data.pockets.slice();
  // The hull sits right at the foot of the deep cut. Reserve its only
  // clear lower margin before routing the higher, more flexible labels.
  const priority = (p) => (p.hull ? 3 : p.real ? 2 : p.id === 'find' ? 1 : 0);
  items.sort((p, q) => priority(q) - priority(p));
  // There is room on a laptop for separate marks on distant examples
  // of the same find. On a small display use a single shared caption.
  const sharedSpan = Math.min(w * 0.33, (h >= 500 && w >= 912 ? 164 : 289) * scale);
  const groups = [];
  for (const p of items) {
    const raw = project(p.o?.x ?? p.anchor ?? p.x, -p.d, p.face ?? -2.56);
    if (raw.x < 0 || raw.x > w || raw.y > h - 12) continue;
    const same =
      p.id === 'find' &&
      groups.find(
        (g) => g.p.id === 'find' && g.p.o.card === p.o.card && Math.abs(g.pos.x - raw.x) < sharedSpan,
      );
    if (same) {
      same.points.push(raw);
      same.pos.x += (raw.x - same.pos.x) / same.points.length;
      same.pos.y = Math.max(raw.y, same.pos.y);
    } else groups.push({ p, pos: { ...raw }, points: [raw] });
  }
  // Search the spaces around each arrow. Preserve sight of the fittings
  // first, then favor short leaders independent of the screen aspect.
  const caps = groups.flatMap(({ p, points }) =>
    points.map((point) => ({
      x: point.x,
      y: point.y,
      rad:
        (p.arch
          ? 28
          : p.hull
            ? 22
            : p.real
              ? Math.max(
                  19,
                  Math.abs(project(p.x + p.hh, -p.d, -2.56).x - project(p.x, -p.d, -2.56).x) / scale + 3,
                )
              : 12) * scale,
    })),
  );
  if (selected)
    for (const p of data.pockets) {
      if (p === selected) continue;
      const { x, y } = project(p.o?.x ?? p.anchor ?? p.x, -p.d, p.face ?? -2.56);
      caps.push({ x, y, rad: 9 });
    }
  const machine = [];
  if (data.resting) {
    const pt = data.resting,
      center = project(pt.x, pt.y + 0.99, pt.z);
    const top = project(pt.x + 1.61, pt.y + 2.31, pt.z);
    const corner = project(pt.x - 1.61, pt.y - 0.15, pt.z);
    machine.push([
      Math.min(top.x, corner.x) - 7 * scale,
      Math.min(top.y, corner.y) - 4 * scale,
      Math.abs(top.x - corner.x) + 14 * scale,
      Math.abs(top.y - corner.y) + 9 * scale,
    ]);
    caps.push({ x: center.x, y: center.y, rad: Math.max(14 * scale, Math.abs(top.x - corner.x) * 0.525) });
  }
  // Cost is evaluated only when opening the section, resizing or switching
  // lenses. Reserve the actual projected spans and the surveyed trench edge.
  const corridors = [];
  for (const q of data.pockets) {
    if (q.a == null || q.b == null) continue;
    const u = project(q.a, -q.d, -1.91),
      v = project(q.b, -q.d, -1.91);
    const e = project(q.x, -q.d + 0.73 * q.hh, -1.91);
    const bottom = project(q.x, -q.d - 0.73 * q.hh, -1.91);
    const left = project(q.a, -q.d, -1.61),
      right = project(q.b, -q.d, -1.61);
    corridors.push([Math.min(u.x, v.x), Math.max(u.x, v.x), e.y, bottom.y, q, left, right]);
  }
  const vaults = [];
  for (const q of data.pockets) {
    if (!q.arch && q.id !== 'vault' && !q.hull) continue;
    const margin = q.id === 'sewer' ? 0.56 : q.id === 'vault' ? 0.91 : 0.79;
    const l = project(q.x + q.hw * margin, -q.d + q.hh * 0.921, -2.18);
    const r = project(q.x - q.hw * margin, -q.d - q.hh * 0.851, -2.18);
    vaults.push([l.x, r.x, l.y, r.y]);
  }
  const cut = [];
  let last;
  sectionPath(data.profile, (x, d, start) => {
    const pt = project(x, -d, -2.34);
    if (!start)
      cut.push([
        Math.min(last.x, pt.x),
        Math.max(last.x, pt.x),
        Math.min(last.y, pt.y),
        Math.max(last.y, pt.y),
      ]);
    last = pt;
  });
  if (data.box && cut.length) {
    const p = project(data.box.x1, -data.box.grade, -2.34),
      q = project(data.box.x2, -data.box.grade, -2.34);
    cut.push([Math.min(p.x, q.x), Math.max(p.x, q.x), Math.min(p.y, q.y), Math.max(p.y, q.y)]);
  }
  const layers = occupied.slice();
  function intersects(x, y, u, v, a, b, c, d) {
    const side = (x, y, x1, y1, x2, y2) => (x1 - x) * (y2 - y) - (y1 - y) * (x2 - x);
    return (
      side(x, y, u, v, a, b) * side(x, y, u, v, c, d) < 0 &&
      side(a, b, c, d, x, y) * side(a, b, c, d, u, v) < 0
    );
  }
  function crossing(x, y, toX, toY, rx, ry, rw, rh) {
    if (
      Math.max(x, toX) < rx ||
      Math.min(x, toX) > rx + rw ||
      Math.max(y, toY) < ry ||
      Math.min(y, toY) > ry + rh
    )
      return false;
    const drX = toX - x,
      drY = toY - y;
    const ex = rx + rw * 0.5 - x,
      ey = ry + rh * 0.5 - y;
    return Math.abs(ex * drY - ey * drX) < (rw * Math.abs(drY) + rh * Math.abs(drX)) * 0.5;
  }
  // The geometry of the block stays fixed through each layout attempt.
  // Cache the fit against the block separately from the label-to-label test.
  const top = selected ? 104 : h < 449 && w > 529 ? 59 : 78;
  const pad = Math.max(4.25, 3.4 * scale);
  const hh = Math.max(20, 22 * scale);
  ctx.font = 'bold ' + font + 'px Arial, sans-serif';
  for (const entry of groups) {
    const { p, pos, points } = entry;
    const c = '#' + (p.color | 0).toString(16).padStart(6, '0');
    const isFind = p.id === 'find',
      low = p.arch || p.hull || p.id === 'vault';
    const item = isFind ? (CARDS[p.o.card]?.t ?? 'Find') : LABEL[p.id];
    const text = p.real
      ? item + ' · ' + p.d.toFixed(1) + ' ft'
      : points.length > 1
        ? item + ' ×' + points.length
        : item;
    const ww = Math.ceil(ctx.measureText(text).width + 26 * scale);
    const yBase = low
      ? project(p.x, -p.d - p.hh, -2.34).y + (p.hull ? 10 : 4.4) * scale
      : isFind
        ? pos.y + 30 * scale
        : project(p.x, -p.d + p.hh, -2.3).y - hh - 9 * scale;
    const ly = clamp(yBase, 44, fieldLimit - hh - 12);
    const lx = clamp(pos.x - ww * 0.5, 10, w - ww - 10);
    const radius = p.o?.r ?? (p.id === 'electric' ? 0.76 : 0);
    const rim = Math.abs(project(p.x + radius, -p.d, -2.38).x - project(p.x, -p.d, -2.38).x);
    const inset = selected
      ? 9
      : p.real
        ? Math.max(4 * scale, rim * 1.05)
        : (low ? 27 : isFind ? 6 : 13) * scale;
    Object.assign(entry, { ww, lx, ly, c, text, inset, isFind, layouts: [] });
  }
  function locations(base, step, offsets, lo, hi) {
    const out = [];
    for (const offset of offsets) {
      const k = clamp(base + offset * step, lo, hi);
      if ((k !== lo && k !== hi) || !out.includes(k)) out.push(k);
    }
    return out;
  }
  // Test against the point actually drawn on the rim of the object.
  // A pair of finds sharing a caption still have individual attachments.
  function pinsAt({ ww, points, inset }, lx, ly) {
    const pins = [];
    for (const pos of points) {
      const flat = pos.y > ly && pos.y < ly + hh;
      const tx = flat ? (pos.x < lx ? lx : lx + ww) : clamp(pos.x, lx + 8, lx + ww - 8);
      const ty = flat ? clamp(pos.y, ly + 4, ly + hh - 4) : clamp(pos.y, ly, ly + hh);
      const k = Math.min(0.78, inset / Math.max(1, Math.hypot(tx - pos.x, ty - pos.y)));
      pins.push({ x: pos.x + k * (tx - pos.x), y: pos.y + k * (ty - pos.y), tx, ty });
    }
    return pins;
  }
  function siteScore({ p, pos, ww, isFind }, nx, ny, minimum, limit) {
    let score = minimum;
    if (vaults.some(([l, r, t, b]) => nx - pad < r && nx + ww + pad > l && ny - pad < b && ny + hh + pad > t))
      score += 244 * scale;
    if (cut.some(([l, r, t, b]) => nx - pad < r && nx + ww + pad > l && ny - pad < b && ny + hh + pad > t))
      score += 4800 * scale;
    if (score >= limit) return;
    const endX = clamp(pos.x, nx + 8, nx + ww - 8);
    const endY = clamp(pos.y, ny, ny + hh);
    for (const [l, r, t, b, q, tip, tail] of corridors) {
      const crossX = Math.min(nx + ww, r) - Math.max(nx, l);
      const crossY = Math.min(ny + hh, b) - Math.max(ny, t);
      if (crossX > -pad && crossY > -pad)
        score += scale * (188 + (407 * Math.max(0, crossX) * Math.max(0, crossY)) / (ww * hh));
      // Barrel and fitting occupy different planes in projection.
      if (crossing(tip.x, tip.y, tail.x, tail.y, nx - 3, ny - 3, ww + 6, hh + 6)) score += 4600 * scale;
      if (q === p && !selected) {
        const dx = Math.abs(endX - pos.x),
          dy = Math.abs(endY - pos.y);
        score += 0.19 * Math.max(0, dx - 1.15 * dy);
      }
      if (q !== p && !selected && crossing(pos.x, pos.y, endX, endY, l, t, r - l, b - t))
        score += 168 * scale;
    }
    if (!selected) score += 0.417 * Math.hypot(endX - pos.x, endY - pos.y);
    if (score >= limit) return;
    for (const [tx, ty, tw, th] of machine) {
      if (nx < tx + tw && nx + ww > tx && ny < ty + th && ny + hh > ty) score += 520 * scale;
    }
    for (const t of caps) {
      const ax = t.x - clamp(t.x, nx, nx + ww),
        ay = t.y - clamp(t.y, ny, ny + hh);
      const dist = Math.hypot(ax, ay);
      if (dist <= 5 * scale) score += 5200 * scale;
      if (dist < t.rad) score += 121 * scale * (1 - dist / t.rad);
      if (
        Math.abs(pos.x - t.x) + Math.abs(pos.y - t.y) > 1 &&
        crossing(
          pos.x,
          pos.y,
          endX,
          ny + hh * 0.5,
          t.x - t.rad * 0.67,
          t.y - t.rad * 0.67,
          t.rad * 1.34,
          t.rad * 1.34,
        )
      )
        score += 68 * scale;
    }
    if (p.real && ny + hh * 0.5 >= pos.y) score += 32 * scale;
    if (ny < y0 - hh * 0.45) score += Math.min(106, y0 - hh * 0.45 - ny) * 0.724;
    if (isFind && ny < pos.y) score += 12 * scale;
    return score;
  }
  // Avoid running a leader along the wrong service. The amount
  // inside the barrel matters more than a brief clip at one corner.
  const runs = data.pockets
    .filter((p) => p.a != null)
    .map((p) => {
      const a = project(p.b, -p.d + 0.61 * p.hh, -1.91),
        b = project(p.a, -p.d - 0.61 * p.hh, -1.91);
      return [a.x, a.y, b.x, b.y];
    });
  function pathCost({ x, y, tx, ty }) {
    const dx = tx - x,
      dy = ty - y,
      len = Math.hypot(dx, dy) / scale;
    let depth = 0;
    for (const [l, t, r, b] of runs) {
      if (x >= l - 4 * scale && x <= r + 4 * scale && y >= t - 6 * scale && y <= b + 6 * scale) continue;
      if (!crossing(x, y, tx, ty, l, t, r - l, b - t)) continue;
      const lo = dx < 0 ? r : l,
        hi = dx < 0 ? l : r,
        up = dy < 0 ? b : t,
        dn = dy < 0 ? t : b;
      const a = Math.max(0, dx ? (lo - x) / dx : 0, dy ? (up - y) / dy : 0);
      const end = Math.min(1, dx ? (hi - x) / dx : 1, dy ? (dn - y) / dy : 1);
      depth += Math.max(0, end - a) * len;
    }
    return scale * (Math.min(1.1, depth / 27) * 660 + 0.62 * Math.max(0, len - 147));
  }
  const across = (k, a, b, c, d, gap) =>
    crossing(k.x, k.y, k.tx, k.ty, a - gap, b - gap, c + gap * 2, d + gap * 2);
  function arrange(list, depth = 0) {
    const { rows, columns } = grids[depth];
    const occupied = layers.slice(),
      placement = [],
      leaders = [];
    let cost = 0,
      overlaps = 0;
    for (const entry of list) {
      const { p, c, text, ww, lx, ly } = entry;
      const cache = (entry.layouts[depth] ??= {
        x: locations(lx, ww, columns, 10, w - ww - 10),
        y: locations(ly, hh + 5, rows, top, fieldLimit - hh - 8),
        choices: [],
      });
      let best = Infinity,
        choice;
      for (let row = 0; row < cache.y.length; row++) {
        const ny = cache.y[row],
          rise = Math.abs(ny - ly) * 1.2;
        if (ny < top || rise >= best) continue;
        next: for (let col = 0; col < cache.x.length; col++) {
          const nx = cache.x[col],
            distance = rise + Math.abs(nx - lx) * 0.81;
          if (distance >= best) continue;
          const key = row * cache.x.length + col;
          let site = cache.choices[key];
          if (site?.score >= best) continue;
          for (const [xx, yy, width, height] of occupied)
            if (nx + ww + 5 > xx && xx + width + 5 > nx && ny + hh + 4 > yy && yy + height + 4 > ny)
              continue next;
          if (!site) {
            const score = siteScore(entry, nx, ny, distance, best);
            if (score == null || score >= best) continue;
            const pins = pinsAt(entry, nx, ny);
            const route = selected ? 0 : pins.reduce((sum, pin) => sum + pathCost(pin), 0);
            site = cache.choices[key] = { score: score + route, pins };
          }
          let { score, pins } = site;
          for (const point of leaders) {
            if (across(point, nx, ny, ww, hh, 1.14)) score += 1090 * scale;
            for (const k of pins)
              if (intersects(k.x, k.y, k.tx, k.ty, point.x, point.y, point.tx, point.ty))
                score += 1300 * scale;
            if (score >= best) continue next;
          }
          for (const k of pins)
            for (const [a, b, c, d] of occupied) {
              if (across(k, a, b, c, d, 1.14)) score += 1090 * scale;
              if (score >= best) continue next;
            }
          if (score < best) {
            best = score;
            choice = { lx: nx, ly: ny, ww, hh, c, text, p, pins };
          }
        }
      }
      if (!choice) {
        cost += 18000;
        overlaps += 2;
        continue;
      }
      cost += best;
      placement.push(choice);
      for (const k of leaders) if (across(k, choice.lx, choice.ly, ww, hh, 1)) overlaps += 0.83;
      for (const k of choice.pins) {
        for (const q of leaders) if (intersects(k.x, k.y, k.tx, k.ty, q.x, q.y, q.tx, q.ty)) overlaps++;
        for (const [a, b, c, d] of occupied) if (across(k, a, b, c, d, 1)) overlaps += 0.83;
        leaders.push(k);
      }
      occupied.push([choice.lx, choice.ly, ww, hh]);
    }
    return { placement, overlaps, cost: cost + overlaps * 2760 * scale };
  }
  // The street may place several collars in a single compact cluster.
  // If pointers still cross, try fitting the cluster from the middle and
  // from each side. Only the selected layout ever reaches the canvas.
  let layout = arrange(groups);
  if (layout.overlaps) {
    const center = (g) => Math.abs(g.pos.x - w * 0.5);
    const jobFirst = (a, b) => priority(b.p) - priority(a.p);
    const foundFirst = (a, b) => Number(b.p.id === 'find') - Number(a.p.id === 'find') || jobFirst(a, b);
    const left = (a, b) => jobFirst(a, b) || a.pos.x - b.pos.x;
    const middle = (a, b) => jobFirst(a, b) || center(a) - center(b);
    const coarse = [
      middle,
      left,
      (a, b) => jobFirst(a, b) || center(b) - center(a),
      (a, b) => jobFirst(a, b) || b.p.d - a.p.d,
      (a, b) => foundFirst(a, b) || b.pos.x - a.pos.x,
      (a, b) => foundFirst(a, b) || center(a) - center(b),
      (a, b) => foundFirst(a, b) || a.pos.x - b.pos.x,
      (a, b) => jobFirst(a, b) || a.p.d - b.p.d,
    ];
    const outside = (a, b) => center(b) - center(a);
    const widest = (a, b) => b.ww - a.ww;
    const fine = [
      left,
      (a, b) => jobFirst(a, b) || b.pos.x - a.pos.x,
      middle,
      (a, b) => center(a) - center(b),
      (a, b) => a.pos.y - b.pos.y,
      (a, b) => a.pos.x - b.pos.x,
      outside,
      widest,
    ];
    const crowded = [
      middle,
      left,
      (a, b) => a.pos.x - b.pos.x,
      outside,
      (a, b) => jobFirst(a, b) || a.p.d - b.p.d,
      widest,
    ];
    search: for (const [ranks, depth] of [
      [coarse, 0],
      [fine, 1],
      [crowded, 2],
    ])
      for (const rank of ranks) {
        const option = arrange(groups.slice().sort(rank), depth);
        if (option.cost < layout.cost) layout = option;
        if (!layout.overlaps) break search;
      }
  }
  const { placement } = layout;
  for (const { c, pins } of placement) {
    for (const { x, y, tx, ty } of pins) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tx, ty);
      ctx.lineWidth = selected ? 2.61 : 3.15;
      ctx.strokeStyle = '#09090996';
      ctx.stroke();
      ctx.strokeStyle = c;
      ctx.lineWidth = selected ? 1.13 : 1.45;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 2.25 * scale, 0, 6.284);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.lineWidth = 1.34;
      ctx.strokeStyle = '#100d0bdc';
      ctx.stroke();
    }
  }
  for (const { lx, ly, ww, hh, c, text } of placement) {
    bar(lx, ly, ww, hh, 'rgba(9,14,16,.91)');
    bar(lx + 6 * scale, ly + 5 * scale, 3 * scale, hh - 10 * scale, c, 1);
    ctx.fillStyle = '#faf5e8';
    ctx.fillText(text, lx + 15 * scale, ly + hh / 2);
  }
  ctx.restore();
  return placement;
}
