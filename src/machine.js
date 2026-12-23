// All dimensions here and in the street meshes are feet. The house turns
// about Y, forward is -Z at rest. Positive slew is to the operator's left.
import { AXES, clip, JUNIOR } from './controls.js';
const { sin, cos, atan2, hypot, abs, max, min, PI } = Math;
export const RIG = Object.freeze({
  right: 2.38,
  forward: 2.32,
  height: 4.25,
  boom: 9.65,
  stick: 6.2,
  scoop: 0.93,
  half: 1.23,
  eyeLeft: 2.06,
  eyeY: 8.02,
  eyeFore: 0.94,
});
export const TOOTH = hypot(1, 2.29) * RIG.scoop;
export const PIN_PHASE = atan2(2.29, 1);
export const LIMITS = {
  swing: [-PI, PI, 0.7],
  boom: [-0.55, 1.05, 0.72],
  stick: [-2.65, -0.55, 0.9],
  bucket: [-2.7, 0.65, 1.3],
};
export const REST = { swing: 0, boom: 0.55, stick: -1.85, bucket: -1.1 };
export function machine(base, angles = REST) {
  const joints = {};
  for (const name of AXES) {
    const [lo, hi, max] = LIMITS[name];
    joints[name] = { a: clip(angles[name] ?? REST[name], lo, hi), v: 0, lo, hi, max, atLimit: 0 };
  }
  const a = { base, joints, flow: 0, torque: 0, block: '', peak: 0, impactTime: -100, limits: 0 };
  a.pose = forward(a);
  return a;
}

export function fromHouse(base, yaw, fore, height, side = RIG.right) {
  const c = cos(yaw),
    s = sin(yaw);
  return { x: base.x + side * c - fore * s, y: height, z: base.z - fore * c - side * s };
}
// Resolve a point back to the slew angle and reach. The arm pin sits
// beside the cab, so aiming from the center of the tracks would miss.
export function polar(base, x, z, side = RIG.right) {
  const dx = x - base.x,
    f = base.z - z;
  const fore = Math.sqrt(max(0, dx * dx + f * f - side * side));
  const absYaw = atan2(-dx, f) + atan2(side, fore);
  return { fore, yaw: atan2(sin(absYaw), cos(absYaw)) };
}
// Calculate a second pose without changing the machine. Used for rings,
// swept contacts, lever previews, and the actual articulated model.
export function forward(arm, override = {}) {
  const j = arm.joints;
  const yaw = override.swing ?? j.swing.a;
  const boom = override.boom ?? j.boom.a;
  const stick = boom + (override.stick ?? j.stick.a);
  const angle = stick + (override.bucket ?? j.bucket.a);
  const elbowF = RIG.forward + RIG.boom * cos(boom);
  const elbowY = RIG.height + RIG.boom * sin(boom);
  const wristF = elbowF + RIG.stick * cos(stick);
  const wristY = elbowY + RIG.stick * sin(stick);
  const fore = wristF + TOOTH * cos(angle);
  const y = wristY + TOOTH * sin(angle);
  const pitch = angle + Math.PI - PIN_PHASE;
  const pose = fromHouse(arm.base, yaw, fore, y);
  Object.assign(pose, {
    yaw,
    boom,
    stick,
    angle,
    pitch,
    fore,
    wristF,
    wristY,
    elbowF,
    elbowY,
    sideX: cos(yaw),
    sideZ: -sin(yaw),
  });
  pose.hinge = fromHouse(arm.base, yaw, RIG.forward, RIG.height);
  pose.elbow = fromHouse(arm.base, yaw, elbowF, elbowY);
  pose.wrist = fromHouse(arm.base, yaw, wristF, wristY);
  pose.center = inBucket(pose, 1.01, 1.01);
  pose.heel = inBucket(pose, 1.91, 0.42);
  return pose;
}
export function inBucket(p, x, y, z = 0) {
  const f = RIG.scoop * (x * cos(p.pitch) - y * sin(p.pitch));
  return {
    x: p.x + f * p.sideZ + z * p.sideX,
    y: p.y + RIG.scoop * (x * sin(p.pitch) + y * cos(p.pitch)),
    z: p.z - f * p.sideX + z * p.sideZ,
  };
}
export const distance = (p, q) => hypot(q.x - p.x, q.y - p.y, q.z - p.z);
export function angles(arm) {
  const j = arm.joints;
  return { swing: j.swing.a, boom: j.boom.a, stick: j.stick.a, bucket: j.bucket.a };
}
export const spillFactor = (angle) => clip((angle + 1.75) / 1.0, 0, 1);
export const speedBands = (drive) => (drive.mode === JUNIOR ? [2.4, 5.4] : [1.6, 3.6]);
export const contactClass = (drive, v) => {
  const [touch, scrape] = speedBands(drive);
  return v < touch ? 'touch' : v < scrape ? 'scrape' : 'crack';
};
export function zeros(arm) {
  arm.flow = 0;
  for (const k of AXES) arm.joints[k].v = 0;
}
export function clampJoint(j, a) {
  return clip(a, j.lo, j.hi);
}
// Keyboard spring in controls.js, then velocity follows metered oil flow.
// Shift limits the requested flow, never velocities already in flight.
// The load and wet soil increase stopping distance, even on a fine approach.
export function jointRates(arm, drive, commands, dt, weight, resistance, rain) {
  const j = arm.joints;
  const target = {};
  let sum = 0;
  for (const k of AXES) {
    const q = clip(commands[k] || 0);
    sum += q * q;
    target[k] = q * j[k].max * (k === 'swing' ? 1 : resistance) * (1 - 0.088 * weight);
  }
  if (drive.fine) {
    const duration = 0.012;
    const probe = {};
    for (const k of AXES) probe[k] = j[k].a + target[k] * duration;
    const factor = min(1, (1.31 * duration) / (distance(arm.pose, forward(arm, probe)) || 1e-8));
    for (const k of AXES) target[k] *= factor;
  }
  const lag = (rain ? 0.255 : 0.195) + 0.038 * weight;
  for (const k of AXES) {
    const a = j[k];
    const braking = a.v * target[k] <= 0 && abs(a.v) > 0.0001;
    const response = (braking ? 0.84 : 1) * lag * (k === 'bucket' ? 0.87 : 1);
    a.v += (target[k] - a.v) * min(1, dt / response);
    if (abs(a.v) < 0.00024) a.v = 0;
  }
  arm.torque += (min(1, Math.sqrt(sum) * 0.8) - arm.torque) * min(1, dt * 8);
}
export function candidate(arm, dt) {
  const next = {};
  for (const k of AXES) {
    const j = arm.joints[k];
    next[k] = clampJoint(j, j.a + j.v * dt);
  }
  return next;
}
export function commit(arm, next, pose, dt, onLimit) {
  let flow = 0;
  for (const k of AXES) {
    const j = arm.joints[k];
    j.a = next[k];
    const at = j.a <= j.lo + 1e-6 ? -1 : j.a >= j.hi - 1e-6 ? 1 : 0;
    if (at && at * j.v > 0) {
      if (at !== j.atLimit) {
        arm.limits++;
        onLimit?.(k, at, j.v);
      }
      j.v = 0;
    }
    j.atLimit = at;
    flow += (j.v / j.max) ** 2;
  }
  arm.flow = Math.min(1, Math.sqrt(flow));
  arm.pose = pose;
}

export const profile = [
  [0, 0],
  [0.54, 0.026],
  [1.7, 0.048],
  [2.06, 0.34],
  [2.22, 0.8],
  [2.24, 1.32],
  [2.03, 1.82],
  [1.65, 2.05],
  [0.92, 2.08],
  [0.55, 1.2],
  [0.31, 0.45],
  [-0.1, 0.12],
  [0, 0],
];
