// Pulse actual keys. Estimate the distance still in the hoses from
// visible joint speed and close the lever before arriving on target.
import { actionKey } from '../src/controls.js';
import { angles, polar, RIG, TOOTH } from '../src/machine.js';
const { abs, max } = Math;
const n = (v) => v.toFixed(3),
  fmt = (p) => [p.fore, p.y, p.angle, p.yaw].map(n).join(' ');
export function player(s, apply) {
  const d = s.drive,
    j = s.joints;
  const track = [];
  let stop = false;
  let duration = 0;
  function press(keys, frames) {
    if (stop) return;
    const chord = Array.isArray(keys) ? keys.join('+') : keys;
    duration += frames;
    if (duration > 120000) throw Error('timeout');
    if (track.at(-1)?.chord === chord) track.at(-1).frames += frames;
    else track.push({ chord, frames });
    if (apply(chord, frames) === false) stop = true;
  }
  function nudge(target, opts = {}) {
    let active = 0,
      again = 0;
    const tol = opts.tol ?? 0.0055;
    const names = Object.keys(target);
    const debug = opts.debug;
    const time = s.t;
    const axisCmd = (k, sign) => actionKey(d, k, sign);
    const out = () => {
      if (debug)
        console.log(
          n(s.t - time),
          track.at(-1)?.chord,
          fmt(s.tip),
          'fill',
          n(s.B.load / s.capacity),
          s.arm.block,
          names.map((k) => k + '=' + n(j[k].a - target[k]) + '/' + n(j[k].v)).join(' '),
        );
    };
    let first = true;
    while (!stop && s.t < time + (opts.max ?? 9)) {
      if (opts.until?.(s)) return true;
      const lag =
        (s.scene.rain ? 0.255 : 0.195) + ((0.038 * s.B.load) / s.capacity) * (s.scene.rain ? 1.4 : 1);
      const keys = [];
      let far = 0,
        maxError = 0,
        motion = 0;
      for (const k of names) {
        const a = j[k];
        const v = a.v;
        const dr = target[k] - a.a;
        const lead = lag * (k === 'bucket' ? 0.87 : 1) * 0.84 - 1 / 60;
        const e = dr - v * lead - d.cmd[k] * a.max * 0.063;
        if (
          abs(e) > tol * 0.66 &&
          abs(dr) > tol * 0.4 &&
          (e * dr > 0 || (e * v < -0.00062 && abs(e) > tol * 2.4))
        ) {
          if (abs(e) > a.max * 0.142) far++;
          keys.push(axisCmd(k, Math.sign(e)));
        }
        motion = Math.max(motion, abs(v));
        maxError = max(maxError, abs(dr));
      }
      if (maxError < tol && motion < 0.021) return true;
      if (!far && keys.length) keys.push('Shift');
      if (opts.fine && far) keys.push('Shift');
      press(keys, far ? 6 : 4);
      if (debug && (!far || first || s.arm.block)) out();
      first = false;
      if (s.arm.block && keys.length) {
        if (++again > 4) {
          out();
          return false;
        }
      } else again = 0;
      if (++active > 180) break;
    }
    out();
    return false;
  }
  function go(target, opts = {}) {
    if (stop) return true;
    const ok = nudge(target, opts);
    if (!stop) press('', opts.rest ?? 6);
    if (process.env.TRACE)
      console.log(
        ok ? '✓' : '×',
        n(s.t),
        Object.keys(target).join('/'),
        fmt(s.tip),
        n(s.B.load / s.capacity),
        s.arm.block,
        n(s.truckLoad / s.capacity),
      );
    if (!ok && !stop && !opts.optional)
      throw Error(
        'Unreachable ' +
          JSON.stringify(target) +
          ' joints ' +
          JSON.stringify(angles(s.arm)) +
          ' ' +
          s.arm.block,
      );
    return ok;
  }
  return {
    press,
    go,
    get stopped() {
      return stop;
    },
    get track() {
      return track;
    },
    get duration() {
      return duration;
    },
  };
}
export function steer(S, p, goal, opts = {}) {
  if (p.stopped) return true;
  const a = S.arm;
  const wet = !!S.scene.rain;
  const d = S.drive;
  const map = { fore: 'stick', y: 'boom', yaw: 'swing' };
  const varName = { fore: 'reach', y: 'raise', yaw: 'slew' };
  const speed = { fore: 5.19, y: 5.46, yaw: 0.515 };
  const fields = Object.keys(goal);
  const t0 = S.t;
  let ok = false,
    block = 0;
  while (S.t - t0 < Math.max(opts.max || 7, 1)) {
    if (opts.until?.(S)) {
      ok = true;
      break;
    }
    const m = a.assist;
    const keys = [];
    let settled = true,
      fine = true;
    for (const k of fields) {
      const axis = map[k];
      const v = m?.[varName[k]] || 0;
      const tol = k === 'yaw' ? 0.0036 : (opts.tol ?? 0.039);
      const e = goal[k] - S.tip[k];
      const lag = (wet ? 0.154 : 0.108) + ((0.02 * S.B.load) / S.capacity) * (wet ? 1.4 : 1);
      const future = e - v * (lag - 1 / 60) - d.cmd[axis] * speed[k] * 0.065;
      const drive = Math.sign(future);
      if (
        Math.abs(future) > tol * 0.76 &&
        Math.abs(e) > tol * 0.45 &&
        (e * future > 0 || (Math.abs(future) > tol * 3.5 && future * v < 0))
      ) {
        keys.push(actionKey(d, axis, drive));
        if (Math.abs(future) > speed[k] * 0.166) fine = false;
      }
      if (Math.abs(v) > tol * 3 || Math.abs(e) > tol) settled = false;
    }
    if (settled) {
      ok = true;
      break;
    }
    if (keys.length && (fine || opts.fine)) keys.push('Shift');
    p.press(keys, fine ? 4 : 6);
    if (opts.debug) console.log('~', keys, n(S.t), fmt(S.tip), S.arm.block);
    if (p.stopped) {
      ok = true;
      break;
    }
    if (S.arm.block && ++block > 4) break;
  }
  p.press('', opts.rest ?? 6);
  if (process.env.TRACE)
    console.log(
      ok ? '✓' : '×',
      n(S.t),
      Object.keys(goal).join('/'),
      fmt(S.tip),
      n(S.B.load / S.capacity),
      S.arm.block,
      n(S.truckLoad / S.capacity),
    );
  if (!ok && !opts.optional)
    throw Error('Junior ' + JSON.stringify(goal) + ' tip ' + fmt(S.tip) + ' ' + S.arm.block);
  return ok;
}
import { inverse } from '../src/junior.js';
import { cellX, gradeReport, TOL } from '../src/field.js';

export function truckCycle(S, p) {
  const swing = S.truck.target.yaw;
  if (S.pilot === 'junior') {
    // Clear the finished floor before curling the last scoop.
    if (S.finalLoad && S.tip.y < 0.35) steer(S, p, { y: 0.5 });
    p.press('Space', 64);
    p.press('', 17);
    steer(S, p, { y: 2.3 });
    steer(S, p, { fore: 11.89, y: 9.12 });
    steer(S, p, { yaw: swing });
    p.press('E', 153);
    p.press('', 60);
    steer(S, p, { fore: 12.325 });
    return;
  }
  // Curling a partial bucket directly against a finished surface
  // would take another bite. Ease the boom up before securing it.
  if (S.finalLoad && S.B.load < S.capacity * 0.96 && S.tip.y < 0.53 - S.box.grade && S.tip.angle < -1.94)
    p.go({ boom: S.tip.boom + 0.105 }, { fine: true, tol: 0.006 });
  p.go({ bucket: -1.98 }, { tol: 0.024 });
  p.go({ boom: 1.042, stick: -1.385 });
  p.go({ swing });
  p.go({ bucket: 0.13 }, { until: (s) => !s.B.load, rest: 36 });
  p.go({ bucket: -1.98 }, { tol: 0.024 });
}

export function gradingPass(S, p, x, opts = {}) {
  const { z1, z2, grade } = S.box;
  const yaw = polar(S.arm.base, x, (z1 + z2) / 2).yaw;
  const fore = (z) => polar(S.arm.base, x, z).fore;
  const top = fore(z1 + 0.49),
    btm = fore(z2 - 0.024);
  const targetY = opts.altitude ?? -grade + 0.066;
  const ready = () => p.stopped || gradeReport(S.field).accuracy >= 0.95;
  const full = (s) => s.B.load >= s.capacity - 0.00001;
  if (S.pilot === 'junior') {
    steer(S, p, { yaw });
    steer(S, p, { fore: top, y: 0.31 });
    steer(S, p, { y: targetY }, { until: full });
    if (!ready() && !full(S)) steer(S, p, { fore: btm }, { until: full });
    // Finish a thin lip at the near edge before starting a scoop.
    if (S.base?.id === 'grade' && S.ready && !ready() && !full(S))
      steer(S, p, { fore: btm - 0.14 }, { until: full });
    return;
  }
  const start = inverse(top, 0.31, -1.955, yaw);
  const cut = inverse(top, targetY, -1.955, yaw);
  p.go({ swing: yaw });
  p.go({ stick: start.stick, boom: start.boom, bucket: start.bucket });
  const go = (target, opts = {}) => p.go(target, { until: full, optional: true, ...opts });
  if (!full(S)) go({ boom: cut.boom, stick: cut.stick, bucket: cut.bucket });
  if (ready() || full(S)) return;
  // Plan the arm's angles for a level pull. Keep the curl valve
  // closed. Only the keyboard can move the actual joints to the marks.
  const roll = cut.bucket;
  const radius = Math.hypot(RIG.stick + TOOTH * Math.cos(roll), TOOTH * Math.sin(roll));
  const phi = Math.atan2(TOOTH * Math.sin(roll), RIG.stick + TOOTH * Math.cos(roll));
  const qAt = (distance) => {
    const x = distance - RIG.forward,
      y = targetY - RIG.height;
    const sum = -Math.acos((x * x + y * y - RIG.boom ** 2 - radius ** 2) / (2 * RIG.boom * radius));
    return {
      boom: Math.atan2(y, x) - Math.atan2(radius * Math.sin(sum), RIG.boom + radius * Math.cos(sum)),
      stick: sum - phi,
    };
  };
  const count = Math.ceil((top - btm) / 0.43);
  for (let i = 1; i <= count; i++) {
    if (full(S) || ready()) return;
    const q = qAt(top + ((btm - top) * i) / count);
    if (!go(q, { fine: true, tol: 0.006 })) return;
  }
}
export function gradeBox(S, p, limit = 10) {
  const f = S.field,
    b = S.box,
    cx = (b.x1 + b.x2) * 0.5;
  let passes = 0;
  for (; passes < limit && !p.stopped; passes++) {
    if (S.finalLoad || gradeReport(f).accuracy >= 0.95) break;
    if (S.B.load > 0.001) truckCycle(S, p);
    const left = f.targets.filter((i) => f.h[i] > -b.grade + TOL);
    if (!left.length) break;
    const x =
      left.length >= f.targets.length * 0.31 ? cx : left.map(cellX).reduce((a, b) => a + b, 0) / left.length;
    gradingPass(S, p, x);
  }
  if (S.finalLoad && !p.stopped) truckCycle(S, p);
  return passes;
}
