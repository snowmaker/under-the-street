// Work in feet. +Y is up, +Z is toward the driver's seat. The dig plane is Z=0.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const { sin, cos, PI, hypot, max, min, abs, sqrt } = Math;
export const TAU = PI * 2,
  HALF = PI / 2;
export const { clamp, lerp, smoothstep } = T.MathUtils;
export const frac = (a) => a - Math.floor(a);
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
};
export function mesh(parent, geometry, material, cast = true, receive = true) {
  const m = new T.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent?.add(m);
  return m;
}
export function canvas(w, h, draw) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const g = el.getContext('2d');
  draw?.(g, w, h);
  return el;
}
export function texture(el, { repeat = false, data = false, aniso = 4 } = {}) {
  const t = new T.CanvasTexture(el);
  if (!data) t.colorSpace = T.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
export const rgb = (c) => (c?.isColor ? c : new T.Color(c));
export function tint(c, amount) {
  return rgb(c).clone().multiplyScalar(amount);
}
export function fromY(a, b) {
  return new T.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
}
export function clockwise(ax = 0, ay = 0, az = 0) {
  return new T.Quaternion().setFromEuler(new T.Euler(ax, ay, az, 'YXZ'));
}
const pt = v(),
  norm = v(),
  mat = new T.Matrix4(),
  nm = new T.Matrix3(),
  q = new T.Quaternion();
const primitives = new Map();
function cached(key, make) {
  if (!primitives.has(key)) primitives.set(key, make());
  return primitives.get(key);
}
const unit = new T.BoxGeometry(),
  plane = new T.PlaneGeometry();
// Static parts share a vertex buffer per finish, even when all the colors differ.
export class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.i = [];
  }
  add(geometry, color, x, y, z, w = 1, h = 1, d = 1, rotation, uvScale, shade) {
    if (!geometry.attributes.position || w * h * d === 0) return this;
    if (!rotation) q.identity();
    else if (rotation.isQuaternion) q.copy(rotation);
    else q.setFromEuler(new T.Euler(...rotation, 'YXZ'));
    mat.compose(v(x, y, z), q, v(w, h, d));
    nm.getNormalMatrix(mat);
    const { position, normal, uv } = geometry.attributes;
    const start = this.p.length / 3;
    const col = rgb(color);
    const us = uvScale?.[0] ?? 1,
      vs = uvScale?.[1] ?? 1,
      uo = uvScale?.[2] ?? 0,
      vo = uvScale?.[3] ?? 0;
    for (let j = 0; j < position.count; j++) {
      pt.fromBufferAttribute(position, j).applyMatrix4(mat);
      norm.fromBufferAttribute(normal, j).applyNormalMatrix(nm);
      this.p.push(pt.x, pt.y, pt.z);
      this.n.push(norm.x, norm.y, norm.z);
      const f = shade ? shade(pt, norm, j) : 1;
      this.c.push(col.r * f, col.g * f, col.b * f);
      this.uv.push(uv ? uv.getX(j) * us + uo : 0, uv ? uv.getY(j) * vs + vo : 0);
    }
    if (geometry.index) {
      const a = geometry.index.array;
      for (let j = 0; j < a.length; j++) this.i.push(start + a[j]);
    } else for (let j = 0; j < position.count; j++) this.i.push(start + j);
    return this;
  }
  box(x, y, z, w, h, d, c, rot, uv, shade) {
    return this.add(unit, c, x, y, z, w, h, d, rot, uv, shade);
  }
  round(x, y, z, w, h, d, r, c, rot, segments = 1) {
    const geo = cached('r' + [w, h, d, r, segments], () => new RoundedBoxGeometry(w, h, d, segments, r));
    return this.add(geo, c, x, y, z, 1, 1, 1, rot);
  }
  plane(x, y, z, w, h, c, rot, uv) {
    return this.add(plane, c, x, y, z, w, h, 1, rot, uv);
  }
  cyl(x, y, z, r, len, c, n = 12, rot, top = r, open = false, uv) {
    const ratio = top / r;
    const geo = cached('c' + [n, ratio, open], () => new T.CylinderGeometry(ratio, 1, 1, n, 1, open));
    return this.add(geo, c, x, y, z, r, len, r, rot, uv);
  }
  ring(x, y, z, r, thick, c, rot, n = 16, m = 6) {
    const ratio = thick / r;
    return this.add(
      cached('t' + [ratio, n, m], () => new T.TorusGeometry(1, ratio, m, n)),
      c,
      x,
      y,
      z,
      r,
      r,
      r,
      rot,
    );
  }
  oval(x, y, z, rx, ry, rz, c, rot, n = 12, m = 8) {
    return this.add(
      cached('s' + [n, m], () => new T.SphereGeometry(1, n, m)),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      rot,
    );
  }
  rock(x, y, z, rx, ry, rz, c, rot, level = 0) {
    return this.add(
      cached('i' + level, () => new T.IcosahedronGeometry(1, level)),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      rot,
    );
  }
  line(a, b, r, c, n = 8, top = r, open = false) {
    const p = a.clone().lerp(b, 0.5);
    return this.cyl(p.x, p.y, p.z, r, a.distanceTo(b), c, n, fromY(a, b), top, open);
  }
  beam(a, b, w, d, c) {
    const p = a.clone().lerp(b, 0.5);
    return this.box(p.x, p.y, p.z, w, a.distanceTo(b), d, c, fromY(a, b));
  }
  cable(points, r, c, n = 12, sides = 6, closed = false) {
    const curve = new T.CatmullRomCurve3(points, closed);
    return this.add(new T.TubeGeometry(curve, n, r, sides, closed), c, 0, 0, 0);
  }
  // XY outline, extruded along Z with a small rolled edge.
  slab(outline, thickness, c, x = 0, y = 0, z = 0, rot, bevel = 0) {
    const shape = new T.Shape(outline.map(([a, b]) => new T.Vector2(a, b)));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      steps: 1,
    });
    geo.translate(0, 0, -thickness / 2);
    return this.add(geo, c, x, y, z, 1, 1, 1, rot);
  }
  face(a, b, c, d, color, uv = [0, 0, 1, 1], cols) {
    const idx = this.p.length / 3;
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (const [j, p] of [a, b, c, d].entries()) {
      this.p.push(p.x, p.y, p.z);
      this.n.push(normal.x, normal.y, normal.z);
      const col = rgb(cols ? cols[j] : color);
      this.c.push(col.r, col.g, col.b);
    }
    this.uv.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.i.push(idx, idx + 1, idx + 2, idx, idx + 2, idx + 3);
    return this;
  }
  // Rotate a completed block around the Y axis and merge it into the
  // street's material group. The draw cost stays fixed across shopfronts.
  append(source, x = 0, y = 0, z = 0, yaw = 0, slope = 0) {
    const start = this.p.length / 3,
      a = cos(yaw),
      b = sin(yaw),
      p = source.p,
      n = source.n;
    for (let j = 0; j < p.length; j += 3) {
      const dz = p[j + 2] * a - p[j] * b;
      this.p.push(x + p[j] * a + p[j + 2] * b, y + p[j + 1] + slope * dz, z + dz);
      this.n.push(n[j] * a + n[j + 2] * b, n[j + 1], n[j + 2] * a - n[j] * b - slope * n[j + 1]);
      this.c.push(source.c[j], source.c[j + 1], source.c[j + 2]);
    }
    for (const e of source.uv) this.uv.push(e);
    for (const e of source.i) this.i.push(start + e);
    return this;
  }
  build() {
    const g = new T.BufferGeometry();
    for (const [key, arr, n] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['color', this.c, 3],
      ['uv', this.uv, 2],
    ]) {
      g.setAttribute(key, new T.Float32BufferAttribute(arr, n));
    }
    g.setIndex(this.i);
    return g;
  }
  finish(parent, material, cast = true, receive = true) {
    if (!this.i.length) return null;
    return mesh(parent, this.build(), material, cast, receive);
  }
}
export function disposeTree(g, retain = new Set()) {
  const done = new Set();
  function dispose(thing) {
    if (!thing || done.has(thing) || retain.has(thing)) return;
    done.add(thing);
    thing.dispose?.();
  }
  g.traverse((o) => {
    if (o.isInstancedMesh || o.isLight) dispose(o);
    dispose(o.geometry);
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (retain.has(m)) continue;
      for (const t of Object.values(m)) if (t?.isTexture) dispose(t);
      dispose(m);
    }
  });
  g.removeFromParent();
}
