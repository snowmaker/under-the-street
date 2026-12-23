import { clamp } from './geometry.js';
export const track = 29.87;
const distance = (v, t, a, b) => {
  const tail = b - a;
  const dt = clamp(t - a, 0, tail);
  return v * (Math.min(t, a) + dt - (0.5 * dt * dt) / tail);
};
export function coachPosition(sec) {
  // Unship from the running cable, then coast and brake for the stop.
  const speed = (9.5 * 5280) / 3600;
  return 103.391 - distance(speed, sec, 2.16, 7.83);
}
export const motorFleet = [
  ['sedan', 0xbab2a2, 43.851, 26.244, true, 0],
  ['hatch', 0x303b44, 43.851, 48.48, true, 0],
  ['sedan', 0x848588, 43.851, 71.81, true, 0],
  ['sedan', 0x6f4731, 43.851, 98.7, true, 0],
  ['sedan', 0x222737, 37.587, 71.21, true, -8.14],
  ['hatch', 0x6b5b4c, 37.587, 100.31, true, -8.14],
  ['taxi', 0xc98a2e, 37.587, 125.26, true, -8.14],
  ['hatch', 0x323536, 21.338, 29.38, false, 7.591],
  ['sedan', 0x69747b, 21.338, 67.84, false, 6.087],
  ['van', 0x4c5467, 9.18, 62, false, 0],
  ['hatch', 0xbb3929, 8.99, 86.61, false, 0],
];
export function trafficPose(index, sec) {
  const [kind, , x, z, front, velocity] = motorFleet[index];
  const run = front ? distance(velocity, sec, 3.992, 9.11) : velocity * sec;
  const scale = front ? 0.813 : kind === 'van' ? 0.967 : 0.877;
  return { x, z: z + run, run, scale, front };
}
