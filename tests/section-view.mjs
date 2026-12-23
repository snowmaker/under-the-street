// The soil in front of the block can turn toward the observer. Verify
// that every cut end, loose find and deep opening is still in view.
import * as T from 'three';
import assert from 'node:assert/strict';
import { configs } from './cameras.mjs';
import { simulation } from '../src/simulation.js';
import { sectionData, strataFace } from '../src/geology.js';
import { disposeTree, v } from '../src/geometry.js';
import { finishTicket } from './finish-ticket.mjs';

const shift = simulation();
const root = new T.Group(),
  clay = new T.MeshBasicMaterial({ side: T.DoubleSide });
const mat = { earth: { map: null }, earthDetail: clay };
const keep = new Set([clay]);
const eye = configs.filter((o) => ['xray', 'deep'].includes(o.name)).map((o) => v(...o.pos));
let poses = 0,
  open = 0,
  blocked = 0,
  sandSamples = 0;
const hit = new T.Vector3(),
  ray = new T.Ray(),
  a = v(),
  b = v(),
  c = v();
const from = process.argv.includes('--more') ? 4 : 1;
for (let n = 0; n < from; n++)
  for (let i = 0; i < 6; i++) {
    const seed = [193, 142, 99, 784, 531, 508][i] + n * 719;
    const S = shift.load(i, {
      seed,
      shift: 6,
      scene: i === 5 ? 'russian' : undefined,
    });
    shift.start();
    finishTicket(shift);
    const info = sectionData(S);
    const group = new T.Group();
    root.add(group);
    strataFace(group, S, mat, info);
    const soil = group.children[0].geometry;
    const coords = soil.getAttribute('position'),
      index = soil.getIndex().array;
    const bed = info.soil.find((layer) => layer.k === 'dune');
    const mask = soil.getAttribute('dune');
    assert.equal(!!mask, !!bed);
    if (bed) {
      assert.ok(mask.normalized);
      for (let i = 0; i < coords.count; i += 7) {
        const d = -coords.getY(i);
        // The contact rolls by up to 0.358 feet along the block.
        if (Math.min(Math.abs(d - bed.from), Math.abs(d - bed.to)) <= 0.36) continue;
        assert.equal(mask.getX(i), Number(d > bed.from && d < bed.to));
        sandSamples++;
      }
    }
    soil.computeBoundingBox();
    const entrance = soil.boundingBox.min.z - 0.012;
    const aims = [];
    for (const p of info.pockets) {
      const z = p.face ?? (p.hull ? 0.02 : p.arch ? -0.781 : -1.771);
      aims.push({ at: v(p.anchor ?? p.x, -p.d, z), name: p.id });
      if (p.id === 'find') continue;
      const r = p.r ?? p.o?.r;
      if (r && p.id !== 'fiber' && p.id !== 'electric') {
        for (const sign of [-1, 1]) {
          aims.push({ at: v(p.x, -p.d + sign * 0.867 * r, -1.414), name: p.id + ' barrel' });
        }
      }
      for (const sign of [-1, 1]) {
        aims.push({ at: v(p.x + 0.65 * p.hw * sign, -p.d, z), name: p.id });
      }
    }
    for (const pos of eye) {
      for (const { at, name } of aims) {
        const length = pos.distanceTo(at) - 0.028;
        ray.origin.copy(pos);
        ray.direction.copy(at).sub(pos).normalize();
        // Skip rows and columns beyond the entire sightline.
        const front = pos.clone().lerp(at, (entrance - pos.z) / (at.z - pos.z));
        const loX = Math.min(front.x, at.x),
          hiX = Math.max(front.x, at.x);
        const loY = at.y,
          hiY = front.y;
        const closer = () => ray.intersectTriangle(a, b, c, false, hit) && pos.distanceTo(hit) < length;
        let hidden = false;
        for (let k = 0; k < index.length; k += 6) {
          const i0 = index[k],
            i1 = index[k + 1],
            i2 = index[k + 2],
            i3 = index[k + 5];
          if (coords.getX(i0) > hiX) break;
          if (coords.getX(i1) < loX) continue;
          if (Math.max(coords.getY(i0), coords.getY(i1)) < loY) continue;
          if (Math.min(coords.getY(i2), coords.getY(i3)) > hiY) continue;
          a.fromBufferAttribute(coords, i0);
          b.fromBufferAttribute(coords, i1);
          c.fromBufferAttribute(coords, i2);
          hidden = closer();
          b.fromBufferAttribute(coords, i3);
          if (hidden || closer()) {
            console.log(
              'Soil in front of',
              name,
              seed,
              'at',
              at.toArray(),
              'from',
              pos.toArray(),
              'by',
              length - pos.distanceTo(hit),
            );
            hidden = true;
            break;
          }
        }
        if (hidden) blocked++;
        else open++;
      }
      poses++;
    }
    group.removeFromParent();
    disposeTree(group, keep);
  }
console.log(open, 'clear sightlines through section earth in', poses, 'views.', blocked, 'hidden.');
assert.equal(blocked, 0);
console.log(sandSamples, 'sand samples matched the generated layers.');
assert.ok(sandSamples >= 24000);
