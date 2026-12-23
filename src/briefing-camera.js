import { clamp, v } from './geometry.js';
import { fromHouse } from './machine.js';
import { globalPoint } from './staging.js';

// Fit the *public* work surface into the band beside a ticket. The first
// delivery and practice yard have no valve or grade box. Frame the real
// bed, or the actual bucket, rather than inventing a target underground.
export function previewCamera(camera, preset, S, width, edge) {
  const p = S.tip;
  const delivery = !!(S.lesson && S.done);
  const mark = S.target?.mark?.x;
  const box = S.box;
  const base = S.arm.base;
  const middle = box ? (box.x1 + box.x2) / 2 : (mark ?? S.lesson?.flag.x ?? p.x);
  const z = box ? (box.z1 + box.z2) / 2 : 1.07;
  let eye, focus;
  const points = [];
  if (delivery) {
    eye = fromHouse(base, p.yaw, 1.93, 12.26, -5.99);
    focus = globalPoint(S.truck, 0, -0.67, 6.45);
    for (const f of [-5, 4.32]) points.push(globalPoint(S.truck, 0, f, 6.84));
    points.push(p, p.wrist);
  } else if (S.done && S.target?.touched && S.impact) {
    // Shoot across the front of the teeth. The roof blocks a view
    // from behind the operator after slewing toward a right-hand mark.
    const hit = S.impact;
    eye = { x: hit.x + 9.7, y: 10.93, z: hit.z - 9.46 };
    focus = { x: hit.x, y: 0.71, z: hit.z };
    points.push(p, p.wrist, hit);
    for (const x of [middle - 3.31, middle + 3.31])
      for (const z of [-1.06, 6.88]) points.push({ x, y: 0, z });
  } else if (S.done && box) {
    eye = { x: middle + 8.37, y: 14.49, z: z - 9.04 };
    focus = { x: middle, y: 0.44, z };
    for (const x of [box.x1 - 1.34, box.x2 + 1.34])
      for (const f of [box.z1 - 0.6, box.z2 + 0.6]) points.push({ x, y: 0.37, z: f });
    if (Math.abs(p.x - middle) < 5.33) points.push(p, p.wrist);
  } else {
    const dir = middle < 21.8 ? 1 : -1;
    eye = { x: middle + 11.1 * dir, y: 12.76, z: z + 12.86 };
    focus = { x: middle, y: 1.46, z };
    const l = box?.x1 ?? middle - 2.95;
    const r = box?.x2 ?? middle + 2.95;
    for (const x of [l - 0.43, r + 0.43])
      for (const d of [box?.z1 ?? -2, box?.z2 ?? 4.5]) points.push({ x, z: d, y: 0.12 });
    if (!S.started || Math.abs(p.x - middle) < 5.33) points.push(p, p.wrist);
  }
  camera.position.copy(eye);
  camera.up.set(0, 1, 0);
  camera.lookAt(focus.x, focus.y, focus.z);
  camera.filmOffset = 0;
  camera.fov = delivery ? 54 : 52;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const projected = v();
  let left = 0,
    right = 0;
  for (const q of points) {
    projected.copy(q).project(camera);
    if (projected.z > 1 || projected.z < 0) continue;
    left = Math.min(left, projected.x);
    right = Math.max(right, projected.x);
  }
  const center = edge / width;
  const zoom = clamp(((1 - center) * 1.76) / Math.max(0.01, right - left), 0.25, 1);
  const offset = center - (left + right) * zoom * 0.5;
  const m = camera.projectionMatrix.elements;
  m[0] *= zoom;
  m[5] *= zoom;
  m[8] -= offset;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return { offset, zoom };
}
