import { cone } from './site.js';
import { Batch, v, HALF } from './geometry.js';

// A single cone under the swing arc, then a pennant on the far side
// of the bite. Keep both outside the sweep of the loaded steel.
export function practiceSite(parent, M, S) {
  const { cone: c, flag: f, heading } = S.lesson;
  const b = new Batch(),
    shade = new Batch();
  cone(b, shade, c.x, c.z, heading, 0, 0.93);
  const pole = new Batch();
  pole.box(0, 0.058, 0, 0.69, 0.11, 0.69, 0x27272b);
  pole.box(0, 0.135, 0, 0.49, 0.055, 0.49, 0x525052);
  pole.cyl(0, 1.73, 0, 0.038, 3.27, 0xe3cc99, 8);
  pole.cyl(0, 3.436, 0, 0.059, 0.164, 0xeee6d6, 7);
  // Two folded faces catch the sun differently.
  const a = v(0.026, 3.335, 0),
    b1 = v(0.03, 2.462, 0);
  const c1 = v(0.899, 2.58, 0.108),
    d = v(0.899, 3.169, 0.108);
  pole.face(a, b1, c1, d, 0xff2981);
  pole.face(d, c1, v(1.54, 2.82, -0.183), v(1.54, 3.044, -0.183), 0xe1075d);
  pole.face(
    v(0.056, 3.213, 0.011),
    v(0.056, 3.091, 0.011),
    v(0.899, 2.994, 0.114),
    v(0.899, 3.084, 0.114),
    0xffeee2,
  );
  b.append(pole, f.x, 0, f.z, heading);
  shade.plane(f.x, 0.024, f.z, 1.5, 1.5, 0xffffff, [-HALF, 0, 0]);
  b.finish(parent, M.site);
  shade.finish(parent, M.shade, false, false);
}
