// A strip excavated across a full-width box should follow both flags, and
// the crossed mains should remain visible in ordinary work cameras.
import * as T from 'three';
import { v, disposeTree } from '../src/geometry.js';
import { simulation, inside, fx, fy } from '../src/simulation.js';
import { drive } from './pilot.js';
import { trench } from '../src/trench.js';
import { CAMS } from '../src/cameras.js';
import assert from 'node:assert/strict';
global.document = {
  createElement: () => ({
    getContext() {
      return new Proxy(
        {
          canvas: this,
          getImageData() {
            return { data: [] };
          },
        },
        { get: (o, key) => o[key] ?? (() => {}) },
      );
    },
  }),
};
const cams = CAMS.slice(0, 3).map((cam) => ({
  name: cam.name,
  pt: v(...cam.pos),
  cuts: 0,
  clear: 0,
  base: 0,
  stacked: 0,
}));
const m = new T.MeshBasicMaterial({ side: T.DoubleSide });
const colors = { road: m, solid: m, earth: m, earthDetail: m, water: m, metal: m, chips: m };
const main = new T.Scene(),
  ray = new T.Raycaster();
const keep = new Set([m]);
for (const lv of [2, 3, 4]) {
  for (let seed = 1; seed <= (process.argv.includes('--more') ? 32 : 5); seed++) {
    const game = simulation(),
      S = game.load(lv, { seed, shift: 6, rain: false });
    game.start();
    const s = trench(main, game, colors);
    drive(game).complete();
    assert.ok(S.done);
    s.update();
    main.updateMatrixWorld(true);
    const solids = [];
    s.g.traverseVisible((obj) => {
      if (obj.isMesh && !obj.material.transparent && !obj.isInstancedMesh) solids.push(obj);
    });
    for (const o of S.objs.filter((u) => u.exposed && !u.find && u.r)) {
      for (const cam of cams) {
        cam.cuts++;
        let yes = false,
          blockedByUtility = false;
        for (const z of [0, 1, 2, 3, 4, 5, -1, -2]) {
          const top = v(o.x, -o.d + o.r + 0.017, z);
          ray.set(cam.pt, top.clone().sub(cam.pt).normalize());
          ray.far = cam.pt.distanceTo(top) - 0.001;
          const first = ray.intersectObjects(solids, false)[0];
          if (z === 0 && first) {
            const p = first.point;
            blockedByUtility = S.objs.some(
              (a) => !a.find && a !== o && a.exposed && inside(a, fx(p.x), fy(-p.y), 2.12),
            );
          }
          if (!first) {
            yes = true;
            if (z === 0) cam.base++;
            break;
          }
        }
        if (yes) cam.clear++;
        else {
          // Two crossings can be vertically stacked on hard shifts.
          // A shallower service can mask a crown. Undug render geometry cannot.
          assert.ok(blockedByUtility, [cam.name, lv, seed, o.id, 'false obstruction'].join(' '));
          cam.stacked++;
        }
      }
    }
    disposeTree(s.g, keep);
  }
}
console.table(
  cams.map(({ name, cuts, base, clear, stacked }) => ({
    view: name,
    targets: cuts,
    center: base,
    clear,
    stacked,
  })),
);
for (const c of cams) assert.ok(c.clear > c.cuts * 0.95 && c.clear + c.stacked === c.cuts);
