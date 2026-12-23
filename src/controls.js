// Hand positions use the pilot's convention. Forward on a stick is negative Y.
// Map AFTER the dead zone, so the keyboard, touch and a pair of analog sticks
// agree when the pattern changes in the middle of a shift.
export const PRO = 'pro';
export const JUNIOR = 'junior';
export const AXES = ['swing', 'boom', 'stick', 'bucket'];
export const KEY_NAMES = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: 'Space',
  Shift: 'Shift',
  Escape: 'Esc',
  Enter: 'Enter',
  Tab: 'Tab',
};
export const keyName = (code) => KEY_NAMES[code] || code.replace(/^Key|^Digit/, '');

export function codeOf(key) {
  if (key === ' ') return 'Space';
  const k = String(key);
  if (k === 'ShiftLeft' || k === 'ShiftRight' || k.toLowerCase() === 'shift') return 'Shift';
  if (k.length === 1 && /[a-z]/i.test(k)) return 'Key' + k.toUpperCase();
  if (k.length === 1 && /[0-9]/.test(k)) return 'Digit' + k;
  if (k.toLowerCase() === 'space') return 'Space';
  if (k.startsWith('Arrow') || k.startsWith('Key') || k.startsWith('Digit')) return k;
  for (const code in KEY_NAMES) if (KEY_NAMES[code] === k) return code;
  return k;
}
export const pilots = {
  iso: {
    swing: ['KeyD', 'KeyA'],
    boom: ['KeyK', 'KeyI'],
    stick: ['KeyS', 'KeyW'],
    bucket: ['KeyJ', 'KeyL'],
  },
  sae: {
    swing: ['KeyD', 'KeyA'],
    boom: ['KeyS', 'KeyW'],
    stick: ['KeyK', 'KeyI'],
    bucket: ['KeyJ', 'KeyL'],
  },
  junior: {
    swing: ['KeyD', 'KeyA'],
    boom: ['KeyK', 'KeyI'],
    stick: ['KeyS', 'KeyW'],
    bucket: ['Space', 'KeyE'],
  },
};
const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const left = ['KeyA', 'KeyD', 'KeyW', 'KeyS'];
const right = ['KeyJ', 'KeyL', 'KeyI', 'KeyK'];
const assist = ['Space', 'KeyE', 'KeyI', 'KeyK'];
// Junior arrows span both hands. W/S always control reach.
const juniorArrows = ['KeyA', 'KeyD', 'KeyI', 'KeyK'];
const arrowKeys = (d) => (d.mode === JUNIOR ? juniorArrows : right);
export function displayKey(d, code) {
  const index = d.arrows ? arrowKeys(d).indexOf(code) : -1;
  return index < 0 ? code : arrows[index];
}
export const mapOf = (d) =>
  d.mode === JUNIOR ? pilots.junior : d.pattern === 'SAE' ? pilots.sae : pilots.iso;
// Pro raises the boom with the upper key, but pulling the physical
// lever back still raises it. Junior already uses up for both.
export const proBoomAxis = (d) => (d.mode === JUNIOR ? -1 : d.pattern === 'SAE' ? 1 : 3);
export function actionKey(d, axis, direction) {
  return displayKey(d, mapOf(d)[axis][direction > 0 ? 1 : 0]);
}
export function actionFor(d, code) {
  let key = codeOf(code);
  const mirror = arrows.indexOf(key);
  if (mirror >= 0) key = arrowKeys(d)[mirror];
  const mapping = mapOf(d);
  for (const name of AXES) {
    const index = mapping[name].indexOf(key);
    if (index >= 0) return { axis: name, sign: index ? 1 : -1, code: key };
  }
}
export function createDrive(mode = PRO, pattern = 'ISO') {
  return {
    mode: mode === JUNIOR ? JUNIOR : PRO,
    pattern: pattern === 'SAE' ? 'SAE' : 'ISO',
    keys: {},
    holds: {},
    physical: {},
    axes: [0, 0, 0, 0],
    levers: [0, 0, 0, 0],
    analog: [0, 0, 0, 0],
    cmd: { swing: 0, boom: 0, stick: 0, bucket: 0 },
    device: 'keys',
    fine: false,
    arrows: false,
    active: false,
    peek: false,
    pad: false,
    learned: {},
    idle: 0,
    mistake: 0,
    lastUsed: {},
  };
}
export function neutral(d) {
  d.keys = {};
  d.holds = {};
  d.physical = {};
  d.padFine = d.padPeek = false;
  d.axes.fill(0);
  d.levers.fill(0);
  d.analog.fill(0);
  d.active = d.fine = d.peek = false;
  for (const k of AXES) d.cmd[k] = 0;
}
export function changePilot(d, mode, pattern) {
  // A held lever has a new meaning in the other seat. Keep only the
  // physical modifiers common to every station, including either Shift.
  const keys = d.physical;
  neutral(d);
  for (const key in keys) {
    if (keys[key] === 'Shift' || keys[key] === 'KeyV') press(d, key);
  }
  d.fine = !!d.keys.Shift;
  d.peek = !!d.keys.KeyV;
  if (mode === PRO || mode === JUNIOR) d.mode = mode;
  if (pattern === 'SAE' || pattern === 'ISO') d.pattern = pattern;
  d.arrows = false;
  d.mistake = 4;
  d.idle = 0;
  d.lastUsed = {};
}
export function keySet(keys) {
  const pressed = {};
  if (typeof keys === 'string') keys = keys === ' ' ? ['Space'] : keys.split(/[+,\s]+/);
  if (Array.isArray(keys) || keys instanceof Set) {
    for (const k of keys) if (k) pressed[codeOf(k)] = true;
  } else {
    for (const k in keys) if (keys[k]) pressed[codeOf(k)] = true;
  }
  return pressed;
}
export const clip = (n, low = -1, high = 1) => Math.max(low, Math.min(high, n));
export function deadZone(value, dz = 0.12) {
  return !value || Math.abs(value) <= dz ? 0 : clip((value - Math.sign(value) * dz) / (1 - dz));
}
// Keep the gentle initial slope of the approved pilot. Coming off a key
// closes its valve more quickly than applying power. Fluid and steel retain
// their velocity independently of this virtual spring.
export function ramp(current, target, dt) {
  const braking = (current * target <= 0 && current !== 0) || Math.abs(target) < Math.abs(current);
  const v = current + (target - current) * Math.min(1, (braking ? 12 : 3.4) * dt);
  return Math.abs(v) < 0.0005 ? 0 : v;
}
export function mix(d, dt) {
  const junior = d.mode === JUNIOR;
  const sae = !junior && d.pattern === 'SAE';
  const k = d.keys;
  const aliases = arrowKeys(d);
  const boomAxis = proBoomAxis(d);
  const fine = (d.fine = !!(k.Shift || d.padFine));
  d.peek = !!(k.KeyV || d.padPeek);
  let input = false;
  for (let j = 0; j < 4; j++) {
    const hand = j < 2 ? left : junior ? assist : right;
    const a = (j % 2) * 2;
    const mirror = hand[a] === aliases[a];
    const neg = !!(k[hand[a]] || (mirror && k[arrows[a]]));
    const pos = !!(k[hand[a + 1]] || (mirror && k[arrows[a + 1]]));
    if (mirror && (neg || pos)) d.arrows = !!(k[arrows[a]] || k[arrows[a + 1]]);
    const pressure = d.analog[j] || 0;
    // Meter at the valve input. Releasing Shift and a movement key on
    // the same frame must not re-amplify the lever on its way to neutral.
    const scale = fine ? 0.2 : 1;
    const b = ramp(d.axes[j], (Number(pos) - Number(neg)) * scale, dt);
    d.axes[j] = b;
    const keyed = j === boomAxis ? -b : b;
    d.levers[j] = clip(keyed + pressure * scale, -scale, scale);
    if (neg || pos || Math.abs(pressure) > 0.01) input = true;
  }
  const [lx, ly, rx, ry] = d.levers;
  d.cmd.swing = -lx;
  d.cmd.stick = sae ? -ry : -ly;
  d.cmd.boom = junior ? -ry : sae ? ly : ry;
  d.cmd.bucket = rx;
  d.active = input;
  d.idle = input ? 0 : d.idle + dt;
  d.mistake = Math.max(0, d.mistake - dt);
  return d.cmd;
}

// A Mac can send both edges of a short tap between frames. Preserve a
// two-tick impulse, including Shift when a chord is released together.
// Longer holds use the key edges themselves. Never synthesize repeats.
export function press(d, raw) {
  const code = codeOf(raw);
  if (!d.keys[code]) d.holds[code] = 2;
  d.keys[code] = true;
  d.device = 'keys';
  d.physical[raw] = code;
}
export function release(d, raw) {
  const code = codeOf(raw);
  delete d.physical[raw];
  if (!d.holds[code] && !Object.values(d.physical).includes(code)) delete d.keys[code];
}
export function sampleDone(d) {
  for (const code in d.holds) {
    if (--d.holds[code] <= 0) {
      delete d.holds[code];
      if (!Object.values(d.physical).includes(code)) delete d.keys[code];
    }
  }
}
