import { archOffset, echoes } from './gpr.js';
export { archOffset, echoes };
import { Batch, group, v, clamp, lerp, PI, HALF, sin, cos, min, max } from './geometry.js';
import { fieldCrew, link } from './fieldcrew.js';

const alloy = 0x848680,
  iron = 0x303436,
  black = 0x161b1d;
const across = [HALF, 0, 0];
export function scanner(parent, game, M) {
  const root = group(parent),
    cart = group(root);
  const b = new Batch(),
    display = new Batch(),
    pads = new Batch();
  // Rubber isolators support the radar housing over the asphalt.
  b.round(0, 0.509, 0, 2.013, 0.576, 1.482, 0.104, 0x303537);
  b.round(0, 0.818, 0, 1.779, 0.359, 1.386, 0.071, 0xb86828);
  b.box(0, 1.016, 0, 1.128, 0.112, 0.915, 0x494a43);
  b.box(-0.293, 1.107, 0, 0.389, 0.133, 0.576, black);
  b.box(0, 0.304, 0, 2.063, 0.082, 1.501, 0xb98d50);
  b.box(-0.372, 0.722, 0.752, 0.712, 0.097, 0.046, 0xe4e1d5);
  for (let s of [-1, 1]) {
    b.cyl(0.875 * s, 0.402, 0, 0.093, 2.221, iron, 8, across);
    b.cyl(-0.432, 1.012, 0.616 * s, 0.186, 0.207, iron, 10, across);
    b.box(-0.41, 0.73, s * 0.649, 0.307, 0.448, 0.182, 0x232a2f);
  }
  const wheel = [];
  for (let x of [-0.874, 0.874])
    for (let z of [-0.919, 0.919]) {
      const g = group(cart, x, 0.401, z),
        rim = new Batch();
      rim.cyl(0, 0, 0, 0.397, 0.222, black, 14, across);
      rim.cyl(0, 0, 0, 0.274, 0.251, 0x878782, 14, across);
      rim.cyl(0, 0, 0, 0.108, 0.294, iron, 9, across);
      for (let i = 0; i < 5; i++)
        rim.box(0.186 * cos(i * 1.256), 0.186 * sin(i * 1.256), 0, 0.073, 0.073, 0.258, iron);
      rim.finish(g, M.metal);
      wheel.push(g);
    }
  // Pivoting control and green instrument display.
  const holder = group(cart, -1.302, 2.835, 0);
  const panel = new Batch();
  panel.round(0, 0, 0, 0.143, 0.739, 1.027, 0.048, black);
  display.box(-0.079, 0.035, 0, 0.027, 0.529, 0.842, 0x153745);
  for (let i = 0; i < 9; i++)
    display.box(-0.099, 0.17 - 0.017 * (4 - i) ** 2, (i - 4) * 0.08, 0.033, 0.046, 0.052, 0x5fc579);
  panel.finish(holder, M.metal);
  display.finish(holder, M.lamps, false, false);
  holder.rotation.z = -0.63;
  pads.plane(0, 0.057, 0, 4.431, 3.782, 0xffffff, [-HALF, 0, 0]);
  pads.finish(cart, M.shade, false, false);
  b.finish(cart, M.metal);
  const worker = fieldCrew(root, M, 'radar');
  const struts = [link(root, M.metal, 0.064, 0.064, alloy, 8), link(root, M.metal, 0.064, 0.064, alloy, 8)];
  const handrail = link(root, M.metal, 0.091, 0.091, black, 10);
  const hands = [v(), v()];
  let pos = 27,
    last = -1,
    phase = 0;
  function update() {
    const S = game.state;
    const follow = S.cart.x;
    const dt = last < 0 || S.t - last > 0.3 ? 1 : Math.max(0, S.t - last);
    last = S.t;
    const dx = clamp(follow - pos, -13 * dt, 13 * dt);
    pos += dx;
    phase += dx * 1.88;
    const z = S.cart.z,
      walking = clamp(Math.abs(dx) / Math.max(0.01, dt * 3.1), 0, 1);
    cart.position.set(pos, 0, z);
    worker.update(S.t, pos - 3.494, 0.024, z, -HALF, walking, 0.136, phase);
    for (let j = 0; j < 2; j++) {
      worker.grip(hands[j], j);
      struts[j](hands[j], v(pos - 0.418, 1.018, z + (j === 0 ? -1 : 1) * 0.615));
    }
    handrail(hands[0], hands[1]);
    for (let w of wheel) w.rotation.z = -pos / 0.397;
  }
  return { root, cart, worker, update };
}

// The mark runs along the street. Project a radar click onto the
// asphalt, so both ends of a mark register at the same station. Stop
// at the end of the paint when the pointer is up near the horizon.
// No buried coordinates (or even the seed) are available here.
export function scanStation({ origin, direction }) {
  const z = direction.y < -1e-6 ? origin.z + ((0.012 - origin.y) * direction.z) / direction.y : -12;
  const t = (clamp(z, -12, 9) - origin.z) / direction.z;
  return clamp(origin.x + t * direction.x, 1.5, 48.5);
}

// Keep the echoes symmetric and their depths readable even when the
// operator swings the camera or checks the cart from directly above.
export function scope() {
  return '<section id="scope" aria-label="Ground radar" hidden><header><span>Ground radar</span><b></b></header><canvas id="echoes" width="616" height="332" aria-label="Echo depth in feet"></canvas><footer></footer></section>';
}
// Echoes may include a shallow find directly over a service. Draw
// distinct survey pins in lanes without shifting their measured station.
export function pinLanes(points, X, width) {
  const last = [];
  return points
    .slice()
    .sort((a, b) => a.x - b.x)
    .map((point) => {
      const x = X(point.x);
      let lane = last.findIndex((edge) => edge < x);
      if (lane < 0) lane = last.length;
      last[lane] = x + width;
      return { point, x, lane };
    });
}
let cache;
export function sweepPlot(s) {
  const panel = document.getElementById('scope');
  const canvas = panel.querySelector('canvas'),
    c = canvas.getContext('2d');
  const cart = s.cart,
    bar = cart.last;
  const compact = innerWidth < 930 || innerHeight < 561;
  const left = compact ? 68 : 57,
    right = compact ? 580 : 587,
    y0 = 23,
    bot = compact ? 271 : 278;
  const type = compact ? 39 : 27;
  const sweep = bar ? clamp((s.t - bar.time) / 0.79, 0, 1) : 0;
  if (
    bar &&
    sweep === 1 &&
    cache?.bar === bar &&
    cache.x === cart.x &&
    cache.canvas === canvas &&
    cache.compact === compact
  )
    return;
  cache = bar && sweep === 1 ? { bar, x: cart.x, canvas, compact } : null;
  const x0 = bar?.x ?? cart.x;
  const X = (station) => left + ((right - left) * (station - x0 + 4)) / 8;
  const Y = (d) => y0 + ((bot - y0) * d) / 5;
  const line = (x, y, a, b, w, col) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  };
  const n = bar?.points.length || 0;
  const head = panel.querySelector('b'),
    note = panel.querySelector('footer');
  const count = bar ? 'Last scan · ' + n : '+5 min';
  const caption = bar ? 'Top of arch = depth below street' : 'Scan 4 ft to either side';
  if (head.textContent !== count) head.textContent = count;
  if (note.textContent !== caption) note.textContent = caption;
  c.fillStyle = '#061d20';
  c.fillRect(0, 0, 616, 332);
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  c.font = 'bold ' + type + 'px ui-monospace,monospace';
  for (let j = 0; j <= 10; j++) {
    const d = j / 2,
      y = Y(d);
    line(left, y, right, y, j % 2 ? 1 : 1.7, j % 2 ? '#3b69645b' : '#60868484');
    if (!(j % 2)) {
      c.fillStyle = '#bbd4cc';
      c.fillText(d + '′', left - 9, y);
    }
  }
  c.textAlign = 'center';
  for (let i = -8; i <= 8; i++) {
    const x = X(x0 + i * 0.5);
    line(x, y0, x, bot, i % 2 ? 1 : 1.7, i % 2 ? '#3b69645b' : '#60868484');
    if (i % 4 === 0) {
      c.fillStyle = '#bbd4cc';
      c.fillText((i > 0 ? '+' : '') + i / 2 + '′', x, 306);
    }
  }
  c.save();
  c.beginPath();
  c.rect(left, y0 - 13, right - left, bot - y0 + 14);
  c.clip();
  const position = X(cart.x);
  line(position, y0, position, bot, 3, '#ffd6778e');
  c.fillStyle = '#ffdf7f';
  c.beginPath();
  c.moveTo(position - 10, y0 - 10);
  c.lineTo(position + 10, y0 - 10);
  c.lineTo(position, y0 + 6);
  c.fill();
  if (!bar) {
    for (let i = 0; i < 128; i++) {
      const x = left + ((right - left) * i) / 128;
      const t = s.t * 13;
      line(
        x,
        Y(0.8) + Math.sin(i * 0.652 + t) * 2,
        x,
        Y(0.8) + Math.cos(i * 0.79 + t * 0.7) * 2,
        2,
        '#bfffdcab',
      );
    }
    c.fillStyle = '#a6ddce';
    c.font = 'bold ' + (type + 2) + 'px ui-monospace,monospace';
    c.fillText('READY', 327, Y(2.79));
  } else {
    const end = left + sweep * (right - left);
    c.beginPath();
    c.rect(left, y0, end - left, bot - y0);
    c.clip();
    for (let i = 0; i < 750; i++) {
      const x = left + ((i * 1.60527) % 1) * (right - left);
      const y = y0 + ((i * 1.22161) % 1) * (bot - y0);
      line(x, y, x + 6, y, 1.6, '#79c4a333');
    }
    for (const p of bar.points) {
      c.beginPath();
      for (let j = -70; j <= 70; j++) {
        const dx = j / 20;
        c.lineTo(X(p.x + dx), Y(p.depth + archOffset(dx)));
      }
      for (const [width, color] of [
        [16, '#12cc8741'],
        [9, '#60f6ae55'],
        [4.47, '#acffcf'],
      ]) {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.stroke();
      }
      c.beginPath();
      c.arc(X(p.x), Y(p.depth), 6.28, 0, 2 * Math.PI);
      c.fillStyle = '#fffbcc';
      c.fill();
    }
    if (sweep < 1) line(end, y0, end, bot, 7, '#9affd4');
  }
  c.restore();
}
export function radarDisplay(ctx, screen, game, w, h, k) {
  const s = game.state,
    b = s.box,
    a = s.cart;
  if (s.done || !a || game.tool !== 3) return;
  const x = a.x;
  const front = b.z2 + 0.43;
  const near = (x, z = front) => screen(x, 0.059, z);
  const segment = (a, b, col, width, dash = []) => {
    if (a.z >= 1 || b.z >= 1) return;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = (width + 2) * k;
    ctx.strokeStyle = '#07141ec9';
    ctx.stroke();
    ctx.lineWidth = width * k;
    ctx.strokeStyle = col;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = 'round';
  const tone = '#adffdf';
  for (const station of [x - 4, x, x + 4]) {
    segment(near(station, a.z + 1.01), near(station), tone, 1.8, [3 * k, 5 * k]);
  }
  segment(near(x - 4), near(x + 4), tone, 2);
  for (let i = -4; i <= 4; i++) segment(near(x + i, front - 0.12), near(x + i, front + 0.14), tone, 2);
  const hit = a.last;
  if (hit) {
    const age = s.t - hit.time;
    const lead = hit.x - 4 + 8 * clamp(age / 0.79, 0, 1);
    if (age < 0.79) segment(near(lead, a.z + 0.021), near(lead), '#ffffff', 2.6);
    const points = a.targets.filter((p) => p.x <= lead || !hit.points.includes(p));
    const pins = pinLanes(points, (x) => near(x, b.z2 - 0.203).x, 17 * k);
    for (const { point: p, x, lane } of pins) {
      const h = near(p.x, b.z2 - 0.203);
      if (h.z >= 1 || x < 0 || x > w) continue;
      const y = h.y - (11 + lane * 16) * k;
      segment(h, { x, y, z: h.z }, tone, 1.65);
    }
    for (const { point: p, x, lane } of pins) {
      const h = near(p.x, b.z2 - 0.203);
      if (h.z >= 1 || x < 0 || x > w) continue;
      ctx.beginPath();
      ctx.arc(x, h.y - (11 + lane * 16) * k, 5.91 * k, 0, 6.284);
      const now = hit.points.some((pt) => pt.x === p.x);
      ctx.fillStyle = now ? tone : '#132021';
      ctx.fill();
      ctx.strokeStyle = now ? '#091a20' : tone;
      ctx.lineWidth = (now ? 2.65 : 1.92) * k;
      ctx.stroke();
    }
  }
  ctx.restore();
}
