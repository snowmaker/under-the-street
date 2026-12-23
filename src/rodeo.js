// Every moving part advances at the same 60 Hz as the excavator. The aim
// guide is a separate reader. It can't move a prop or cause a score.
import { actionKey, clip } from './controls.js';
import { fromHouse, inBucket, RIG, profile } from './machine.js';
import { inverse, FLAT, beginAssist } from './junior.js';
import { podium, medalName } from './rodeo-events.js';
const { hypot, cos, sin, abs, sqrt, max, min, sign } = Math;
const gravity = 32.174;
export const BALL = 0.469;
export const RIM = 1.525,
  WIRE = 0.068,
  BOARD = 2.38;
export const TIRE = {
  outer: 1.55,
  inner: 0.896,
  thickness: 0.663,
  post: 0.16,
  length: 3.18,
  base: 0.299,
  top: 3.39,
};
export const PIN = { base: 2.46, height: 2.36, radius: 0.386, gap: 0.211 };
export const pinOutline = [
  [0.01, 0],
  [0.26, 0],
  [0.298, 0.038],
  [0.35, 0.294],
  [0.386, 0.56],
  [0.381, 0.791],
  [0.342, 0.985],
  [0.291, 1.131],
  [0.224, 1.293],
  [0.178, 1.436],
  [0.16, 1.548],
  [0.153, 1.693],
  [0.16, 1.821],
  [0.201, 1.928],
  [0.231, 2.009],
  [0.236, 2.106],
  [0.223, 2.185],
  [0.178, 2.274],
  [0.11, 2.335],
  [0.01, PIN.height],
];
const at = (base, yaw, fore, y) => ({ ...fromHouse(base, yaw, fore, y), fore, yaw });
const moving = (p) => ({ ...p, vx: 0, vy: 0, vz: 0 });
const flatDist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const floor = BALL / RIG.scoop + 0.186;
const rear = 1.512;

export function rodeoPose(id) {
  if (id === 'dunk') return inverse(12.13, 3.13, -2.738);
  if (id === 'tires') return inverse(12.18, 3.17, FLAT);
  return inverse(9.5, 2.965, FLAT);
}

export function prepRodeo(s) {
  const base = s.arm.base,
    p = s.tip;
  const r = (s.rodeo = {
    id: s.base.id,
    ticks: 0,
    time: 0,
    score: 0,
    goal: 1,
    held: false,
    misses: 0,
    result: '',
    live: false,
  });
  if (r.id === 'dunk') {
    r.goalpost = at(base, 0.386, 13.095, 4.65);
    r.held = true;
    r.ball = {
      ...moving(inBucket(p, rear, floor)),
      roll: 0,
      axis: p.yaw,
      speed: 0,
      slide: rear,
      bounces: 0,
      clean: true,
    };
    beginAssist(s.arm);
    s.arm.assist.grip = true;
  } else if (r.id === 'tires') {
    r.goalpost = at(base, 0.463, 12.86, TIRE.top);
    r.rack = at(base, 0, 13.18, TIRE.base);
    r.goal = 3;
    r.tires = [2, 1, 0].map((i) => ({ ...moving(r.rack), y: shelf(i), stage: 'rack' }));
    r.hook = hook(p);
  } else {
    r.goalpost = at(base, 0.266, 13.47, PIN.base);
    r.pins = [1, 0, -1].map((i) => {
      const q = at(base, r.goalpost.yaw + PIN.gap * i, r.goalpost.fore, PIN.base);
      return { ...moving(q), post: q, target: i === 0, spin: 0, lean: 0, dir: 0, hit: false };
    });
  }
}

// Project the metal into the prop's coordinate frame. The bucket cheeks
// cover the whole side profile. Distances on the cutting edge use its
// full 2.46-foot span, so a corner touch still counts.
function shell(p, q, radius) {
  const dx = q.x - p.x,
    dz = q.z - p.z,
    dy = q.y - p.y;
  const side = max(0, abs(dx * p.sideX + dz * p.sideZ) - RIG.half);
  if (side > radius || dx * dx + dz * dz + dy * dy > 16) return false;
  const u = dx * p.sideZ - dz * p.sideX,
    c = cos(p.pitch),
    s = sin(p.pitch);
  const x = (u * c + dy * s) / RIG.scoop,
    y = (dy * c - u * s) / RIG.scoop;
  const limit = (radius * radius - side * side) / (RIG.scoop * RIG.scoop);
  let inside = false;
  for (let i = 1; i < profile.length; i++) {
    const [x1, y1] = profile[i - 1],
      [x2, y2] = profile[i];
    const ax = x2 - x1,
      ay = y2 - y1;
    const t = clip(((x - x1) * ax + (y - y1) * ay) / (ax * ax + ay * ay), 0, 1);
    if ((x - x1 - ax * t) ** 2 + (y - y1 - ay * t) ** 2 <= limit) return true;
    if (y1 > y !== y2 > y && x < x1 + (ax * (y - y1)) / ay) inside = !inside;
  }
  return inside;
}

export function yardBlock(r, p) {
  for (const [x, y] of profile) if (inBucket(p, x, y).y < 0.001) return 'road';
  const goal = r.goalpost;
  if (r.id === 'dunk') {
    if (flatDist(goal, p) > 7) return;
    const c = cos(goal.yaw),
      s = sin(goal.yaw);
    const width = RIG.half * abs(c * p.sideZ + s * p.sideX);
    for (const [x, y] of profile) {
      const q = inBucket(p, x, y),
        dx = q.x - goal.x,
        dz = q.z - goal.z;
      const z = -dx * s - dz * c;
      if (
        z + width >= BOARD - 0.09 &&
        z - width < BOARD + 0.2 &&
        abs(dx * c - dz * s) < 4.35 &&
        q.y > goal.y - 0.72 &&
        q.y < goal.y + 3.24
      )
        return 'board';
    }
    if (p.y < goal.y + 2.5 && p.y > goal.y - 3.2) {
      for (let i = 0; i < 32; i++) {
        const phi = (i * Math.PI) / 16;
        if (shell(p, { x: goal.x + RIM * cos(phi), y: goal.y, z: goal.z + RIM * sin(phi) }, WIRE + 0.118))
          return 'rim';
      }
    }
  } else if (r.id === 'tires') {
    if (p.y < goal.y + 1.7 && flatDist(p, goal) < 4.4)
      for (let h = goal.y; h >= 0; h -= 0.24)
        if (shell(p, { ...goal, y: h }, TIRE.post + 0.04)) return 'post';
  } else if (p.y < PIN.base + 2.67) {
    for (const pin of r.pins) {
      if (flatDist(p, pin.post) > 4.8) continue;
      for (let y = PIN.base - 0.49; y > 0; y -= 0.41) if (shell(p, { ...pin.post, y }, 0.51)) return 'post';
    }
  }
}

function reflect(q, x, y, z, k, overlap) {
  const v = q.vx * x + q.vy * y + q.vz * z;
  q.x += x * overlap;
  q.y += y * overlap;
  q.z += z * overlap;
  if (v >= 0) return 0;
  q.vx -= (1 + k) * v * x;
  q.vy -= (1 + k) * v * y;
  q.vz -= (1 + k) * v * z;
  return -v;
}
function shot(s, dt, fx) {
  const r = s.rodeo,
    b = r.ball,
    g = r.goalpost,
    p = s.tip;
  if (r.held) {
    // Rolling ball on the steel pan. Tangential acceleration includes
    // rotational inertia, then the lip adds its own world-space velocity.
    b.speed -= ((gravity * 5) / 7) * sin(p.pitch + 0.013) * dt;
    b.speed *= 0.993;
    b.slide += (b.speed * dt) / RIG.scoop;
    if (b.slide > rear) {
      b.slide = rear;
      b.speed = 0;
    }
    const now = inBucket(p, b.slide, floor);
    b.vx = (now.x - b.x) / dt;
    b.vy = (now.y - b.y) / dt;
    b.vz = (now.z - b.z) / dt;
    b.axis = p.yaw;
    b.roll -= (b.speed * dt) / BALL;
    Object.assign(b, now);
    if (b.slide <= -0.03) {
      r.held = false;
      b.fall = s.t;
      b.spin = -b.speed / BALL;
      r.release = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz };
    }
    return;
  }
  const cs = cos(g.yaw),
    sn = sin(g.yaw);
  // Four substeps resolve the thin rim even on a running throw.
  for (let i = 0; i < 4; i++) {
    const h = dt / 4,
      old = b.y;
    b.vy -= gravity * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.z += b.vz * h;
    b.roll += b.spin * h;
    const dx = b.x - g.x,
      dz = b.z - g.z,
      dy = b.y - g.y;
    const radial = max(1e-6, hypot(dx, dz)),
      rim = hypot(radial - RIM, dy);
    const deep = -dx * sn - dz * cs;
    if (rim < BALL + WIRE && rim > 0) {
      const u = (radial - RIM) / (radial * rim);
      const hit = reflect(b, dx * u, dy / rim, dz * u, 0.604, BALL + WIRE - rim);
      b.clean = false;
      if (hit > 1) fx('rim', hit);
    }
    if (abs(dx * cs - dz * sn) < 3.53 && dy > -0.68 && dy < 3.28 && abs(deep - BOARD) < BALL + 0.078) {
      const side = sign(BOARD - deep);
      if (reflect(b, sn * side, 0, cs * side, 0.708, BALL + 0.078 - abs(deep - BOARD)) > 1) fx('bounce', 5);
      b.clean = false;
    }
    if (!s.done && old >= g.y && b.y < g.y && b.vy < 0 && radial <= RIM - BALL - WIRE + 0.006) {
      b.swish = s.t;
      b.vx *= 0.44;
      b.vz *= 0.44;
      b.vy *= 0.755;
      r.score = 1;
      r.centerError = radial;
      fx('net');
      return b.clean ? 'Swish!' : 'Through the hoop';
    }
    if (b.y <= BALL) {
      if (b.vy < -1.2) {
        b.bounces++;
        fx('bounce', -b.vy);
      }
      reflect(b, 0, 1, 0, 0.718, BALL - b.y);
      b.vx *= 0.873;
      b.vz *= 0.873;
      b.spin *= 0.91;
      if (!s.done) return false;
    }
  }
}

// The sling is hung from the wrist pin, independent of the lip. A curl
// closes the fingers at the top tire. Once lifted it swings as a damped
// pendulum and keeps its horizontal velocity on release.
const shelf = (i) => TIRE.base + TIRE.thickness * (i + 0.5);
function hook(p) {
  return { x: p.wrist.x, y: p.wrist.y - TIRE.length, z: p.wrist.z };
}
const gap = TIRE.inner - TIRE.post;
const casing = TIRE.outer + TIRE.post;
const halfTire = TIRE.thickness * 0.5;
// A tire can only start surrounding the pole by crossing the cap from
// above. Under the cap there's a hard wall, on the outside or the inside
// of the casing depending on how the player got there.
function onPost(r, q, before, carried) {
  const g = r.goalpost;
  const d = flatDist(q, g);
  const cap = g.y + halfTire;
  if (q.y > cap) {
    q.threaded = false;
    return;
  }
  if (before >= cap - 1e-6 && d <= gap && !q.threaded && q.vy <= 0) {
    q.threaded = true;
    q.vx *= 0.45;
    q.vz *= 0.45;
    r.centerError = d;
  }
  if (q.threaded) {
    if (d > gap) reflect(q, (g.x - q.x) / d, 0, (g.z - q.z) / d, 0.19, d - gap);
    return;
  }
  if (d >= casing) return;
  const nx = (q.x - g.x) / (d || 1),
    nz = (q.z - g.z) / (d || 1);
  if (before < cap - 1e-6) {
    reflect(q, nx, 0, nz, 0.125, casing - d);
  } else {
    // The harness can balance the tread on the tip. A released sidewall
    // strikes the small rounded cap and kicks away.
    q.y = cap;
    if (!carried) {
      q.vx = 4.88 * nx;
      q.vz = 4.88 * nz;
      q.vy = max(0, -q.vy * 0.135);
    }
  }
}
export function tireFit(r, p) {
  const q = r.tires[r.score],
    u = hook(p);
  return q && q.stage === 'rack' && flatDist(u, q) < 0.87 && u.y > q.y - 1.89 && u.y < q.y + 0.481;
}
function stack(s, dt, fx, say) {
  const r = s.rodeo,
    p = s.tip;
  const q = r.tires[r.score],
    w = p.wrist;
  r.hook = hook(p);
  if (!q) return;
  if (q.stage === 'rack' && tireFit(r, p) && p.pitch < -0.207 && s.drive.cmd.bucket < -0.033) {
    q.stage = 'lift';
    r.held = true;
    r.grab = s.t;
    fx('hook');
    s.drive.mistake = 0;
  }
  if (q.stage === 'lift') {
    for (const k of ['x', 'z']) {
      const v = 'v' + k;
      q[v] += dt * ((w[k] - q[k]) * 12.1 - q[v] * 5.63);
      q[k] += q[v] * dt;
    }
    const swing = flatDist(q, w);
    const oldY = q.y;
    const lowY = flatDist(q, r.rack) < TIRE.outer * 2 ? shelf(2 - r.score) : shelf(r.score);
    const taut = w.y - sqrt(max(0.72, TIRE.length ** 2 - swing * swing));
    // The webbing can pull a load up. If the hooks go slack or the load
    // clears an edge it descends under gravity, never faster.
    q.y = max(min(lowY, oldY), taut, oldY + (q.vy - gravity * dt) * dt);
    onPost(r, q, oldY, true);
    q.vy = clip((q.y - oldY) / dt, -8.7, 8.7);
    if (p.pitch > -0.203 && s.drive.cmd.bucket > 0.032) {
      q.stage = 'drop';
      r.held = false;
      r.release = { x: q.x, y: q.y, z: q.z, vx: q.vx, vy: q.vy, vz: q.vz };
      fx('hook');
    }
  } else if (q.stage === 'drop') {
    const h = halfTire,
      oldY = q.y;
    q.vy -= gravity * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.z += q.vz * dt;
    onPost(r, q, oldY, false);
    if (q.threaded && q.y <= shelf(r.score)) {
      q.y = shelf(r.score);
      q.stage = 'stacked';
      q.landed = s.t;
      q.vx = q.vy = q.vz = 0;
      r.score++;
      r.placed = s.t;
      fx('rubber');
      if (r.score === 3) return 'Three on the post';
      fx('ring', r.score);
    } else if (q.y <= h) {
      q.y = h;
      q.stage = 'miss';
      q.expire = s.t + 0.98;
      r.misses++;
      s.drive.mistake = 4;
      fx('rubber');
      say('Miss · +3 s. Tire back on the pallet.', 2.27);
    }
  } else if (q.stage === 'miss' && s.t > q.expire) {
    Object.assign(q, moving(r.rack), { y: shelf(2 - r.score), stage: 'rack', threaded: false });
  }
}

const body = [
  [0.21, 0.317],
  [0.51, 0.377],
  [0.81, 0.384],
  [1.14, 0.308],
  [1.47, 0.181],
  [1.735, 0.161],
  [2.046, 0.228],
  [2.169, 0.183],
];
function pins(s, old, dt, fx) {
  const r = s.rodeo,
    p = s.tip;
  const mid = r.pins[1];
  for (const q of r.pins) {
    if (!s.done && !q.hit && flatDist(q, p) < 4.65) {
      for (const [h, radius] of body) {
        if (!shell(p, { x: q.x, y: q.y + h, z: q.z }, radius)) continue;
        q.hit = true;
        q.when = s.t;
        const dx = p.center.x - old.center.x,
          dz = p.center.z - old.center.z;
        q.dir = hypot(dx, dz) > 0.0003 ? Math.atan2(dx, dz) : Math.atan2(q.x - p.x, q.z - p.z);
        const strength = clip((hypot(dx, dz) + abs(p.y - old.y) * 0.44) / dt, 0, 13);
        q.vx = sin(q.dir) * (0.54 + strength * 0.46);
        q.vz = cos(q.dir) * (0.54 + strength * 0.46);
        q.vy = min(1.16, strength * 0.13);
        q.spin = 1.18 + strength * (0.446 + h * 0.063);
        q.speed = strength;
        fx('pin', strength);
        if (!q.target) r.foul = 'White pin touched';
        break;
      }
    }
    if (!q.hit) continue;
    const flying = flatDist(q, q.post) > 0.46 || q.lean > 0.94;
    q.vy -= gravity * dt;
    q.y += q.vy * dt;
    q.x += q.vx * dt;
    q.z += q.vz * dt;
    if (!flying && q.y < PIN.base) {
      q.y = PIN.base;
      q.vy = 0;
    }
    q.lean += q.spin * dt;
    if (!flying) q.spin += 9.07 * sin(q.lean) * dt;
    const floor = max(0.315 * abs(sin(q.lean)), 0.27 - PIN.height * cos(q.lean));
    if (flying && q.y <= floor) {
      q.y = floor;
      q.vy = max(0, -q.vy * 0.193);
      q.vx *= 0.913;
      q.vz *= 0.913;
      q.spin += (21.3 * (Math.PI / 2 - q.lean) - 9.86 * q.spin) * dt;
      q.spin *= 0.97;
      q.down = true;
    }
  }
  if (s.done) return;
  if (r.foul) return false;
  if (mid.down || mid.y < PIN.base - 0.755) {
    r.score = 1;
    return 'Clean strike';
  }
}
export function rodeoStep(s, old, dt, effects, say) {
  const r = s.rodeo;
  if (!s.done) {
    if (s.drive.active) r.live = true;
    if (!r.live) return;
    r.ticks++;
    r.time = r.ticks * dt + r.misses * 3;
  }
  const fx = (type, amount) => effects.onEffect?.(type, s, amount);
  let score;
  if (r.id === 'dunk') score = shot(s, dt, fx);
  else if (r.id === 'pins') score = pins(s, old, dt, fx);
  else if (!s.done) score = stack(s, dt, fx, say);
  if (s.done) return;
  s.progress = r.score / r.goal;
  if (score == null) return;
  r.result = score || r.foul || 'Missed the hoop';
  r.medal = score ? podium(s.base, r.time) : 0;
  r.trophy = medalName[r.medal];
  s.stars = r.medal;
  s.done = { ok: !!score };
  s.xray = false;
  s.finishedAt = s.t;
  effects.onEnd?.(s);
}

// From here down this module is read-only. Stopping projections come
// from the standard cab instrument, including the keyboard's release lag.
export function rodeoCue(s, toward) {
  const r = s.rodeo,
    t = r.goalpost,
    p = s.tip,
    kid = s.pilot === 'junior';
  const move = (axis, amount, text, fine = false) => ({
    axis,
    sign: sign(amount),
    code: actionKey(s.drive, axis, sign(amount)),
    hold: true,
    fine,
    text,
  });
  const up = (text, dir = 1, slow = false) => move('boom', dir, text, slow);
  const swing = (marker, text, threshold = 0.03) => {
    const yaw = marker.yaw - toward.yaw;
    return abs(yaw) > threshold ? move('swing', yaw, text, abs(yaw) < 0.132) : null;
  };
  const reach = (diff, text) => move('stick', diff, text, abs(diff) < 1.19);
  const tip = (text) => move('bucket', 1, text);
  const curl = (text) => move('bucket', -1, text);
  if (r.id === 'dunk') {
    if (!r.held) return { text: 'Ball in flight' };
    if (s.arm.block === 'board') return reach(-1, 'clear the backboard');
    if (s.arm.block === 'rim') return move('swing', p.yaw > t.yaw ? 1 : -1, 'back away from the rim');
    if (s.drive.cmd.bucket > 0.059 || r.ball.slide < 1.45) return tip('roll the ball out');
    if (toward.y < 7.69 && toward.boom < 1.036) return up('lift above the hoop');
    if (toward.y < 6.2) return reach(1.75, 'reach higher');
    if (toward.pitch > -0.11 && !kid) return curl('cradle the ball');
    const miss = t.fore - (kid ? toward.fore + 1.074 : toward.wristF - 0.17);
    if (abs(miss) > 0.774) return reach(miss, miss < 0 ? 'shorten the shot' : 'bring the ball forward');
    const rotate = swing(t, 'aim for the hoop', 0.031);
    if (rotate) return rotate;
    if (abs(p.yaw - t.yaw) > 0.047 || s.speed > 1.36) return { text: 'Let the arm settle' };
    return tip('roll the ball out');
  }
  if (r.id === 'pins') {
    if (r.pins.some((q) => q.hit)) return { text: 'Hands off the sticks' };
    const turn = swing(t, 'line up with red', 0.034);
    if (turn && p.fore > 11.27) return reach(-1.4, 'clear the white pins');
    if (turn) return turn;
    if (toward.y > 4.52) return up('lower to pin height', -1, true);
    if (toward.y < 2.625 || s.arm.block === 'post') return up('clear the post');
    return move('stick', 1, 'knock red off');
  }
  const q = r.tires[r.score];
  if (!q || q.stage === 'drop') return { text: 'Let the tire land' };
  if (q.stage === 'miss') return { text: 'Miss · returning tire' };
  if (q.stage === 'rack') {
    const turn = swing(r.rack, 'return to the pallet', 0.022);
    if (turn) return p.y < 2.84 && abs(p.yaw - t.yaw) < 0.28 ? up('clear the post') : turn;
    const wantY = q.y + TIRE.length + 0.046;
    if (!kid && toward.pitch < -0.91) return tip('level the empty hook');
    if (!kid && toward.pitch > 0.54) return curl('level the empty hook');
    if (tireFit(r, p) && abs(toward.wristF - r.rack.fore) < 0.56 && toward.wristY <= wantY + 0.349)
      return curl('hook the top tire');
    if (kid) {
      const dist = r.rack.fore - (toward.fore + 1);
      if (abs(dist) > 0.29) return reach(dist, 'center over the tire');
      const diff = wantY - 2.1 - toward.y;
      if (abs(diff) > 0.27) return up('lower to the tire', diff, abs(diff) < 1.08);
    } else {
      const q0 = inverse(r.rack.fore - 1, wantY - 2.1, FLAT);
      const stick = q0.stick - (toward.stick - toward.boom),
        boom = q0.boom - toward.boom;
      if (abs(stick) > 0.043) return move('stick', stick, 'line up the hook', abs(stick) < 0.189);
      if (abs(boom) > 0.036)
        return up(boom > 0 ? 'raise the hook' : 'lower to the tire', boom, abs(boom) < 0.152);
    }
    if (!tireFit(r, p)) {
      if (toward.wristY > wantY + 0.23) return up('lower to the tire', -1, true);
      if (toward.wristY < wantY - 1.36) return up('raise the hook', 1, true);
      if (abs(toward.wristF - r.rack.fore) > 0.46)
        return reach(r.rack.fore - toward.wristF, 'center over the tire');
      return { text: 'Let the hooks settle' };
    }
    return curl('hook the top tire');
  }
  if (s.arm.block === 'post' && !q.threaded) return up('lift clear of the post');
  if (s.drive.cmd.bucket > 0.07 || q.threaded) return tip('drop onto the post');
  if (!kid && p.pitch > -0.63 && s.t - r.grab < 1.08) return curl('secure the hooks');
  const reachAtRelease = kid ? toward.wristF - 0.19 : toward.wristF;
  if (toward.wristY < 7.756 && toward.boom < 1.03) return up('lift above the post');
  const dist = t.fore - reachAtRelease;
  if (abs(dist) > 0.412) return reach(dist, 'center the sling');
  const turn = swing(t, 'swing to the post', 0.0176);
  if (turn) return turn;
  if (flatDist(t, q) > 0.634 || hypot(q.vx, q.vz) > 0.53) return { text: 'Let the sling settle' };
  return tip('drop onto the post');
}
