import { keyName } from './controls.js';
import { TANK, HV_R } from './ground-tools.js';
import { CELL, cellX, cellZ, crown } from './field.js';
const by = (id) => document.getElementById(id);
const { PI, max, hypot } = Math;

export function footKeys(d, tool) {
  const wasd = d.arrows
    ? ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
    : ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const key = (code, name, kind = 'precision') =>
    '<div class="' +
    kind +
    '" data-code="' +
    code +
    '"><kbd>' +
    keyName(code) +
    '</kbd><span>' +
    name +
    '</span></div>';
  const direction =
    tool === 2
      ? '<div class="keygroup">' +
        wasd.map((k, i) => key(k, ['Out', 'Left', 'In', 'Right'][i], 'motion')).join('') +
        '</div>'
      : key(wasd[1], 'Left') + key(wasd[3], 'Right');
  return (
    direction +
    key('Shift', 'Fine') +
    '<div class="hand-seam"></div>' +
    key('Space', tool === 2 ? 'Blast &amp; vacuum' : 'Scan') +
    (tool === 2 ? key('KeyF', 'Empty') : '')
  );
}
export function footHeld(d, k) {
  if (d.keys[k]) return true;
  if (k === 'Shift') return d.fine;
  if (k === 'Space') return d.levers[2] < -0.27;
  if (k === 'KeyF') return d.padEmpty;
  const index = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(
    k,
  );
  return index >= 0 && d.levers[index % 4 >> 1] * (index % 2 === 1 ? 1 : -1) > 0.02;
}
export const tankMeter = () =>
  '<div id="hose-meter" hidden><div><span>Tank</span><strong></strong></div><div class="hopper"><i></i></div><button data-action="tank"><kbd>F</kbd> Empty · +15 min</button></div>';

// Choose a patch of exposed pipe near the middle of the cut. The
// painted stripe can be several feet from the metal in this view.
export function exposedPoint(s, line) {
  if (line.find || !line.exposed) return;
  const mid = (s.box.z1 + s.box.z2) / 2;
  const h = s.field.h;
  let point,
    best = Infinity;
  for (const i of s.field.changed) {
    const x = cellX(i),
      y = crown(line, x);
    if (h[i] > y + 0.04) continue;
    // The near wall can hide the centerline in a narrow pothole.
    // Prefer a clear shoulder and stay inside this exposed cell.
    const z = cellZ(i),
      wall = max(0, h[i - 1] - y, h[i + 1] - y),
      d = hypot(x - line.x, z - mid) + Math.min(wall, CELL);
    if (d < best) {
      const side = x + CELL * 0.31 * Math.tanh(h[i - 1] - h[i + 1]),
        top = crown(line, side);
      point = h[i] <= top + 0.04 ? { x: side, y: top, z } : { x, y, z };
      best = d;
    }
  }
  return point;
}
function markLines(s, c, project, k, aim) {
  for (const line of s.objs) {
    if (!s.spec.inBox.includes(line.id)) continue;
    const at = exposedPoint(s, line);
    if (!at) continue;
    const pt = project(at.x, at.y, at.z);
    if (pt.z >= 1 || pt.z < -1) continue;
    // Lead away from the wand so its spray stays visible.
    const dx = pt.x < aim.x ? -28 : 28;
    c.save();
    c.translate(pt.x, pt.y);
    c.scale(k, k);
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(dx, -44);
    c.strokeStyle = '#091822';
    c.lineWidth = 4;
    c.stroke();
    c.strokeStyle = '#81ffbf';
    c.lineWidth = 1.8;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 4.5, 0, 2 * PI);
    c.fillStyle = line.col;
    c.fill();
    c.stroke();
    c.translate(dx, -44);
    c.beginPath();
    c.arc(0, 0, 13, 0, 2 * PI);
    c.fillStyle = '#0c1d24';
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-6, 0);
    c.lineTo(-2, 4);
    c.lineTo(6, -5);
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
}
export function groundPanel(game, c, project, w, h, k) {
  const s = game.state,
    t = game.tool,
    wand = s.wand;
  const show = t === 2 && !s.done;
  const meter = by('hose-meter');
  meter.hidden = !show;
  if (!show) return;
  const value = s.tank / TANK;
  const text = value > 0.99999 ? 'Full' : value > 0 && value < 0.01 ? '<1%' : Math.floor(value * 100) + '%';
  const amount = meter.querySelector('strong');
  if (amount.textContent !== text) amount.textContent = text;
  meter.classList.toggle('full', value > 0.95);
  meter.querySelector('i').style.transform = 'scaleX(' + Math.min(1, value) + ')';
  meter.querySelector('[data-action=tank]').disabled = s.tank < 0.00001;
  const a = wand.aim;
  const y = max(a.y, (150 - (s.water > 1 ? game.waterY() : Infinity)) / 20);
  const p = project(a.x, y + 0.046, a.z);
  if (p.z >= 1) return;
  const done = wand.flow === 'paved' || wand.flow === 'clear' || wand.flow === 'full';
  const inFlow = ['soil', 'water'].includes(wand.flow);
  const color = done ? '#ffd35b' : inFlow ? '#8effdc' : '#e3faff';
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  const r = s.drive.fine ? 0.493 : HV_R;
  for (let u = 0; u <= 48; u++) {
    const t = (u / 24) * PI;
    const q = project(a.x + r * Math.cos(t), y + 0.047, a.z + r * Math.sin(t));
    c.lineTo(q.x, q.y);
  }
  c.closePath();
  c.strokeStyle = '#0b1927c7';
  c.lineWidth = k * 4.38;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = k * 1.71;
  if (!inFlow) c.setLineDash([5 * k, 3 * k]);
  c.stroke();
  c.setLineDash([]);
  c.translate(p.x, p.y);
  c.beginPath();
  for (let j = 0; j < 4; j++) {
    c.moveTo(4 * k, 0);
    c.lineTo(10 * k, 0);
    c.rotate(PI / 2);
  }
  c.strokeStyle = '#091324e6';
  c.lineWidth = k * 4.83;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = k * 2.02;
  c.stroke();
  c.restore();
  if (wand.handoff === 'pending') markLines(s, c, project, k, p);
}
