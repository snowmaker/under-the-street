// Render independent samples along a complete operator's cut, swing and
// return. The same hand inputs run through ISO, SAE and the assisted seat.
import assert from 'node:assert/strict';
import * as T from 'three';
import { cabin } from '../src/crew.js';
import { siteCamera } from '../src/pilot-camera.js';
import { RIG, inBucket } from '../src/machine.js';
import { runOrder, ticket } from './work-player.mjs';

export function driverView() {
  const root = new T.Scene();
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide });
  const camera = new T.PerspectiveCamera(62, 1.6, 0.08, 600);
  root.add(camera);
  const work = cabin(root, camera, { metal: mat, solid: mat, fabric: mat, lamps: mat, shade: mat }, true);
  const ray = new T.Raycaster();
  const dir = new T.Vector3(),
    point = new T.Vector3();
  function pose(s, view, w, h) {
    camera.aspect = w / h;
    siteCamera(camera, s, view, w, h);
    work.update(s, { name: view });
    root.updateMatrixWorld(true);
  }
  function check(s, mesh) {
    const p = s.tip;
    for (const tooth of [p, inBucket(p, 0, 0.06, -RIG.half), inBucket(p, 0, 0.06, RIG.half)]) {
      point.copy(tooth);
      ray.set(camera.position, dir.subVectors(point, camera.position).normalize());
      ray.far = point.distanceTo(camera.position);
      const hits = ray.intersectObjects(mesh, false);
      assert.equal(
        hits.length,
        0,
        JSON.stringify({
          aspect: camera.aspect,
          t: s.t,
          yaw: p.yaw,
          tooth: point,
          name: hits[0]?.object?.material?.name,
        }),
      );
    }
    return 3;
  }
  return { work, pose, check, camera, root, mat };
}
export function* orderPoses(step = 15) {
  for (const [pilot, pattern] of [
    ['pro', 'ISO'],
    ['pro', 'SAE'],
    ['junior', 'ISO'],
  ]) {
    const opts = { pilot, pattern, seed: 142 };
    const ref = runOrder('grade', opts);
    const { s, g } = ticket('grade', opts);
    let ticks = 0;
    for (const { chord, frames } of ref.p.track) {
      g.input(chord);
      for (let n = 0; n < frames && !s.done; n++) {
        g.tick();
        if (ticks++ % step === 0) yield s;
      }
    }
    assert.ok(s.done?.ok && s.truckLoad > 0 && s.acc >= 0.95);
  }
}
