// Blocking for the 14-second shot, in feet and seconds. The machine
// uses the same arm lengths and linkage as the shift. The planned path
// is sampled continuously, independent of render order and frame rate.
import { PX, SURF, BR, CAP } from './simulation.js';
import { clamp, v, smoothstep } from './geometry.js';

export const runningTime = 14;
export const pavementTime = 3.216,
  dumpTime = 6.67,
  touchTime = 10.49;
export const crossing = { x: 11.53, d: 3.052, r: 0.477, end: -3.263 };
export const excavation = { lo: 10.093, hi: 13.211, far: 2.813, lip: -2.212 };
export const carrier = { size: 0.708, x: 10.75, z: 13.581 };
// [t, x, y, z, curl, fraction of a full scoop]
const paths = [
  [0, 13.87, 1.922, -0.877, 0.834, 0],
  [1.18, 13.78, 1.814, -0.911, 0.898, 0],
  [1.782, 13.818, 1.931, -1.126, 0.882, 0],
  [2.59, 12.612, 2.302, -1.637, 1.064, 0],
  [2.964, 11.765, 1.259, -1.928, 1.168, 0],
  [pavementTime, 11.629, -0.107, -2.36, 1.268, 0.018],
  [3.333, 11.611, 0.071, -2.39, 1.296, 0.026],
  [3.65, 11.571, -0.512, -2.457, 1.273, 0.189],
  [4.236, 11.549, -1.571, -2.409, 1.016, 0.54],
  [4.516, 11.536, -1.66, -2.117, 0.714, 0.661],
  [4.748, 11.541, -1.224, -1.705, 0.324, 0.816],
  [5.076, 11.619, 0.097, -0.973, -0.111, 0.91],
  [5.716, 11.315, 3.406, 0.053, -0.471, 0.94],
  [6.279, 8.814, 3.973, 1.99, -0.428, 0.932],
  [6.566, 8.137, 3.577, 2.681, -0.182, 0.919],
  [dumpTime, 8.107, 3.463, 2.729, 0.094, 0.897],
  [7.002, 8.104, 3.329, 2.709, 1.031, 0.293],
  [7.218, 8.132, 3.44, 2.711, 1.42, 0],
  [7.395, 8.316, 3.36, 2.608, 1.322, 0],
  [7.911, 9.854, 3.177, 1.125, 1.054, 0],
  [8.456, 11.782, 1.751, -1.712, 1.143, 0],
  [8.77, 11.689, 0.333, -2.221, 1.187, 0],
  [9.13, 11.544, -1.005, -2.396, 1.231, 0],
  [9.653, 11.539, -1.831, -2.402, 1.247, 0.05],
  [10.206, 11.531, -2.286, -2.397, 1.241, 0.108],
  [touchTime, 11.53, -2.529, -2.278, 1.212, 0.132],
  [10.573, 11.53, -2.492, -2.268, 1.207, 0.132],
  [10.696, 11.531, -2.512, -2.239, 1.21, 0.131],
  [11.049, 11.536, -2.471, -2.203, 1.191, 0.126],
  [11.846, 11.633, -0.953, -1.992, 1.173, 0.122],
  [12.44, 11.828, 0.504, -1.926, 0.941, 0.09],
  [12.851, 11.979, 0.833, -1.842, 0.968, 0.082],
  [13.313, 11.943, 0.752, -1.907, 1.074, 0.071],
  [runningTime, 11.925, 0.787, -1.941, 1.032, 0.063],
];

// A monotone cubic for each channel preserves stops and prevents a
// gripped pipe from being penetrated between authored key positions.
function slope(i, k) {
  if (i <= 0 || i >= paths.length - 1) return 0;
  const [a, b, c] = [paths[i - 1], paths[i], paths[i + 1]];
  const l = b[0] - a[0],
    r = c[0] - b[0];
  const u = (b[k] - a[k]) / l,
    v = (c[k] - b[k]) / r;
  if (u * v <= 0) return 0;
  return (3 * (l + r)) / ((l + 2 * r) / u + (2 * l + r) / v);
}
const derivatives = paths.map((row, i) => row.map((q, k) => slope(i, k)));
export function shot(t) {
  t = clamp(t, 0, runningTime);
  let i = 0;
  while (i < paths.length - 2 && t > paths[i + 1][0]) i++;
  const a = paths[i],
    b = paths[i + 1],
    h = b[0] - a[0],
    u = (t - a[0]) / h;
  function sample(k) {
    const p = a[k],
      end = b[k],
      m = h * derivatives[i][k],
      n = h * derivatives[i + 1][k];
    return p + u * (m + u * (3 * (end - p) - 2 * m - n + u * (m + n - 2 * (end - p))));
  }
  function velocity(k) {
    const d = b[k] - a[k],
      m = h * derivatives[i][k],
      n = h * derivatives[i + 1][k];
    return (m + u * (2 * (3 * d - 2 * m - n) + u * 3 * (m + n - 2 * d))) / h;
  }
  const x = sample(1),
    y = sample(2),
    z = sample(3),
    curl = sample(4),
    load = sample(5);
  const vx = velocity(1),
    vy = velocity(2),
    vz = velocity(3);
  const speed = Math.hypot(vx, vy, vz);
  const first = smoothstep(t, 3.112, 3.289);
  const floor = 0.344 * first + 1.522 * smoothstep(t, 3.319, 4.515) + 0.786 * smoothstep(t, 9.514, touchTime);
  const pulse = (at, span) => (t < at ? 0 : Math.exp(-(t - at) * span));
  return {
    x,
    y,
    z,
    curl,
    load,
    vx,
    vy,
    vz,
    speed,
    t,
    floor,
    first,
    spill: smoothstep(t, dumpTime + 0.274, 7.526),
    strike: pulse(pavementTime, 5.661),
    tap: pulse(touchTime, 1.659),
  };
}

export function poseCarrier(root, rig, s) {
  const rt = carrier.size;
  root.scale.setScalar(rt);
  root.position.set(carrier.x - rt * 28.22, 0, carrier.z - rt * 14.61);
  const tip = v(s.x, s.y, s.z).sub(root.position).divideScalar(rt);
  tip.pitch = s.curl;
  // The operator works in the carrier's local excavator coordinates.
  // Match the velocity units of the live rig as well as its position.
  const B = {
    x: tip.x * PX,
    y: SURF - BR - tip.y * PX,
    vx: (s.vx * PX) / rt,
    vy: (-s.vy * PX) / rt,
    load: s.load * CAP,
  };
  rig.pose(B, tip);
  return B;
}

// The camera rolls beside the open edge, then tracks into the second
// descent. A shifted lens keeps the joint with the pavement horizontal.
export function tracking(t, base) {
  const pull = 1 - smoothstep(t, 10.939, 13.522);
  const move = smoothstep(t, 0.018, 11.411) * (0.091 + 0.909 * pull),
    near = smoothstep(t, 7.369, 10.737) * pull;
  const crown = smoothstep(t, 4.248, 6.633) - smoothstep(t, 7.796, 9.641);
  const { strike, tap } = shot(t);
  const tremor = (strike * 0.047 + tap * 0.008) * Math.sin(57.27 * t);
  const x = base.pos[0] - 5.941 * move - 1.363 * near;
  const y = base.pos[1] - 0.296 * move + 0.073 * near + tremor;
  const advance = 2.428 * move + 8.673 * near;
  return {
    ...base,
    pos: [x, y, base.pos[2] + advance],
    look: [x, y, 0],
    shiftY: base.shiftY + 0.017 * move + 0.024 * near + 0.039 * crown,
    shiftX: base.shiftX + 0.039 * move,
    fov: base.fov - 0.451 * move - 0.753 * near,
  };
}
