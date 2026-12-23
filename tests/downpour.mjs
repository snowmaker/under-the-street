import * as T from 'three';
import assert from 'node:assert/strict';
import { downpour, rainPattern } from '../src/downpour.js';
import { streetProfile } from '../src/city.js';
import { FAR_LIP, NEAR_LIP } from '../src/trench.js';
import { disposeTree } from '../src/geometry.js';
import { forecast } from '../src/daylight.js';
import { simulation } from '../src/simulation.js';
const g = simulation(),
  root = new T.Group();
let count = 0;
for (const key of ['mission', 'sunset', 'chinatown', 'fidi', 'dogpatch', 'russian']) {
  const S = g.load(4, { seed: 345, rain: true, scene: key });
  const F = forecast(S);
  assert.equal(F.rain, true);
  const height = streetProfile(F.key);
  const sites = rainPattern(height);
  assert.deepEqual(rainPattern(height), sites);
  const { drops, rings, beads } = sites;
  const seeds = new Set(Array.from({ length: drops.length / 4 }, (_, i) => drops[4 * i + 3]));
  let clear = 0;
  for (let i = 0; i < beads.length; i += 4) {
    const x = beads[i],
      y = beads[i + 1];
    if (Math.abs(x) < 0.36 && Math.abs(y) < 0.39) clear++;
  }
  assert.ok((clear * 4) / beads.length < 0.04, 'a clear central view of the grade and radar');
  for (let i = 0; i < rings.length; i += 4) {
    const [x, y, z, p] = rings.slice(i, i + 4);
    assert.ok(seeds.has(p) && x > 5.4 && x < 46.6);
    assert.ok(z < FAR_LIP - 0.31 || z > NEAR_LIP + 0.32, 'rain hovered over the missing street');
    assert(Math.abs(y - height(z) - 0.049) < 1e-5);
    count++;
  }
  const { g: rain, film, fall, hits, update } = downpour(root, F, height);
  assert.equal(rain.children.length, 3);
  const sizes = [film, fall, hits].map((o) => o.geometry.getAttribute('site').count);
  assert.deepEqual(sizes, [beads.length / 4, drops.length / 4, rings.length / 4]);
  for (const view of ['xray', 'cab', 'operator', 'grade', 'deep']) {
    const isCut = ['deep', 'xray'].includes(view);
    update(6.017, isCut, view, 1512, 982);
    assert.equal(film.visible, view === 'cab');
    assert.equal(hits.visible, !isCut);
    assert.equal(fall.material.uniforms.clock.value, 6.017);
    assert.equal(fall.material.uniforms.reverse.value, +isCut);
    assert.deepEqual(film.material.uniforms.frame.value.toArray(), [1512, 982]);
  }
  assert.equal(S.t, 0);
  assert.equal(S.water, 0);
  let released = 0;
  for (let o of [film, fall, hits]) o.geometry.addEventListener('dispose', () => released++);
  disposeTree(rain);
  assert.equal(released, 3);
}
assert.equal(root.children.length, 0);
console.log(
  'Six streets, five cameras and',
  count,
  'rain rings on intact asphalt. No uncollected rain geometry.',
);
