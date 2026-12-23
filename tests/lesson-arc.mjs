import { laptops } from './mac-sizes.mjs';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { simulation } from '../src/simulation.js';
import { siteCamera } from '../src/pilot-camera.js';
import { keyName } from '../src/controls.js';
import { LEVELS3 } from '../src/content.js';
// Sample every keyed lesson pose with the real cab transform. Allow the
// truck guide to start outside view until the operator turns to face it.
let count = 0;
for (const [w, h] of laptops) {
  const camera = new PerspectiveCamera(62, w / h, 0.08, 600);
  const v = new Vector3();
  const game = simulation();
  for (const [pilot, pattern] of [
    ['pro', 'ISO'],
    ['junior', 'ISO'],
    ['pro', 'SAE'],
  ]) {
    const S = game.load(
      LEVELS3.findIndex((x) => x.id === 'meet'),
      { seed: w * h, pilot, pattern },
    );
    game.start();
    let key = '',
      read = 0,
      keys = [];
    while (!S.done && S.t < 100) {
      if (key !== S.hint.code) {
        key = S.hint.code;
        if (key) keys.push(keyName(key));
        read = 30;
      }
      game.input(read-- > 0 ? '' : key);
      game.tick();
      if (S.done) break;
      siteCamera(camera, S, 'cab', w, h);
      const l = S.lesson;
      for (const p of [S.tip, l.path.at(-1)]) {
        if (l.stage === 7 && p !== S.tip) continue;
        v.copy(p).project(camera);
        const { x, y, z } = v;
        assert.ok(
          Math.abs(x) < 0.94 && Math.abs(y) < 0.995 && z > 0 && z < 1,
          `${w}x${h} ${pilot} ${l.stage} ${[x, y, z].join()}`,
        );
        count++;
      }
    }
    const path =
      pilot === 'junior'
        ? 'I D W K Space I A E'
        : pattern === 'ISO'
          ? 'I D W K S J I A L'
          : 'W D I S K J W A L';
    assert.equal(keys.join(' '), path);
    assert.ok(S.spill < 0.00001 && S.done && S.truckLoad >= S.capacity - 0.00001);
  }
}
console.log(
  count,
  'tooth and ring projections through',
  laptops.length,
  'cab sizes and all 3 keyboard patterns.',
);
