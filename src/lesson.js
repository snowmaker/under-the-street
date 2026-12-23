import { actionKey, AXES, clip } from './controls.js';
import { angles, forward, fromHouse, RIG } from './machine.js';
import { inverse } from './junior.js';

// The instructor limits oil flow on a closed practice site. Stops are
// mechanical limits in joint space, not a recorded animation. The bucket
// actually cuts the surface, carries its load and tips over the bed. The
// same contact, lag, gravity and capacity rules apply as on an open street.
const scalar = { swing: 'slew', boom: 'raise', stick: 'reach', bucket: 'roll' };
const speed = { swing: 0.515, boom: 5.46, stick: 5.19, bucket: 1.44 };
const tasks = ['raise', 'turn', 'reach', 'lower', 'pull', 'curl', 'carry', 'swing', 'dump', 'wait'];
export function exercise(s) {
  const a = s.arm,
    p = a.pose,
    j = a.joints;
  const kid = s.drive.mode === 'junior';
  const k = s.lesson.stage,
    heading = s.lesson.heading;
  const target = s.truck.target.yaw;
  const load = s.B.load / s.capacity;
  const goals = {};
  function add(axis, sign, prop, goal, limit = 1) {
    const current =
      prop === 'joint'
        ? j[axis].a
        : prop === 'load'
          ? load
          : prop === 'land'
            ? s.truckLoad / s.capacity
            : p[prop];
    const dist = prop === 'load' ? Math.abs(goal - current) : sign * (goal - current);
    goals[axis] = { axis, sign, prop, goal, current, dist, limit };
    return goals[axis];
  }
  const out = kid ? 13.16 : 14.65,
    down = kid ? -0.449 : -0.326;
  const main = () => {
    // A Junior scoop can sit farther out than the normal Pro entry.
    // Forecast the pitch at the top of the lift before opening the boom
    // valve. Ask the player to curl if the load would start pouring.
    if (!kid && (k === 6 || k === 7)) {
      const hold = Math.min(-1.96, -1.95 - 1.04 - j.stick.a);
      if (j.bucket.a > hold + 0.002) return add('bucket', -1, 'joint', hold);
    }
    switch (k) {
      case 0:
        return add('boom', 1, 'y', 4.2);
      case 1:
        // Start reaching on the last part of the turn. Later, allow the
        // operator to pull while lowering and combine curl, lift and swing.
        if (p.yaw - heading < 0.2 && p.fore < out - 0.00018) add('stick', 1, 'fore', out, 0.83);
        return add('swing', -1, 'yaw', heading);
      case 2:
        return add('stick', 1, 'fore', out);
      case 3:
        // Switching from level hold to joint control can leave the bucket
        // too open. Predict the angle when a boom-only arc meets grade.
        // Ask for a real curl before contact, even if the mode changes
        // partway down. The actual spill threshold is unchanged.
        if (!kid) {
          const df = p.fore - RIG.forward,
            dy = p.y - RIG.height;
          const touch = Math.asin(clip(-RIG.height / Math.hypot(df, dy)));
          const entry = p.angle + touch - Math.atan2(dy, df);
          if (entry > -1.84) return add('bucket', -1, 'joint', j.bucket.a - (entry + 1.928));
        }
        if (!kid && p.y < 0.15 && load < 0.92) add('stick', -1, 'load', 1, 0.67);
        return add('boom', -1, 'y', down);
      case 4:
        if (load > 0.99998) return add('stick', -1, 'load', 1);
        if (kid) {
          if (p.y > -0.425 && !a.assist?.grip) return add('boom', -1, 'y', -0.539);
          if (p.angle < -2.759) return add('boom', -1, 'y', -1.87);
          return add('bucket', -1, 'angle', -2.84);
        }
        if (p.fore < 12.35) return add('boom', -1, 'y', -2.08);
        return add('stick', -1, 'load', 1);
      case 5:
        if (kid ? p.angle < -2.61 : j.bucket.a < -1.318) {
          add('boom', 1, kid ? 'y' : 'joint', kid ? 8.84 : 1.012, 0.74);
          if (p.y > 0.14 && p.yaw < 0.27) add('swing', 1, 'yaw', 0.27, 0.7);
        }
        return kid ? add('bucket', -1, 'angle', -2.744) : add('bucket', -1, 'joint', -1.98);
      case 6:
        if (p.yaw < 0.415 && p.y > 1.6) add('swing', 1, 'yaw', 0.418, 0.85);
        if (kid) return add('boom', 1, 'y', 9.1);
        if (j.boom.a >= 1.036 && p.y < 8.44) return add('stick', 1, 'y', 8.44);
        return add('boom', 1, 'joint', 1.04);
      case 7:
        if (kid && p.y < 9.08) return add('boom', 1, 'y', 9.1);
        if (!kid && j.boom.a < 1.038) return add('boom', 1, 'joint', 1.04);
        if (p.fore > 12.42) return add('stick', -1, 'fore', 12.4);
        return add('swing', 1, 'yaw', target);
      case 8:
        return add('bucket', 1, 'load', 0);
      case 9:
        return add('bucket', 1, 'land', 1);
    }
  };
  const cue = main();
  let met = cue.dist < 0.00018;
  if (k === 3 && load > 0.99997) met = true;
  if (k === 4) met = load > 0.99998;
  if (k === 7) met = target - p.yaw < 0.00018;
  if (k === 8) met = s.B.load < 1e-9;
  if (k === 9) met = cue.dist < 0.00002;
  return { goals, cue, met };
}
export function instructor(s, { goals }) {
  const kid = s.drive.mode === 'junior',
    a = s.arm;
  return {
    guide(cmd) {
      for (const axis of AXES) {
        const g = goals[axis];
        if (!g || g.prop === 'land') {
          cmd[axis] = 0;
          if (!kid) a.joints[axis].v = 0;
          if (kid && a.assist && axis !== 'bucket') a.assist[scalar[axis]] = 0;
          continue;
        }
        const { prop, sign, dist, limit } = g;
        const rate =
          prop === 'joint'
            ? a.joints[axis].max
            : kid
              ? speed[axis]
              : prop === 'yaw'
                ? 0.7
                : prop === 'fore'
                  ? 5.8
                  : prop === 'y'
                    ? 8.21
                    : 1.3;
        const max = prop === 'load' ? 1 : Math.sqrt(Math.max(0, dist / rate / (kid ? 0.342 : 0.613)));
        cmd[axis] = sign * clip(sign * cmd[axis], 0, Math.min(max, limit));
      }
    },
    stop(next) {
      // Find the point along this stroke at which the first joint hits
      // its stop. Never set a world-space bucket position.
      for (const g of Object.values(goals)) {
        const { axis, sign, prop, goal } = g;
        if (prop === 'load' || prop === 'land' || prop === 'angle') continue;
        const j = a.joints[axis];
        const read = (q) => (prop === 'joint' ? q[axis] : forward(a, q)[prop]);
        if (sign * (goal - read(next)) > 0) continue;
        let low = 0,
          high = 1;
        const start = angles(a);
        const at = (t) => Object.fromEntries(AXES.map((k) => [k, start[k] + (next[k] - start[k]) * t]));
        for (let i = 0; i < 12; i++) {
          const m = 0.5 * (low + high);
          if (sign * (goal - read(at(m))) > 0) low = m;
          else high = m;
        }
        if (a.assist) a.assist[scalar[axis]] = 0;
        j.v = 0;
        next = at(low);
      }
      return next;
    },
  };
}

// Project a goal through forward kinematics for the visible path in the
// windshield. This is a read-only forecast, never the actual control path.
export function preview(s, cue, count = 12) {
  const a = s.arm,
    p = a.pose,
    start = angles(a);
  const { axis, sign, prop, goal } = cue;
  const junior = s.drive.mode === 'junior';
  const path = [p];
  const k = s.lesson.stage;
  if (prop === 'land') return path;
  let end = sign < 0 ? a.joints[axis].lo : a.joints[axis].hi;
  if (prop === 'joint' || prop === 'yaw') end = goal;
  else if (prop === 'load') end = k === 4 ? Math.max(end, start[axis] - 0.109) : Math.min(end, 0.06);
  else if (!junior) {
    let low = start[axis];
    for (let i = 0; i < 14; i++) {
      const value = (low + end) / 2;
      if (sign * (goal - forward(a, { [axis]: value })[prop]) > 0) low = value;
      else end = value;
    }
  }
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    let q;
    if (junior && axis !== 'swing') {
      const open = axis === 'bucket' && sign > 0;
      const curl = axis === 'bucket' && sign < 0;
      const fore = p.fore + t * (axis === 'stick' ? goal - p.fore : open ? 2.68 : curl ? -0.63 : 0);
      const y = p.y + t * (axis === 'boom' ? goal - p.y : 0);
      const angle = p.angle + t * ((open ? -0.78 : curl ? -2.82 : p.angle) - p.angle);
      q = inverse(fore, y, angle, p.yaw);
    } else q = { [axis]: start[axis] + t * (end - start[axis]) };
    path.push(forward(a, q));
  }
  return path;
}
export function beginLesson(s, rng) {
  const heading = -0.19 - rng() * 0.137;
  s.lesson = {
    stage: 0,
    heading,
    at: 0,
    ring: null,
    token: '',
    cone: fromHouse(s.arm.base, heading, 9.61, 0, RIG.right + 1.07),
    flag: fromHouse(s.arm.base, heading, 15.78, 0, -3.51),
  };
  lessonPrompt(s);
}
function instruction(k, cue, junior) {
  if ((k === 6 || k === 7) && cue.axis === 'bucket') return 'curl to keep the dirt';
  switch (k) {
    case 0:
      return junior ? 'lift the teeth' : 'raise the boom';
    case 1:
      return 'swing to the cone';
    case 2:
      return junior ? 'reach the flag' : 'reach toward the flag';
    case 3:
      if (cue.axis === 'bucket') return 'curl before digging';
      return junior ? 'lower into the road' : 'lower the boom';
    case 4:
      return cue.axis === 'boom' ? 'dig a little deeper' : junior ? 'scoop the dirt' : 'pull in and fill';
    case 5:
      return junior ? 'keep scooping' : 'curl and hold the dirt';
    case 6:
      return cue.axis === 'stick' ? 'reach above the rail' : 'lift above the truck';
    case 7:
      return cue.axis === 'boom'
        ? 'lift above the truck'
        : cue.axis === 'stick'
          ? 'pull clear of the rail'
          : 'swing over the truck';
    case 8:
      return 'dump into the truck';
    case 9:
      return 'Watch the dirt land';
  }
}
export function lessonPrompt(s, task = exercise(s)) {
  const L = s.lesson,
    d = s.drive,
    { cue } = task;
  const { axis, sign } = cue;
  const token = [L.stage, axis, sign, d.mode, d.pattern].join('/');
  if (token !== L.token) {
    L.token = token;
    L.start = Math.max(cue.dist, 0.0001);
    L.task = tasks[L.stage];
    L.path = preview(s, cue);
  }
  L.seen ??= {};
  L.seen[axis + sign] = true;
  L.cue = cue;
  L.progress = clip(1 - cue.dist / L.start, 0, 1);
  s.progress = (L.stage + L.progress) / tasks.length;
  s.hint = {
    axis,
    sign,
    code: L.stage !== 9 ? actionKey(d, axis, sign) : '',
    release: L.stage === 9 ? actionKey(d, 'bucket', 1) : '',
    text: instruction(L.stage, cue, d.mode === 'junior'),
    hold: L.stage !== 9,
  };
}
export function lessonStep(s, effects) {
  const L = s.lesson;
  const task = exercise(s);
  if (!task.met) {
    lessonPrompt(s, task);
    return false;
  }
  const d = s.drive;
  const axis = task.cue.axis;
  d.learned[axis] = (d.learned[axis] || 0) + 1;
  L.ring = s.arm.pose;
  L.at = s.t;
  ++L.stage;
  if (L.stage === tasks.length) {
    s.hint = null;
    s.progress = 1;
    return true;
  }
  if (L.stage !== 9) effects.onEffect?.('ring', s, L.stage);
  lessonPrompt(s);
  return false;
}
