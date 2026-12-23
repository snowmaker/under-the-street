import { inBucket } from './machine.js';
import { PIN, pinOutline, TIRE } from './rodeo.js';
import { lowerSight, pocket, SIGHT_TOLERANCE } from './valve.js';
import { paintPlan, projectPaint, clearPaint } from './markings.js';
import { remind } from './coaching.js';
import { keyName, actionFor, actionKey, clip } from './controls.js';

export const amber = '#ffd254',
  aqua = '#7effc3',
  paper = '#fffef4';
const shadow = '#081114cc';
const tau = Math.PI * 2;
export function held(d, code) {
  const action = actionFor(d, code);
  if (!action) return !!d.keys[code];
  return (
    d.keys[code] ||
    Object.keys(d.keys).some((k) => actionFor(d, k)?.code === action.code) ||
    (d.cmd[action.axis] * action.sign > 0.08 && d.device !== 'keys')
  );
}
function ink(c, col, width) {
  c.strokeStyle = shadow;
  c.lineWidth = width + 2.55;
  c.stroke();
  c.strokeStyle = col;
  c.lineWidth = width;
  c.stroke();
}
function circle(c, p, r, start = 0, arc = tau) {
  c.beginPath();
  c.arc(p.x, p.y, r, start, start + arc);
}
function pin(c, p, r, col) {
  circle(c, p, r);
  c.fillStyle = col;
  c.fill();
  c.strokeStyle = shadow;
  c.lineWidth = 1.2;
  c.stroke();
}
function aimRing(c, p, r, col, t, light = false) {
  c.save();
  c.translate(p.x, p.y);
  const zero = { x: 0, y: 0 };
  const thickness = clip(r / 11, 2, 3.5);
  circle(c, zero, r);
  c.fillStyle = light ? '#60ffad32' : '#ffdf7910';
  c.fill();
  ink(c, '#ffdd77f4', 1.91);
  for (let i = 0; i < 4; i++) {
    circle(c, zero, r + 3, (tau * (i - 0.068)) / 4, tau * 0.034);
    ink(c, paper, thickness);
  }
  circle(c, zero, r, -Math.PI / 2, 0.06 + Math.min(tau - 0.06, t * tau));
  ink(c, col, thickness + 1);
  if (light) {
    c.beginPath();
    c.moveTo(-r * 0.39, 0);
    c.lineTo(-0.1 * r, r * 0.31);
    c.lineTo(0.46 * r, -0.34 * r);
    ink(c, aqua, 3.3);
  } else pin(c, zero, 3.7, col);
  c.restore();
}
function route(c, line, col, dash = true) {
  if (line.length < 2) return;
  c.beginPath();
  for (const pt of line) c.lineTo(pt.x, pt.y);
  if (dash) c.setLineDash([4, 7]);
  ink(c, col, dash ? 2 : 1.3);
  c.setLineDash([]);
}
function chevron(c, a, b, size, col) {
  const r = Math.atan2(b.y - a.y, b.x - a.x);
  c.save();
  c.translate(b.x, b.y);
  c.rotate(r);
  c.beginPath();
  c.moveTo(-size, -size * 0.64);
  c.lineTo(0, 0);
  c.lineTo(-size, size * 0.64);
  ink(c, col, 2.65);
  c.restore();
}
// A ring is the teeth at the end of the requested joint stroke. The path
// turns with the house, so it still points at the goal in the side view.
export function trainingGuide(s, c, project, w, h, scale, panel) {
  const L = s.lesson;
  const point = (p) => project(p.x, p.y, p.z);
  c.save();
  c.lineCap = c.lineJoin = 'round';
  // Include the outside tick marks, outline and the entire breathing
  // radius. Keep the ring anchored in both views when the keys are clear.
  const bottom = (x, radius) => {
    const pad = radius + 12;
    return panel.width && x + pad > panel.left && x - pad < panel.right ? panel.top - pad : h - pad;
  };
  const age = s.t - L.at;
  if (L.ring && age < 0.56) {
    const check = point(L.ring);
    c.globalAlpha = Math.min(1, (0.56 - age) * 3.45);
    const radius = scale * (28 + age * 24);
    if (check.z < 1)
      aimRing(c, { x: check.x, y: Math.min(check.y, bottom(check.x, radius)) }, radius, aqua, 1, true);
    c.globalAlpha = 1;
  }
  if (L.stage >= 9) {
    c.restore();
    return;
  }
  const teeth = point(s.tip);
  const goal = L.path.at(-1);
  const end = point(goal);
  const yaw = L.cue.axis === 'swing';
  const safeTop = s.lesson.stage === 6 ? Math.max(h * 0.17, 119 * scale) : 61;
  const safeBottom = bottom(clip(end.x, 48, w - 48), scale * 30);
  const inside =
    end.z < 1 && end.z > -1 && end.x > 46 && end.x < w - 46 && end.y > safeTop && end.y < safeBottom;
  const trail = L.path.map(point);
  const r = scale * (28 + 2 * Math.sin(s.t * 3.44));
  const visible = inside
    ? end
    : {
        x: yaw ? (L.cue.sign > 0 ? 0.078 : 0.922) * w : clip(end.x, 48, w - 48),
        y: yaw ? 0.471 * h : clip(end.y, safeTop + 3, safeBottom),
      };
  const dist = Math.hypot(teeth.x - visible.x, teeth.y - visible.y);
  const color = L.progress > 0.943 ? aqua : amber;
  if (yaw && L.stage === 7) {
    const truck = point({ ...s.truck, y: 6.94 });
    if (truck.x > 0 && truck.x < w && truck.z < 1) {
      c.globalAlpha = 0.72;
      route(c, [visible, truck], paper);
      pin(c, truck, 5.35, color);
      c.globalAlpha = 1;
    }
  }
  if (L.stage === 1 || L.stage === 2) {
    const prop = L.stage === 1 ? L.cone : L.flag;
    const rise = L.stage === 1 ? 2.34 : 3.56;
    const top = point({ ...prop, y: rise });
    if (top.z < 1) {
      c.globalAlpha = 0.55;
      route(c, [visible, top], paper);
      pin(c, top, 4, L.stage === 1 ? paper : color);
      c.globalAlpha = 1;
    }
  }
  c.globalAlpha = L.ring ? clip((age - 0.08) / 0.32, 0, 1) : 1;
  if (dist > r + 9) {
    const flow = inside
      ? trail.filter((p) => p.z < 1 && p.z > -1 && Math.abs(p.x) < 3 * w)
      : [teeth, visible];
    const active = flow.slice(
      flow.reduce(
        (best, p, i) =>
          Math.hypot(p.x - teeth.x, p.y - teeth.y) <
          Math.hypot(flow[best].x - teeth.x, flow[best].y - teeth.y)
            ? i
            : best,
        0,
      ),
    );
    route(c, [teeth, ...active], color);
    const t = (dist - r - 8) / dist;
    const target = { x: teeth.x + (visible.x - teeth.x) * t, y: teeth.y + (visible.y - teeth.y) * t };
    chevron(c, teeth, target, scale * 10, color);
  }
  pin(c, teeth, 4 * scale, paper);
  aimRing(c, visible, r, color, L.progress);
  if (!inside && (yaw || end.x < 46 || end.x > w - 46)) {
    const sign = L.cue.sign > 0 ? -1 : 1;
    chevron(c, visible, { x: visible.x + sign * (r + 15), y: visible.y }, scale * 12, paper);
  }
  c.restore();
}

// Position labels at the projected links. The swing indicator is a
// dashboard azimuth arc, so the control directions don't reverse when
// the house passes the tracks or turns toward a truck behind the cab.
const glyphs = {
  boom: ['↓', '↑'],
  stick: ['↙', '↗'],
  bucket: ['↶', '↷'],
  swing: ['→', '←'],
};
const blend = (p, q, t) => ({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y), z: p.z + t * (q.z - p.z) });
const box = (c, x, y, w, h, r, fill) => {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  c.fillStyle = fill;
  c.fill();
};
function label(c, d, active, axis, sign, x, y, k) {
  const code = actionKey(d, axis, sign);
  const press = held(d, code);
  const txt = keyName(code);
  const arrow = glyphs[axis][sign > 0 ? 1 : 0];
  const ww = txt === 'Space' ? 48 : 20;
  const lit = active && active.axis === axis && active.sign === sign;
  const col = press ? aqua : lit ? amber : paper;
  const reverse = axis === 'swing' && sign > 0;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(k, k);
  const width = ww + 27;
  const left = -width / 2;
  box(c, left, -14, width, 28, 6, '#111a21e3');
  const keyLeft = reverse ? left + 22 : left + 4;
  box(c, keyLeft, -10, ww, 20, 3, press ? col : lit ? amber : '#e9ece5');
  c.font = 'bold 14px Menlo,Consolas,monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#131919';
  c.fillText(txt, keyLeft + ww / 2, 0.5, ww - 4);
  c.font = '700 16px -apple-system,Arial,sans-serif';
  c.fillStyle = col;
  c.fillText(arrow, reverse ? left + 11 : width / 2 - 12, 0.3);
  c.restore();
}
// Sight across the starter opening, limited to the painter's estimate.
// The white dot follows the bucket's projected cut. Neither this nor the
// coach ever receives a coordinate sampled from the hidden line.
function locate(c, s, project, k, w, h) {
  const mark = s.target.mark;
  const { point, offset, turn } = lowerSight(s.arm.base, s.tip, mark, s.pilot === 'junior');
  const { start, end, depth } = pocket;
  const a = project(mark.x, -depth + 0.056, start + 0.23);
  const b = project(mark.x, -depth + 0.056, end - 0.23);
  if (a.z >= 1 || b.z >= 1 || Math.abs(offset) > 8.58) return;
  c.save();
  c.globalAlpha = 0.74;
  c.beginPath();
  c.rect(0, 0, w, h * 0.873);
  c.clip();
  route(c, [a, b], amber);
  const at = project(mark.x, -depth + 0.05, clip(point.z, start + 0.31, end - 0.31));
  const hit = project(point.x, point.y + 0.061, point.z);
  if (s.tip.y > -depth + 0.16 && hit.z < 1) {
    const col = Math.abs(turn) <= SIGHT_TOLERANCE ? aqua : amber;
    circle(c, at, 14 * k);
    ink(c, col, 2.47 * k);
    c.globalAlpha = 1;
    if (Math.abs(offset) > 0.57) route(c, [hit, at], paper, false);
    pin(c, hit, 4.35 * k, paper);
  }
  c.restore();
}
// Keep the target readable during the few feet of approach where the
// steel back of the bucket fills the driver's view of the center post.
function pinSight(s, c, project, k) {
  const q = s.rodeo.pins[1],
    p = s.tip;
  if (q.down) return;
  const tilt = Math.sin(q.lean),
    dx = Math.sin(q.dir) * tilt,
    dz = Math.cos(q.dir) * tilt,
    dy = Math.cos(q.lean);
  const along = (h, r = 0) => project(q.x + dx * h + p.sideX * r, q.y + dy * h, q.z + dz * h + p.sideZ * r);
  const crown = along(PIN.height);
  if (crown.z >= 1 || crown.z < 0) return;
  c.save();
  const aimed = Math.abs(q.yaw - p.yaw) < 0.059;
  const marker = aimed ? aqua : amber;
  if (!q.hit)
    chevron(c, { x: crown.x, y: crown.y - 36 * k }, { x: crown.x, y: crown.y - 8 * k }, 10 * k, marker);
  const edge = project(p.center.x, p.center.y, p.center.z);
  const shoe = project(q.x, q.y, q.z);
  const radius = Math.hypot(crown.x - shoe.x, crown.y - shoe.y);
  if (
    q.hit ||
    (Math.abs(edge.x - crown.x) < radius * 1.24 && edge.y < shoe.y + radius && edge.y > crown.y - radius)
  ) {
    c.beginPath();
    for (const dir of [-1, 1]) {
      for (const [r, h] of dir === 1 ? pinOutline : [...pinOutline].reverse()) {
        const u = along(h, dir * r);
        c.lineTo(u.x, u.y);
      }
    }
    c.closePath();
    c.fillStyle = '#ff321d6e';
    c.fill();
    c.setLineDash([4.3 * k, 4.2 * k]);
    ink(c, marker, 1.47 * k);
  }
  c.restore();
}

export function linkGuide(s, c, project, w, h, k) {
  if (s.done) return;
  const d = s.drive,
    p = s.tip,
    L = s.lesson,
    hint = s.hint;
  const at = (q) => project(q.x, q.y, q.z);
  if (L && (!L.stage || L.stage >= 9)) return;
  const compact = w < 771 || h < 484;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  const show = (axis) => {
    const alpha = L || compact || s.rodeo ? (axis === hint?.axis ? 1 : 0) : remind(s, axis);
    c.globalAlpha = alpha;
    return alpha > 0;
  };
  if (s.rodeo?.pins) pinSight(s, c, project, k);
  if (s.target?.mark && !s.target.touched) locate(c, s, project, k, w, h);
  if (
    s.skim &&
    s.box &&
    s.tip.y > -0.118 &&
    !s.B.load &&
    hint?.axis &&
    !s.arm.block &&
    !(s.drive.peek && p.y < 2)
  ) {
    const a = project(s.skim.x, 0.037, s.box.z1 + 0.295);
    const b = project(s.skim.x, 0.037, s.box.z2 - 0.178);
    if (a.z < 1 && b.z < 1 && a.y < h * 0.79 && Math.abs(b.y - a.y) < h * 0.25) {
      c.save();
      c.globalAlpha = 0.9;
      route(c, [a, b], amber);
      const aligned = hint.axis === 'boom';
      aimRing(c, a, 12 * k, aligned ? aqua : amber, aligned ? 1 : 0.62, aligned);
      c.restore();
    }
  }
  if (show('swing') && !L) {
    const ref = at(p);
    const x = clip(ref.x - 45 * k, 0.25 * w, 0.7 * w);
    let y = clip(ref.y + 99 * k, 0.53 * h, h - 145 * k);
    if (s.target?.mark && !s.target.touched && p.y > -pocket.depth + 0.16) {
      const aim = at(lowerSight(s.arm.base, p, s.target.mark, s.pilot === 'junior').point);
      if (aim.z < 1 && aim.z > 0 && Math.abs(aim.y - y) < 36 * k && aim.y > h * 0.45) {
        y = aim.y - 32 * k;
      }
    }
    if (s.rodeo?.tires && s.rodeo.held) {
      const q = s.rodeo.tires[s.rodeo.score];
      // Pass the heading scale just under the front sidewall. The straps
      // have to stay readable while the tire swings past the upright.
      const low = project(q.x - p.sideZ * TIRE.outer, q.y - 0.5 * TIRE.thickness, q.z + p.sideX * TIRE.outer);
      const cap = at(s.rodeo.goalpost);
      if (low.z < 1 && low.z > 0 && y < low.y + 19 * k) {
        const under = low.y + 19 * k;
        y = Math.min(h - 145 * k, Math.abs(under - cap.y) < 18 * k ? cap.y + 22 * k : under);
      }
    }
    const spread = Math.min(0.16 * w, 163 * k);
    const arc = [];
    for (let j = -1; j <= 1.01; j += 0.125) arc.push({ x: x + j * spread, y: y - 26 * j * j * k });
    const faded = s.target && hint?.axis === 'boom';
    c.save();
    c.globalAlpha *= faded ? 0.32 : 0.79;
    route(c, arc, paper, false);
    c.restore();
    for (const sign of [1, -1]) {
      label(c, d, hint, 'swing', sign, x - sign * spread, y - 26 * k, k);
    }
    pin(c, { x, y }, 3.7 * k, amber);
  }
  const labels = [];
  const words = (s.paintPlan ??= paintPlan(s));
  const protectedWords = L
    ? []
    : projectPaint(words, project).filter((r) => r.b > 0 && r.t < h && r.b - r.t < 0.2 * h);
  function callout(axis, p, dx, dy) {
    if (!show(axis)) return;
    const t = at(p);
    if (t.z < 0 || t.z >= 1 || t.x < -0.25 * w || t.x > 1.25 * w) return;
    const signs = L || compact ? [hint.sign] : [axis === 'bucket' ? -1 : 1, axis === 'bucket' ? 1 : -1];
    const pair = signs.length > 1;
    const wide = axis === 'bucket' && d.mode === 'junior';
    const width = (pair ? 101 : 51) + (wide ? 26 : 0);
    const margin = (width / 2) * k + 8;
    const x = clip(t.x + dx * k, margin, w - margin);
    let y = clip(t.y + dy * k, Math.min(0.243 * h, 122 * k), h - k * 144);
    if (protectedWords.length) {
      y = clearPaint(protectedWords, x - (width * k) / 2, y, 1, width * k, 21 * k, 103 * k, h - 141 * k);
    }
    for (const other of labels) {
      if (Math.abs(other.x - x) < 112 * k && Math.abs(other.y - y) < 34 * k) y = other.y + 37 * k;
    }
    labels.push({ x, y });
    route(c, [t, { x, y }], hint?.axis === axis ? amber : '#faf9efae', false);
    pin(c, t, 3.25 * k, hint?.axis === axis ? amber : paper);
    signs.forEach((v, i) =>
      label(c, d, hint, axis, v, x + (pair ? (i ? (wide ? 40 : 25) : -25) : 0) * k, y, k),
    );
  }
  callout('boom', blend(p.hinge, p.elbow, 0.63), 109, -12);
  callout('stick', blend(p.elbow, p.wrist, 0.64), -121, -35);
  callout('bucket', s.rodeo?.ball ? inBucket(p, 1.18, 1.23, -1.11) : p.center, -135, 21);
  if (L && hint?.axis === 'swing') {
    c.globalAlpha = 1;
    const pt = at(p);
    label(c, d, hint, 'swing', hint.sign, pt.x - 61 * k * hint.sign, pt.y - 32 * k, k);
  }
  c.restore();
}
