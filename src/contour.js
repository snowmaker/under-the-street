import * as T from 'three';
import { mesh, v } from './geometry.js';

// Mutable quad stream. Only the live range of the surface is uploaded.
// Fixed indices avoid rebuilding VAOs after every quarter-foot cut. Keep
// the pre-splay coordinates in doubles so paint stays aligned with the rim.
export class Contour {
  constructor(parent, material, initial = 256) {
    this.count = 0;
    this.capacity = 0;
    this.normal = v();
    this.ac = v();
    this.pigment = new T.Color();
    this.allocate(initial);
    this.node = mesh(parent, this.geometry, material, false, true);
    this.node.visible = false;
  }
  allocate(capacity) {
    const geo = new T.BufferGeometry();
    const n = capacity * 4;
    const index = n <= 65535 ? new Uint16Array(6 * capacity) : new Uint32Array(6 * capacity);
    for (let i = 0, j = 0; i < n; i += 4) {
      index[j++] = i;
      index[j++] = i + 1;
      index[j++] = i + 2;
      index[j++] = i;
      index[j++] = i + 2;
      index[j++] = i + 3;
    }
    geo.setIndex(new T.BufferAttribute(index, 1));
    for (const name of ['position', 'normal', 'color', 'uv']) {
      const dim = name === 'uv' ? 2 : 3;
      const attr = new T.BufferAttribute(new Float32Array(n * dim), dim).setUsage(T.DynamicDrawUsage);
      if (this.geometry) attr.array.set(this.geometry.getAttribute(name).array);
      geo.setAttribute(name, attr);
    }
    const p = new Float64Array(n * 3),
      uv = new Float64Array(n * 2);
    if (this.p) {
      p.set(this.p);
      uv.set(this.uv);
    }
    this.p = p;
    this.uv = uv;
    this.n = geo.attributes.normal.array;
    this.c = geo.attributes.color.array;
    geo.boundingSphere = new T.Sphere(v(25, 0, 1.87), 38);
    if (this.node) {
      this.node.geometry = geo;
      this.geometry.dispose();
    }
    this.geometry = geo;
    this.capacity = capacity;
  }
  reset() {
    this.count = 0;
    return this;
  }
  get positionLength() {
    return this.count * 12;
  }
  face(a, b, c, d, color, uv) {
    if (this.count >= this.capacity) this.allocate(this.capacity * 2);
    const k = this.count * 12,
      u = this.count * 8;
    const N = this.normal.subVectors(b, a).cross(this.ac.subVectors(c, a)).normalize();
    const C = color.isColor ? color : this.pigment.set(color);
    this.p[k] = a.x;
    this.p[k + 1] = a.y;
    this.p[k + 2] = a.z;
    this.p[k + 3] = b.x;
    this.p[k + 4] = b.y;
    this.p[k + 5] = b.z;
    this.p[k + 6] = c.x;
    this.p[k + 7] = c.y;
    this.p[k + 8] = c.z;
    this.p[k + 9] = d.x;
    this.p[k + 10] = d.y;
    this.p[k + 11] = d.z;
    for (let j = k; j < k + 12; j += 3) {
      this.n[j] = N.x;
      this.n[j + 1] = N.y;
      this.n[j + 2] = N.z;
      this.c[j] = C.r;
      this.c[j + 1] = C.g;
      this.c[j + 2] = C.b;
    }
    this.uv[u] = uv[0];
    this.uv[u + 1] = uv[1];
    this.uv[u + 2] = uv[2];
    this.uv[u + 3] = uv[1];
    this.uv[u + 4] = uv[2];
    this.uv[u + 5] = uv[3];
    this.uv[u + 6] = uv[0];
    this.uv[u + 7] = uv[3];
    this.count++;
  }
  // Reuse the exact face stream for an untouched patch. The double
  // positions and UVs are kept until the final upload as in face().
  remember(start, record) {
    const count = this.count - start;
    if (record.faces !== count) {
      record.faces = count;
      record.p = new Float64Array(count * 12);
      record.uv = new Float64Array(count * 8);
      record.n = new Float32Array(count * 12);
      record.c = new Float32Array(count * 12);
    }
    record.p.set(this.p.subarray(start * 12, this.count * 12));
    record.uv.set(this.uv.subarray(start * 8, this.count * 8));
    record.n.set(this.n.subarray(start * 12, this.count * 12));
    record.c.set(this.c.subarray(start * 12, this.count * 12));
  }
  append(record) {
    while (this.count + record.faces > this.capacity) this.allocate(this.capacity * 2);
    this.p.set(record.p, this.count * 12);
    this.uv.set(record.uv, this.count * 8);
    this.n.set(record.n, this.count * 12);
    this.c.set(record.c, this.count * 12);
    this.count += record.faces;
  }
  commit() {
    const g = this.geometry;
    this.node.visible = this.count > 0;
    g.setDrawRange(0, this.count * 6);
    if (!this.count) return;
    g.attributes.position.array.set(this.p.subarray(0, this.count * 12));
    g.attributes.uv.array.set(this.uv.subarray(0, this.count * 8));
    for (const a of Object.values(g.attributes)) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * 4 * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
