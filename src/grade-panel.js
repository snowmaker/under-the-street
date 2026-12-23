import { scope, sweepPlot, radarDisplay, pinLanes } from './radar.js';
// Cab grade checker. The plan follows the work order, with its near
// edge at the bottom. Only the current surface may be surveyed. A hidden
// pipe can neither color a cell nor remove it from the display.
import { cellX, cellZ, CELL, NX, column, row, TOL, height } from './field.js';
import { edgeLevel, releasePoint, carrying, falling } from './coaching.js';
import { aboveBed, BED } from './staging.js';
import { RIG } from './machine.js';
import { clip } from './controls.js';
import { waterLine } from './floodwater.js';

const fair = '#80e9b1',
  above = '#ffc153',
  below = '#ff8061',
  light = '#f8f8ef';
const by = (id) => document.getElementById(id);
function put(id, text) {
  const node = by(id);
  if (node.textContent !== text) node.textContent = text;
}
export function gradePanel(s) {
  if (!s.box) return '';
  return `<aside class="pilot-panel" id="grade-meter" hidden>
 ${scope()}
 <div class="plan-row"><span id="grade-reference">Blade</span><strong id="delta-depth"></strong></div>
 <canvas id="grade-plan" width="448" height="172" aria-label="Top view of excavation and bucket"></canvas>
 <div class="plan-legend"><span>High</span><span>Grade</span><span>Low</span></div>
 <div id="river" class="plan-row" hidden><span></span><strong></strong><i></i></div>
 <div class="plan-row finish-row"><span>Volume cut</span><strong id="volume-cut"></strong></div>
 <button class="submit" data-action="submit" hidden>Finish <kbd>Enter</kbd></button></aside>`;
}
function floorColor(y, err) {
  if (err < -TOL) return below;
  if (err <= TOL) return fair;
  if (y >= -0.001) return '#4e5b64';
  if (err < 0.65) return '#ffe587';
  return above;
}
function plot(game, tool, water, focus) {
  const s = game.state,
    b = s.box,
    f = s.field;
  const canvas = by('grade-plan'),
    c = canvas.getContext('2d');
  const w = canvas.width,
    h = canvas.height;
  c.clearRect(0, 0, w, h);
  const width = b.x2 - b.x1,
    depth = b.z2 - b.z1;
  const pitch = Math.min((w - 38) / (width + 0.25), (h - 25) / depth);
  const X = (x) => w * 0.5 + pitch * (x - (b.x1 + b.x2) * 0.5),
    Y = (z) => h * 0.5 + pitch * (z - (b.z1 + b.z2) * 0.5);
  c.save();
  c.beginPath();
  c.rect(X(b.x1), Y(b.z1), width * pitch, depth * pitch);
  c.clip();
  for (let r = row(b.z1) - 1; r <= row(b.z2) + 1; r++)
    for (let col = column(b.x1) - 1; col <= column(b.x2) + 1; col++) {
      const i = r * NX + col,
        x = cellX(i),
        z = cellZ(i),
        y = f.h[i];
      c.fillStyle = water > y + 0.025 ? '#174f55' : floorColor(y, y + b.grade);
      const exposed = s.objs.find(
        (o) =>
          !o.find && o.exposed && Math.abs(o.x - x) < (o.r || o.w / 2) && y < -o.d + (o.r || o.h / 2) + 0.06,
      );
      if (exposed && water < y + 0.025) {
        // A utility is one continuous band with fluted sides. Low
        // cells stay independent red tiles, even on an electric job.
        const half = exposed.r || exposed.w * 0.5;
        const left = X(x - CELL * 0.5),
          top = Y(z - CELL * 0.5);
        const unit = CELL * pitch;
        c.fillStyle = exposed.col;
        c.fillRect(left, top, unit + 0.32, unit + 0.32);
        c.fillStyle = '#07131bcc';
        if (x - CELL < exposed.x - half) c.fillRect(left, top, unit * 0.35, unit + 0.3);
        if (x + CELL > exposed.x + half) c.fillRect(left + 0.65 * unit, top, unit * 0.35, unit + 0.3);
        if (Math.abs(x - exposed.x) <= CELL * 0.5) {
          c.fillStyle = '#fffbd8ca';
          c.fillRect(left + 0.35 * unit, top, unit * 0.29, unit + 0.35);
        }
        continue;
      }
      c.fillRect(X(x - CELL * 0.5), Y(z - CELL * 0.5), pitch * CELL - 0.7, pitch * CELL - 0.7);
      if (water > y + 0.025) {
        const phase = Math.sin(s.t * 2.14 + col * 0.82 + r * 0.7);
        c.fillStyle = '#83f5e7aa';
        c.fillRect(X(x - 0.415 * CELL), Y(z + phase * 0.114 * CELL), pitch * CELL * 0.83, 1.68);
      }
    }
  c.restore();
  c.strokeStyle = '#f4f3de99';
  c.lineWidth = 2;
  c.strokeRect(X(b.x1), Y(b.z1), width * pitch, depth * pitch);
  // Only paid measurements persist. A pale tick is an anonymous
  // return and does not denote an identification or a strike.
  if (s.cart?.targets.length) {
    c.fillStyle = '#b4ffe0';
    for (const { point: pt, x, lane } of pinLanes(s.cart.targets, X, 15)) {
      if (pt.x < b.x1 || pt.x > b.x2) continue;
      const y = Math.max(10, Y(b.z1) - lane * 11.7);
      c.beginPath();
      c.moveTo(x - 7, y - 10);
      c.lineTo(x, y + 0.5);
      c.lineTo(x + 7, y - 10);
      c.closePath();
      c.lineWidth = 2.2;
      c.strokeStyle = '#021421';
      c.stroke();
      c.fill();
    }
  }
  const x = clip(X(focus.x), 17, w - 17),
    z = clip(Y(focus.z), 18, h - 18);
  const off = Math.abs(x - X(focus.x)) > 5 || Math.abs(z - Y(focus.z)) > 5;
  c.save();
  c.translate(x, z);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  if (off) {
    c.rotate(Math.atan2(Y(focus.z) - z, X(focus.x) - x));
    c.moveTo(10, 0);
    c.lineTo(-7, -8);
    c.lineTo(-7, 8);
    c.closePath();
  } else if (tool === 1) {
    c.rotate(-s.tip.yaw);
    const a = RIG.half * pitch;
    c.moveTo(-a, -11);
    c.lineTo(-a, 0);
    c.lineTo(a, 0);
    c.lineTo(a, -11);
    c.moveTo(0, -10);
    c.lineTo(0, 11);
  } else {
    c.arc(0, 0, tool === 3 ? 11 : 8, 0, Math.PI * 2);
  }
  c.strokeStyle = '#071220ed';
  c.lineWidth = tool === 2 ? 8 : 11;
  c.stroke();
  c.strokeStyle = light;
  c.lineWidth = tool === 2 ? 4 : 5;
  c.stroke();
  c.restore();
}
export function updateGrade(game) {
  const s = game.state;
  if (!s.box) return;
  const meter = by('grade-meter'),
    b = s.box;
  meter.hidden = s.done;
  if (meter.hidden) return;
  const tool = game.tool;
  meter.classList.toggle('scanning', tool === 3);
  by('scope').hidden = tool !== 3;
  if (tool === 3) sweepPlot(s);
  const p = tool === 1 ? s.tip : tool === 3 ? { x: s.cart.x, z: (b.z1 + b.z2) / 2 } : s.wand.aim || s.tip;
  const clear = tool === 1 ? edgeLevel(p) : height(s.field, p.x, p.z);
  const error = b.grade + clear;
  const water = (150 - waterLine(game)) / 20;
  const hidden = tool !== 1 && water > clear + 0.02;
  put('grade-reference', tool === 1 ? 'Blade' : 'Floor');
  put(
    'delta-depth',
    hidden
      ? 'Underwater'
      : Math.abs(error) <= TOL
        ? 'On grade'
        : Math.abs(error).toFixed(2) + ' ft ' + (error > 0 ? 'high' : 'low'),
  );
  by('delta-depth').style.color = hidden ? '#8fcded' : error < -TOL ? below : error > TOL ? above : fair;
  if (tool === 1 && (carrying(s) || falling(s)) && p.y > 1.52) {
    const aboveRim = clear - BED.rim;
    const over = aboveBed(s.truck, p, 0.53) && aboveBed(s.truck, releasePoint(s), 0.56);
    put('grade-reference', 'Truck');
    put(
      'delta-depth',
      over
        ? 'Over bed'
        : aboveRim < 0
          ? (-aboveRim).toFixed(1) + ' ft to rim'
          : s.truck.side === 'left'
            ? '← Left'
            : 'Right →',
    );
    by('delta-depth').style.color = over ? fair : above;
  }
  const pct = Math.floor(s.progress * 100 + 0.000001);
  put('volume-cut', pct + '%');
  const warning = by('river');
  const danger = s.pool?.stress || 0;
  warning.hidden = !(s.water > 1 || danger > 0.38);
  if (!warning.hidden) {
    warning.classList.toggle('danger', danger >= 0.6);
    const [what, how, risk] = warning.children;
    const text = danger >= 0.6 ? 'Bank slipping' : 'Pool depth';
    if (what.textContent !== text) what.textContent = text;
    const v =
      danger >= 0.6
        ? s.spec.tools.includes(2)
          ? 'Blast & vacuum'
          : 'Hurry'
        : (s.water / 20).toFixed(1) + ' ft';
    if (how.textContent !== v) how.textContent = v;
    risk.style.transform = 'scaleX(' + danger + ')';
  }
  const submit = meter.querySelector('[data-action=submit]');
  submit.hidden = !s.ready || s.finalLoad;
  plot(game, tool, water, p);
}

// The four marks survive a removed painted corner. While the operator
// peeks, show a translucent contour only on the surveyed, dry floor.
// No depth cue is painted over floodwater.
export function gradeWindow(game, c, project, w, h, k) {
  const s = game.state,
    b = s.box;
  if (game.tool === 3) radarDisplay(c, project, game, w, h, k);
  if (!b || s.done || game.tool !== 1) return;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  for (const x of [b.x1, b.x2])
    for (const z of [b.z1, b.z2]) {
      const dx = x === b.x1 ? 1 : -1,
        dz = z === b.z1 ? 1 : -1;
      const corner = project(x, 0.04, z);
      if (corner.z >= 1 || corner.x < 0 || corner.x > w || corner.y < 0 || corner.y > h) continue;
      const l = project(x + dx * 0.48, 0.04, z),
        r = project(x, 0.04, z + dz * 0.48);
      c.beginPath();
      c.moveTo(l.x, l.y);
      c.lineTo(corner.x, corner.y);
      c.lineTo(r.x, r.y);
      c.lineWidth = 4.6 * k;
      c.strokeStyle = '#0a1318bc';
      c.stroke();
      c.lineWidth = 2.27 * k;
      c.strokeStyle = light;
      c.stroke();
    }
  c.restore();
}
