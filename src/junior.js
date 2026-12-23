import { clip, AXES } from './controls.js';
import { RIG, TOOTH, LIMITS, forward, angles, distance } from './machine.js';
const { sin, cos, acos, atan2, abs, max, min } = Math;
const bound = (k, x) => clip(x, LIMITS[k][0], LIMITS[k][1]);
export const FLAT = -2.015,
  CARRY = -2.82,
  OPEN = -0.78;

// Solve the wrist first. The negative elbow is the only branch that puts
// the stick outside the cab. Clamp to the annulus before taking acos, so
// an impossible point at the end of a long drag cannot fold the linkage.
export function inverse(fore, y, angle, swing = 0) {
  const x = fore - RIG.forward - TOOTH * cos(angle);
  const h = y - RIG.height - TOOTH * sin(angle);
  const a = RIG.boom,
    b = RIG.stick;
  const stick = bound('stick', -acos(clip((x * x + h * h - a * a - b * b) / (2 * a * b))));
  const boom = bound('boom', atan2(h, x) - atan2(b * sin(stick), a + b * cos(stick)));
  return { swing: bound('swing', swing), boom, stick, bucket: bound('bucket', angle - boom - stick) };
}
// At the end of a dump the arm can be too long to level the empty
// cutting edge in place. Find the nearest reachable point on the same
// horizontal line. Start on the inside of the arc, keep the height,
// and leave the extension limit in the operator's control.
function recoverLevel(arm, p, yaw, angle) {
  const solve = (reach) => {
    const q = inverse(reach, p.y, angle, yaw);
    const tip = forward(arm, q);
    return abs(tip.y - p.y) + abs(tip.fore - reach) + abs(tip.angle - angle) < 1e-6 ? q : null;
  };
  for (const dir of [-1, 1]) {
    let wrong = p.fore;
    for (const radius of [0.045, 0.12, 0.25]) {
      let ok = clip(p.fore + dir * radius, 7.2, 18);
      let q = solve(ok);
      if (!q) continue;
      for (let j = 0; j < 12; j++) {
        const r = (ok + wrong) * 0.5;
        const candidate = solve(r);
        if (candidate) {
          ok = r;
          q = candidate;
        } else wrong = r;
      }
      return q;
    }
  }
}
export function beginAssist(arm) {
  arm.assist = { slew: 0, raise: 0, reach: 0, roll: 0, target: arm.pose.angle, grip: false, active: false };
}
// Preserve a level edge while reaching. A scoop is a continuous curl,
// then a carry until the player asks to tip. E has to be held for the
// duration of the pour. The empty tool settles at grade pitch on release.
export function assisted(arm, d, cmd, dt, weight, resistance, rain) {
  if (!arm.assist) beginAssist(arm);
  const m = arm.assist,
    p = arm.pose,
    j = arm.joints;
  if (d.active) m.active = true;
  if (cmd.bucket < -0.02) m.grip = true;
  if (cmd.bucket > 0.02 || (!weight && cmd.bucket >= -0.02 && p.y > 1)) m.grip = false;
  const damper = (v, w) => {
    const tau = (rain ? 0.154 : 0.108) + 0.02 * weight;
    return abs(v - w) < 0.0005 ? w : v + (w - v) * min(1, dt / tau);
  };
  const power = resistance * (1 - 0.072 * weight);
  m.slew = damper(m.slew, cmd.swing * 0.515);
  m.reach = damper(m.reach, cmd.stick * 5.19 * power);
  m.raise = damper(m.raise, cmd.boom * 5.46 * power);
  if (m.active) {
    m.target = cmd.bucket > 0.02 ? OPEN : m.grip ? CARRY : FLAT;
  }
  const error = m.target - p.angle;
  const rate = abs(cmd.bucket) > 0.02 ? abs(cmd.bucket) * 1.44 : d.fine ? 0.22 : 0.94;
  m.roll = damper(m.roll, clip(error * 6.5, -rate, rate));
  const requested = angles(arm);
  const swing = bound('swing', p.yaw + dt * m.slew);
  const turn = abs(cmd.bucket) > 0.019;
  // In Junior a curl still sweeps the cutting edge inward and the part
  // of the load in front of the pin travels forward when the bucket opens.
  // Keep this natural arc small enough to aim at the bed by eye.
  // At a rail, unwanted auto-level pressure can push the heel back
  // into steel each time the driver asks to lift or pull clear.
  const freeing = arm.block === 'truck' && !turn && (cmd.boom > 0 || cmd.stick < 0);
  const angle = freeing ? p.angle : p.angle + dt * m.roll;
  const swingArc = (turn ? 0.81 : 0) * TOOTH * (cos(angle) - cos(p.angle));
  const reach = clip(p.fore + dt * m.reach + swingArc, min(p.fore, 7.2), max(p.fore, 18));
  const height = clip(p.y + dt * m.raise, min(p.y, -6.7), max(p.y, 9.47));
  const move = abs(height - p.y) + abs(reach - p.fore);
  let next = inverse(reach, height, angle, swing);
  let test = forward(arm, next);
  if (abs(test.y - height) + abs(test.fore - reach) > 0.00001) {
    // At a stop, solve the feasible part of the move. Avoid "walking"
    // the arm down an arc when all the child is holding is the swing.
    if (!turn && move < 0.0001) {
      const empty = !weight && m.active && !m.grip && abs(error) > 0.0001;
      next = (empty && recoverLevel(arm, p, swing, angle)) || { ...requested, swing };
    } else if (turn) {
      // If there is no remaining boom travel, the wrist itself can
      // still roll. Keep the load over the bed at the top of the stroke.
      next = { ...requested, swing, bucket: bound('bucket', requested.bucket + dt * m.roll) };
    } else if (abs(height - p.y) > abs(reach - p.fore)) {
      // Follow the limit curve only if it advances in the requested
      // vertical direction. Never slide back down when lifting a load.
      if ((test.y - p.y) * (height - p.y) <= 0) {
        next = inverse(reach, height, p.angle, swing);
        test = forward(arm, next);
        if ((test.y - p.y) * (height - p.y) <= 0) next = { ...requested, swing };
      }
    } else {
      // Retain height while tracking the reach limit.
      if ((test.fore - p.fore) * (reach - p.fore) <= 0 || abs(test.y - height) > 0.00001) {
        next = { ...requested, swing };
        const recover = !weight && !turn && abs(error) > 0.002 && recoverLevel(arm, p, swing, angle);
        if (recover && (forward(arm, recover).fore - p.fore) * (reach - p.fore) > 0) next = recover;
        // If the wrist is already at its curl stop with a load, give
        // priority to moving the teeth. Use as much automatic curl as
        // the requested reach permits, even for a single fine tap.
        let rollOnly = false;
        if (weight && m.grip && abs(error) > 0.0001) {
          const hold = inverse(reach, height, p.angle, swing);
          const f = forward(arm, hold);
          if (abs(f.y - height) + abs(f.fore - reach) < 1e-6) {
            rollOnly = true;
            next = hold;
          }
        }
        let l = 0,
          h = 1;
        for (let i = 0; i < 9; i++) {
          const t = (l + h) * 0.5;
          const r = rollOnly ? reach : p.fore + (reach - p.fore) * t,
            y = rollOnly ? height : p.y + (height - p.y) * t,
            pitch = rollOnly ? p.angle + (angle - p.angle) * t : angle;
          const aim = inverse(r, y, pitch, swing);
          const f = forward(arm, aim);
          if (abs(f.y - y) + abs(f.fore - r) < 1e-6) {
            l = t;
            next = aim;
          } else h = t;
        }
      }
    }
  }
  let step = 1;
  for (const k of AXES) {
    const diff = next[k] - requested[k];
    if (diff && k !== 'swing') step = min(step, (j[k].max * dt) / abs(diff));
  }
  if (d.fine) step = min(step, (1.35 * dt) / (distance(p, forward(arm, next)) || 1e-8));
  for (const k of AXES) {
    const delta = (next[k] - requested[k]) * (k === 'swing' && !d.fine ? 1 : step);
    j[k].v = delta / dt;
    next[k] = requested[k] + delta;
  }
  arm.torque += ((d.active ? 1 : 0) - arm.torque) * min(1, dt * 8);
  return next;
}
