import * as T from 'three';
import { Batch, group, v, PI, HALF } from './geometry.js';

// Arc lengths are in the same normalized windshield plane as the rain film.
export const PERIOD = 6.86,
  DURATION = 1.456,
  PARK = 1.457,
  START = 2.37;
export const phase = (t) => (((t - START) % PERIOD) + PERIOD) % PERIOD;
export function angle(t) {
  const at = phase(t);
  return at >= DURATION ? PARK : PARK * Math.cos((2 * PI * at) / DURATION);
}
export function wiper(glass) {
  const pivot = group(glass, 0, -1.015, -2.037);
  const b = new Batch();
  b.cyl(0, 0.047, 0, 0.043, 0.062, 0x2c2927, 12, [HALF, 0, 0]);
  b.cyl(0, 0.047, 0.038, 0.022, 0.033, 0x797267, 6, [HALF, 0, 0]);
  b.beam(v(0, 0.047, 0.045), v(0.019, 1.08, 0.055), 0.018, 0.022, 0x111315);
  b.beam(v(0.016, 0.201, 0.055), v(0.045, 1.103, 0.056), 0.008, 0.008, 0x3f403e);
  b.oval(0, 1.084, 0.043, 0.024, 0.078, 0.034, 0x1a1d20);
  b.cyl(0, 1.077, 0.082, 0.011, 0.009, 0x877662, 8, [HALF, 0, 0]);
  b.box(0, 1.06, 0, 0.021, 1.224, 0.018, 0x17191b);
  b.box(-0.011, 1.06, 0.012, 0.006, 1.224, 0.008, 0x514d45);
  for (let s of [-1, 1]) {
    const pt = v(0, 1.07 + s * 0.328, 0.038);
    b.beam(pt, v(0, 1.07, 0.047), 0.014, 0.019, 0x343532);
    b.beam(pt, v(0, pt.y + s * 0.196, 0.006), 0.014, 0.02, 0x242423);
    b.beam(pt, v(0, pt.y - s * 0.183, 0.006), 0.015, 0.019, 0x343536);
    b.box(0, pt.y, 0.036, 0.02, 0.033, 0.027, 0x272a2b);
  }
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.87,
    depthWrite: false,
  });
  const blade = b.finish(pivot, material, false, false);
  blade.renderOrder = 10;
  return (S, reduce) => {
    pivot.visible = !!S.scene.rain;
    if (!pivot.visible) return;
    const a = reduce ? PARK : angle(S.t);
    pivot.rotation.z = a;
    // The instrument graphics remain in front. Soften the blade through
    // the central part of its moving stroke to keep the marks visible.
    material.opacity = 0.52 + 0.411 * Math.pow(Math.abs(a) / PARK, 3);
  };
}
