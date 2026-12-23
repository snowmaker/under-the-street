import { clamp } from './geometry.js';

// The one-line Mission pothole is gently battered toward the midpoint of
// the two working seats. On a boxed job the grade stakes and walls agree
// across the entire width, including particles and water on a cave-in.
export function erodedX(x, z) {
  return x + (25.52 - x) * z * 0.061 * clamp((x - 1) * 0.1, 0, 1) * clamp((49 - x) * 0.1, 0, 1);
}
export function bankX(S, x, z) {
  return S.box ? x : erodedX(x, z);
}
