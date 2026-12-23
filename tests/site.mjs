// The barricades are built from the same parking poses used by the job.
// Check the real views of the work, with each side staged for its camera.
import * as T from 'three';
import assert from 'node:assert/strict';
import { workZone } from '../src/site.js';
import { forecast } from '../src/daylight.js';
import { siteCamera } from '../src/pilot-camera.js';
import { disposeTree } from '../src/geometry.js';
import { simulation } from '../src/simulation.js';
import { CAMS, applyCamera } from '../src/cameras.js';
import { JOBS } from '../src/content.js';
const game = simulation();
const ray = new T.Raycaster(),
  camera = new T.PerspectiveCamera(67, 1.6, 0.08, 600);
const p = new T.Vector3(),
  d = p.clone();
const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
const M = { site: mat, shade: new T.MeshBasicMaterial({ transparent: true }), lamps: mat };
const keep = new Set(Object.values(M));
let count = 0,
  failures = 0;
const blocked = [];
const districts = new Set(),
  sides = new Set();
for (const id of ['meet', 'feel', 'grade', 'pothole', 'trust', 'night', 'free', 'dunk', 'tires', 'pins']) {
  const job = JOBS.findIndex((z) => z.id === id);
  for (let seed = 1; seed <= (id === 'night' ? Number(process.env.ZONES || 18) : 2); seed++) {
    const s = game.load(job, { seed, shift: 7, rain: seed % 2 === 0 });
    game.start();
    const f = { ...forecast(s), hv: s.spec.tools.includes(2) };
    districts.add(s.scKey);
    if (id === 'night') sides.add(Math.sign(s.truck.x - s.arm.base.x));
    // city.update selects the opposite set of closures for the survey.
    for (const side of [-1, 1]) {
      const root = new T.Scene();
      workZone(root, M, {}, f, side, seed, s);
      root.updateMatrixWorld(true);
      const blockers = root.children.filter((o) => o.isMesh && !o.material.transparent);
      assert.ok(blockers.length > 0);
      for (const name of side < 0 ? ['cab', 'chase', 'peek'] : ['xray', 'deep']) {
        if (side < 0) siteCamera(camera, s, name, 1280, 800);
        else
          applyCamera(
            camera,
            CAMS.find((c) => c.name === name),
            800,
          );
        function probe(x, y, z, what) {
          p.set(x, y, z);
          assert.ok(Number.isFinite(x + y + z));
          ray.set(camera.position, d.copy(p).sub(camera.position).normalize());
          ray.far = p.distanceTo(camera.position) - 0.04;
          const hit = ray.intersectObjects(blockers, false)[0];
          if (hit) {
            if (blocked.length < 4)
              blocked.push([
                id,
                seed,
                s.scKey,
                name,
                what,
                p.toArray().map((t) => +t.toFixed(1)),
                hit.point.toArray().map((t) => +t.toFixed(2)),
              ]);
            failures++;
          }
          count++;
        }
        if (side > 0) {
          for (const o of s.objs) probe(o.x, -o.d, 0, 'crossing');
          continue;
        }
        probe(s.tip.x, s.tip.y, s.tip.z, 'teeth');
        if (s.box) {
          const b = s.box;
          for (const x of [b.x1, b.x2, (b.x1 + b.x2) / 2])
            for (const z of [b.z1, b.z2]) {
              probe(x, 0.12, z, 'rim');
              probe(x, -b.grade, z, 'grade');
            }
        }
        if (s.target) probe(s.target.mark.x, -s.target.d, 0, 'gas');
        if (s.rodeo) probe(s.rodeo.goalpost.x, s.rodeo.goalpost.y, s.rodeo.goalpost.z, 'rodeo');
      }
      disposeTree(root, keep);
    }
  }
}
console.log(
  count,
  'sight lines,',
  districts.size,
  'districts,',
  sides.size,
  'sides.',
  failures,
  'obstructed by site props',
  blocked,
);
assert.equal(failures, 0);
assert.equal(sides.size, 2);
assert.ok(districts.size >= 6);
