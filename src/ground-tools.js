import { aisle } from './staging.js';
// The pilot hands the site to a surface operator. The lens, jet,
// bucket and impact tests all use the same world coordinates (feet).
import { cart, radarHint } from './gpr.js';
import { clip } from './controls.js';
import {
  AREA,
  CELL,
  NX,
  WAND,
  cellX,
  cellZ,
  column,
  row,
  height,
  indexAt,
  setHeight,
  workArea,
} from './field.js';
const { min, max, hypot, abs } = Math;
export const TANK = 13.5; // cubic feet of matter, including pumped water
export const HV_RATE = 0.179; // 21.7 s for one bucket of solids before travel or water
export const HV_R = 0.757;

export function prepareTools(s) {
  const b = s.box;
  if (!s.spec.tools.includes(2) || !b) return;
  const x = (b.x1 + b.x2) / 2,
    z = (b.z1 + b.z2) / 2;
  Object.assign(s.wand, {
    aim: { x, y: 0, z },
    handoff: '',
    flow: '',
    pumping: false,
    removed: 0,
    water: 0,
    dumps: 0,
    aspirating: false,
  });
  s.cart = cart(s);
  syncLance(s);
}
function syncLance(s) {
  const w = s.wand,
    p = w.aim;
  p.y = height(s.field, p.x, p.z);
  w.x = p.x * 20;
  w.y = 150 - p.y * 20;
  w.z = p.z;
}
// The lance has a calibrated depth stop. It can lift soil up to a
// utility's crown but has no contact with or damage path to the utility.
const scratch = new Uint16Array(64);
const strength = new Float64Array(64);
function pump(s, dt) {
  const f = s.field,
    w = s.wand,
    p = w.aim;
  if (s.tank >= TANK - 1e-6) return 'full';
  const i0 = indexAt(p.x, p.z);
  const water = (150 - s.maxDugY + s.water) / 20;
  if (s.water > 1 && water > p.y + 0.021 && f.cut[i0]) {
    const taken = min(TANK - s.tank, dt * 1.27, s.pool.volume);
    s.tank += taken;
    w.water += taken;
    s.pool.drained += taken;
    s.pool.volume -= taken;
    s.pool.lastFlow = s.t;
    return 'water';
  }
  const radius = s.drive.fine ? 0.493 : HV_R;
  const cap = -s.box.grade;
  let count = 0,
    weight = 0;
  for (let r = row(p.z - radius); r <= row(p.z + radius); r++)
    for (let c = column(p.x - radius); c <= column(p.x + radius); c++) {
      const i = r * NX + c;
      // Intact blacktop is impervious. The jet only lifts loose spoil
      // above it, even when an adjacent patch has been broken.
      if (!f.cut[i] && f.h[i] <= 0.00001) continue;
      const x = cellX(i),
        z = cellZ(i);
      if (!workArea(x, z)) continue;
      const d = hypot(x - p.x, z - p.z);
      if (d > radius) continue;
      const floor = f.cut[i] ? max(f.tops[c] - 0.21, cap) : 0;
      if (f.h[i] - floor < 0.00001) continue;
      const force = 0.14 + 0.86 * (1 - (d / radius) ** 2);
      weight += force;
      strength[count] = force;
      scratch[count++] = i;
    }
  if (!count) return f.cut[i0] ? 'clear' : 'paved';
  const budget = min(TANK - s.tank, dt * HV_RATE);
  let slurry = 0;
  for (let k = 0; k < count; k++) {
    const i = scratch[k];
    const floor = f.cut[i] ? max(f.tops[i % NX] - 0.21, cap) : 0;
    const y = max(floor, f.h[i] - min(0.918 * dt, (budget * strength[k]) / (weight * AREA)));
    slurry += setHeight(f, i, y, WAND);
  }
  s.tank = min(TANK, s.tank + slurry);
  w.removed += slurry;
  return 'soil';
}
export function groundStep(s, tool, dt, scan, say) {
  const d = s.drive,
    k = d.keys,
    w = s.wand,
    a = tool === 2 ? w.aim : s.cart;
  d.peek = !!(k.KeyV || d.padPeek);
  d.fine = !!(k.Shift || d.padFine);
  const x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + d.analog[0];
  const z = tool === 3 ? 0 : (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + d.analog[1];
  if (x || z) d.arrows = !!(k.ArrowLeft || k.ArrowRight || k.ArrowUp || k.ArrowDown);
  const trigger = !!(k.Space || d.analog[2] < -0.27 || d.padAction);
  const speed = (d.fine ? 1.19 : 4.68) / max(1, hypot(x, z));
  a.z = clip(a.z + z * dt * speed, -6.92, 7.13);
  const { lo, hi } = aisle(s, a.z);
  const left = tool === 3 ? lo + 4.41 : Math.max(16.16, lo + (s.vacTruck?.side === 'left' ? 1.96 : 0.52));
  const right = tool === 3 ? hi - 1.291 : Math.min(39.75, hi + (s.vacTruck?.side === 'left' ? -0.52 : -1.96));
  a.x = clip(a.x + x * dt * speed, left, right);
  d.levers[0] = x;
  d.levers[1] = z;
  d.levers[2] = trigger ? -1 : 0;
  d.levers[3] = 0;
  d.active = !!(trigger || x || z);
  d.idle = d.active ? 0 : d.idle + dt;
  d.mistake = max(0, d.mistake - dt);
  if (tool === 3) {
    if (trigger && !a.trigger) scan(a.x * 20);
    a.trigger = trigger;
    return;
  }
  syncLance(s);
  // A little more height as the slot opens. Use the deepest cut
  // rather than pitching the camera at every step across the floor.
  const raised = clip((-s.field.deepest - 0.41) / 1.88, 0, 1);
  w.raised = (w.raised || 0) + (raised - (w.raised || 0)) * min(1, dt * 2.54);
  w.flow = trigger ? pump(s, dt) : '';
  w.pumping = trigger && w.flow !== 'full';
  if (trigger) syncLance(s);
  if (s.tank >= TANK - 1e-6) w.pumping = false;
}
export function onFootHint(s, tool) {
  const w = s.wand;
  const aim = (code, text, hold = false, fine = false) => ({ code, text, hold, fine });
  if (tool === 3) return radarHint(s);
  // Only confirmed discoveries count toward the work order. Neither
  // hidden positions nor nearby finds can trigger a move to the cab.
  const lines = s.spec.inBox;
  if (
    !w.handoff &&
    lines?.length &&
    lines.every((id) => s.objs.some((o) => o.exposed && !o.find && o.id === id))
  )
    w.handoff = 'pending';
  if (w.handoff === 'pending')
    return { code: 'Digit1', prefix: 'All lines found.', text: 'for the excavator' };
  if (s.tank >= TANK - 1e-6) return aim('KeyF', 'empty the tank · +15 min');
  if (s.ready && s.grade.deep / s.grade.n > 0.05) return aim('Enter', 'Finish the cut');
  const p = w.aim,
    f = s.field;
  // Water and soil alternate on adjacent ticks as the rain trickles in.
  // One pressure stroke clears both. Keep the same words until a new key.
  const jet = () => aim('Space', 'blast and vacuum the soil', true);
  // A one-tick rain pulse can interrupt an active soil pass. Keep
  // Space steady through that pulse, but don't switch back to Space
  // for a trickle after the operator has been told to move on.
  const depth = (150 - s.maxDugY + s.water) / 20 - p.y;
  if (w.flow === 'water' && (s.water > 1 || s.hint?.code === 'Space')) return jet();
  if (s.water > 1 && depth > (s.pool?.stress > 0.54 ? 0.06 : 0.27)) return jet();
  if (s.pool?.stress > 0.54 && s.water > 1.5) {
    let closest = Infinity,
      at;
    // Water is visible. Aim at its nearest surface, regardless of
    // whether there is more loose grade material at that position.
    const surface = (150 - s.maxDugY + s.water) / 20;
    for (const i of f.changed) {
      if (!f.cut[i] || f.h[i] > surface - 0.067) continue;
      const x = cellX(i) - p.x,
        z = cellZ(i) - p.z,
        d = hypot(x, z);
      if (d >= closest) continue;
      closest = d;
      at = abs(x) > abs(z) ? (x > 0 ? 'KeyD' : 'KeyA') : z > 0 ? 'KeyS' : 'KeyW';
    }
    if (at) return aim(at, 'move over the pool', true, closest < 1.03);
  }
  if (w.flow === 'soil') return jet();
  // The suggestion only uses visible surface, markings and the grade plan.
  // It cannot follow a hidden utility or hint at an unrecorded line.
  let best = Infinity,
    next,
    solid = 0;
  const b = s.box;
  for (let r = row(b.z1); r <= row(b.z2); r++)
    for (let c = column(b.x1); c <= column(b.x2); c++) {
      const i = r * NX + c,
        x = cellX(i),
        z = cellZ(i);
      if (x < b.x1 || x >= b.x2 || z < b.z1 || z >= b.z2) continue;
      if (!f.cut[i]) {
        solid++;
        continue;
      }
      if (f.h[i] <= -b.grade + 0.115) continue;
      if (
        s.objs.some(
          (o) =>
            !o.find &&
            o.exposed &&
            abs(o.x - x) < (o.r || o.w * 0.5) &&
            f.h[i] <= -o.d + (o.r || o.h * 0.5) + 0.06,
        )
      )
        continue;
      const dx = x - p.x,
        dz = z - p.z,
        d = hypot(dx, dz);
      if (d < best) {
        best = d;
        next = { dx, dz };
      }
    }
  if (best < 0.58) return jet();
  if (next) {
    const { dx, dz } = next;
    if (abs(dx) > abs(dz)) return aim(dx > 0 ? 'KeyD' : 'KeyA', 'aim the water jet', true, best < 1.38);
    return aim(dz > 0 ? 'KeyS' : 'KeyW', 'aim the water jet', true, best < 1.38);
  }
  if (s.ready) return aim('Enter', 'Finish the cut');
  return aim(
    'Digit1',
    solid ? (w.removed < 0.001 ? 'break asphalt first' : 'break more asphalt') : 'return to the cab',
  );
}
