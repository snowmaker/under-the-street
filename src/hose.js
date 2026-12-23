import * as T from 'three';
import { mesh, v, TAU, sin, cos } from './geometry.js';

// Two flexible pressure lines over the pivot, just outside the steel. The
// couplings rotate with their respective links. Update the tube stations in
// place, preserving the radial frame even when the handle passes vertical.
export function jumper(parent, material, side) {
  const steps = 15,
    n = 7,
    radius = 0.063;
  const geo = new T.BufferGeometry();
  const count = (steps + 1) * n;
  const p = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  const norm = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  const paint = [],
    indices = [],
    uv = [],
    cs = [],
    sn = [];
  for (let j = 0; j < n; j++) {
    cs[j] = cos((j * TAU) / n);
    sn[j] = sin((j * TAU) / n);
  }
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j < n; j++) {
      const k = i * n + j,
        l = i * n + ((j + 1) % n);
      if (i < steps) indices.push(k, l, l + n, k, l + n, k + n);
      const c = i === 3 || i === steps - 2 ? 0.112 : 0.017;
      paint.push(c * 0.919, c, c * 1.049);
      uv.push(j / n, i / steps);
    }
  }
  geo.setAttribute('position', p);
  geo.setAttribute('normal', norm);
  geo.setAttribute('color', new T.Float32BufferAttribute(paint, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const tube = mesh(parent, geo, material, false, false);
  tube.name = 'Pressure hose';
  tube.frustumCulled = false;
  const a = v(),
    b = v(),
    c = v(),
    d = v(),
    z = 0.417 * side;
  function update(boom, stick) {
    a.set(14.161, 0.816, z).multiply(boom.scale).applyQuaternion(boom.quaternion).add(boom.position);
    b.set(16.36, 1.378, z).multiply(boom.scale).applyQuaternion(boom.quaternion).add(boom.position);
    c.set(0.381, 2.126, z).multiply(stick.scale).applyQuaternion(stick.quaternion).add(stick.position);
    d.set(2.773, 0.911, z).multiply(stick.scale).applyQuaternion(stick.quaternion).add(stick.position);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        u = 1 - t,
        aa = u * u * u,
        bb = 3 * u * u * t,
        cc = 3 * t * t * u,
        dd = t * t * t;
      const x = a.x * aa + b.x * bb + c.x * cc + d.x * dd,
        y = a.y * aa + b.y * bb + c.y * cc + d.y * dd;
      const dx = u * u * (b.x - a.x) + 2 * u * t * (c.x - b.x) + t * t * (d.x - c.x);
      const dy = u * u * (b.y - a.y) + 2 * u * t * (c.y - b.y) + t * t * (d.y - c.y);
      const r = Math.hypot(dx, dy) || 1;
      const width = radius * (i === 3 || i === steps - 2 ? 1.39 : 1);
      for (let j = 0; j < n; j++) {
        const k = i * n + j,
          nx = (-dy * cs[j]) / r,
          ny = (dx * cs[j]) / r;
        p.setXYZ(k, x + nx * width, y + ny * width, z + sn[j] * width);
        norm.setXYZ(k, nx, ny, sn[j]);
      }
    }
    p.needsUpdate = norm.needsUpdate = true;
  }
  return { tube, update };
}
