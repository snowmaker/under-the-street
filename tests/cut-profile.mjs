import assert from 'node:assert/strict';
import * as T from 'three';
import { finishTicket } from './finish-ticket.mjs';
import { cellX, CELL } from '../src/field.js';
import { simulation, GX, PX, CS } from '../src/simulation.js';
import { sectionData, INK, soils, strataFace } from '../src/geology.js';
import { streetSection } from '../src/section-street.js';
import { disposeTree } from '../src/geometry.js';
let holes = 0,
  bridges = 0,
  tests = 0,
  verts = 0;
let sockets = 0,
  endpoints = 0,
  risers = 0,
  short = 0;
const m = new T.MeshBasicMaterial(),
  M = { earth: { map: null }, road: m, solid: m, earthDetail: m };
for (let i = 0; i < 6; i++) {
  for (let seed of [142, 778 + i, 784]) {
    const game = simulation(),
      S = game.load(i, { seed, shift: 7 });
    assert.equal(sectionData(S).profile.some(Boolean), !!S.target, 'Only the Mission has a starter cut');
    game.start();
    finishTicket(game);
    assert.ok(S.done);
    const data = sectionData(S);
    const face = new T.Group();
    streetSection(face, game, M, data, INK, soils);
    const earth = face.children.find((o) => o.material.uniforms?.runs);
    const runs = earth.material.uniforms.runs.value;
    const { normal, position, cutLight } = earth.geometry.attributes;
    assert.equal(position.count, cutLight.count);
    for (let i = 0; i < position.count; i += 4) {
      if (Math.abs(normal.getX(i)) < 0.9) continue;
      const ix = Math.round((position.getX(i) * PX) / CS);
      const width = Math.abs((data.profile[ix - 1] || 0) - (data.profile[ix] || 0));
      assert(width > 0);
      for (let j = i; j < i + 4; j++) assert.ok(Math.abs(cutLight.getW(j) - width) < 1e-6);
      risers++;
      short += Number(width < CS / PX);
    }
    for (const [i, p] of data.utilities.entries()) {
      const line = runs[i];
      assert.equal(-line.z, p.o.d);
      assert.equal(line.w < 0, ['electric', 'fiber'].includes(p.id));
      if (line.w > 0) assert.equal(line.w, p.o.r);
      assert.ok(line.x <= p.anchor && line.y >= p.anchor);
      if (p.stopA || p.stopB) endpoints++;
      assert.equal(line.x === line.y, p.stopA && p.stopB);
      for (let k = 1; k < GX; k++) {
        const x = (CS * k) / PX;
        if (x <= line.x || x >= line.y) continue;
        const left = data.profile[k - 1],
          right = data.profile[k];
        if (Math.max(left, right) < p.d || Math.min(left, right) > p.d) continue;
        sockets++;
      }
    }
    // Each quarter-foot profile sample is the lowest actual surface
    // anywhere in that strip. A job has 9.525 cm field cells, continuous
    // depths and real crossing solids. There is no vertical bitmap.
    for (let x = 0; x < GX; x++) {
      const depth = data.profile[x],
        left = (x * CS) / PX,
        right = ((x + 1) * CS) / PX;
      let actual = 0;
      for (const index of S.field.changed) {
        const mid = cellX(index);
        if (mid + CELL * 0.5 <= left || mid - CELL * 0.5 >= right) continue;
        actual = Math.max(actual, -S.field.h[index]);
      }
      assert.ok(Math.abs(actual - depth) < 1e-6, 'Invented or missing surface');
      if (depth > 0) holes++;
      if (
        S.objs.some((o) => !o.find && o.d < depth && Math.abs(o.x - (left + right) * 0.5) < (o.r || o.w / 2))
      )
        bridges++;
    }
    if (seed === 784) {
      const root = new T.Group();
      strataFace(root, S, M, data);
      const p = root.children[0].geometry.attributes.position;
      let nx = 1;
      while (p.getX(nx) > p.getX(nx - 1)) nx++;
      for (let j = nx; j < p.count; j++) assert.ok(p.getY(j) < p.getY(j - nx), 'folded face');
      const maxDrop = Math.max(...data.profile);
      for (let row = 0; row < p.count / nx; row++) {
        let low = Infinity,
          high = -Infinity;
        for (let i = 0; i < nx; i++) {
          const d = -p.getY(i + row * nx);
          low = Math.min(low, d);
          high = Math.max(high, d);
        }
        if (low > maxDrop * 1.17 + 0.5) assert.ok(high - low < 0.01, 'distorted deep channel');
      }
      verts += p.count;
      face.add(root);
    }
    face.traverse((o) => {
      if (!o.geometry) return;
      const g = o.geometry;
      for (let a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
    });
    disposeTree(face, new Set([m]));
    tests++;
  }
}
assert.ok(holes > 225 && bridges > 24);
assert.ok(sockets > 0 && endpoints > 0);
console.log(sockets, 'runs through trench walls,', endpoints, 'trimmed at the crossing.');
console.log(
  tests,
  'completed cuts,',
  holes,
  'open columns,',
  bridges,
  'crossing columns bridged,',
  verts,
  'monotone strata vertices.',
);

const { sectionPath } = await import('../src/labels.js');
let nr = 0;
for (let i = 0; i < 6; i++)
  for (let seed = 40; seed < 44; seed++) {
    const game = simulation(),
      S = game.load(i, { seed, shift: 4 });
    game.start();
    finishTicket(game);
    let area = 0,
      last = 0,
      depth = 0;
    const { profile } = sectionData(S);
    sectionPath(profile, (x, d, begin) => {
      if (begin) assert.equal(depth, 0);
      else {
        assert.ok(x === last || d === depth, 'sloping edge');
        area += depth * (x - last);
      }
      assert.ok(x >= last);
      last = x;
      depth = d;
      nr++;
    });
    assert.equal(depth, 0);
    assert.equal(
      area,
      profile.reduce((a, d) => a + d * 0.25, 0),
    );
  }
console.log(
  nr,
  'points in the X-ray trace enclosed exactly the removed surface area on 24 completed shifts.',
);
assert(short > 0 && short < risers);
console.log(
  'Light on',
  risers,
  'exposed side faces matched the height step. Steps under three inches',
  short,
);
