// Two pilot valves. Turn the two links in the prototype's vertical work
// plane, then pass the resulting target through the normal bucket spring.
// The 3D arm solves its own IK from the actual (possibly blocked) teeth.
import { DT, PIV, L1, L2, BR, PX, SURF } from './simulation.js';
const { cos, sin, min, max, hypot, acos, atan2 } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
const keys = new Set(['w', 's', 'i', 'k', 'j', 'l', 'shift', ' ', 'f']);
const lugX = (a) => PX * (cos(a) - 2.29 * sin(a)),
  lugY = (a) => PX * (sin(a) + 2.29 * cos(a));

export function stroke(x, y, a, { boom, stick, curl, fine }) {
  const dx = x - PIV.x + lugX(a),
    dy = PIV.y - y - BR + lugY(a);
  const reach = hypot(dx, dy);
  const lower = atan2(dy, dx) - acos(clamp((L2 * L2 + reach * reach - L1 * L1) / (2 * reach * L2), -1, 1));
  const rate = fine ? 1.47 : 10.61;
  const lift = (boom * rate * PX * DT) / max(9 * PX, reach);
  const swing = (stick * rate * PX * DT) / L2;
  const to = clamp(a + curl * DT * (fine ? 0.43 : 1.71), -1.132, 0.669);
  const fore = lower + lift;
  // Boom rotates the full assembly. Stick rotates only the lower link.
  // During curl the teeth sweep an arc around the wrist.
  const tx = PIV.x + cos(lift) * dx - sin(lift) * dy + L2 * (cos(fore + swing) - cos(fore)) - lugX(to);
  const ty = PIV.y - BR - sin(lift) * dx - cos(lift) * dy - L2 * (sin(fore + swing) - sin(fore)) + lugY(to);
  const amount = min(1, ((fine ? 1.55 : 13.13) * PX * DT) / max(0.00001, hypot(tx - x, ty - y)));
  return {
    x: clamp(x + (tx - x) * amount, 17 * PX, 44 * PX),
    y: clamp(y + (ty - y) * amount, 12, SURF + 7.2 * PX),
    a: a + (to - a) * amount,
  };
}

export function twinSticks(game) {
  const held = new Set();
  const get = (key) => Number(held.has(key));
  function clear() {
    held.clear();
    const s = game.state?.sticks;
    if (!s) return;
    s.boom = s.stick = s.curl = 0;
    s.cut = s.fine = false;
    game.mouse.down = false;
  }
  function enable(on = true) {
    const S = game.state;
    clear();
    if (!on) {
      if (!S.sticks) return;
      S.sticks = null;
      delete S.B.pitch;
      game.input({ x: S.B.x, y: S.B.y, down: false, inside: false });
      return;
    }
    if (game.tool !== 1 || S.done) return;
    const { B } = S;
    const truck = B.x < 330;
    const x = truck ? ((S.box?.x1 || S.target.mark.x) + 0.71) * PX : B.x;
    S.sticks = { boom: 0, stick: 0, curl: 0, cut: false, fine: false, action: truck ? 'back' : '', home: x };
    B.pitch = -0.13;
    game.input({ x, y: truck ? SURF - 71 : B.y, down: false });
  }
  function dump() {
    const { B, sticks: s } = game.state;
    if (!s || s.action || B.load < 1) return false;
    clear();
    s.action = 'lift';
    s.home = clamp(B.x, 17 * PX, 44 * PX);
    return true;
  }
  function key(name, down) {
    if (!game.state?.sticks || !keys.has(name)) return false;
    if (down && name === 'f') dump();
    else if (down) held.add(name);
    else held.delete(name);
    return true;
  }
  function step() {
    const { B, sticks: s, done } = game.state;
    if (!s || done || game.tool !== 1) return;
    if (s.action) {
      if (s.action === 'lift' && B.y <= SURF - 36) s.action = 'swing';
      if (s.action === 'swing' && B.load < 1) s.action = 'back';
      const home = { x: s.home, y: SURF - 72, down: false };
      game.input(s.action === 'swing' ? { x: 113, y: SURF - 72, down: false } : home);
      const to = s.action === 'lift' || s.action === 'swing' ? -0.72 : -0.13;
      B.pitch += clamp(to - B.pitch, -2.18 * DT, 2.18 * DT);
      if (s.action === 'back' && Math.abs(B.x - s.home) < 4 && Math.abs(B.vx) < 32) {
        clear();
        s.action = '';
      }
      return;
    }
    s.boom = get('w') - get('s');
    s.stick = get('i') - get('k');
    s.curl = get('l') - get('j');
    s.fine = held.has('shift');
    s.cut = held.has(' ');
    const cmd = stroke(game.mouse.x, game.mouse.y, B.pitch, s);
    // A bank should not accumulate a hidden command many feet beyond
    // the wall. A short lead retains the lag without a surprise launch.
    const lead = (s.fine ? 0.51 : 2.19) * PX;
    const ratio = min(1, lead / max(0.001, hypot(cmd.x - B.x, cmd.y - B.y)));
    game.input({ x: B.x + (cmd.x - B.x) * ratio, y: B.y + (cmd.y - B.y) * ratio, down: s.cut });
    B.pitch = cmd.a;
  }
  return {
    step,
    key,
    enable,
    clear,
    dump,
    get on() {
      return !!game.state?.sticks;
    },
  };
}
