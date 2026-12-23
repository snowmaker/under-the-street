import assert from 'node:assert/strict';
import { districtTour, district } from '../src/districts.js';
import { mkrng, nightRoll, simulation } from '../src/simulation.js';
import { SCENES } from '../src/content.js';

const random = mkrng(12210811);
const game = simulation();
const keys = new Set(Object.keys(SCENES).map(district));
assert.equal(keys.size, 6);
const start = ['sunset', 'mission', 'dogpatch', 'chinatown', 'fidi'];
let runs = 0,
  rolls = 0,
  replays = 0;
for (const full of [false, true]) {
  for (let i = 0; i < 1024; i++) {
    const recorded = full ? start.slice() : [];
    const tour = districtTour();
    for (const key of recorded) tour.visit(key);
    let last = recorded.at(-1);
    const direct = [];
    for (let shift = 1; shift <= 18; shift++) {
      const first = Math.floor(random() * 4294967296);
      const seed = tour.draw(shift, last, first);
      const { scene, spec } = nightRoll(shift, mkrng(seed));
      assert.notEqual(district(scene), district(last));
      if (shift < 3) assert.ok(!SCENES[scene].hard);
      if (i < 4 || (i < 128 && shift === 3)) {
        const s = game.load(5, { shift, seed });
        assert.equal(s.scKey, scene);
        assert.deepEqual(s.spec.inBox, spec.inBox);
        assert.equal(s.spec.grade, spec.grade);
        assert.equal(s.spec.par, spec.par);
        const storm = game.load(5, { shift, seed, rain: true });
        assert.deepEqual(storm.box, s.box);
        assert.deepEqual(storm.objs, s.objs);
        assert.equal(storm.scKey, s.scKey);
        replays++;
      }
      rolls++;
      last = scene;
      recorded.push(district(scene));
      direct.push(district(scene));
      tour.visit(scene);
    }
    if (full) {
      assert.equal(recorded[2], 'dogpatch');
      assert.equal(recorded[7], 'russian');
      assert.deepEqual(new Set(recorded.slice(0, 8)), keys);
    } else {
      for (let j = 0; j < 18; j += 6) assert.deepEqual(new Set(direct.slice(j, j + 6)), keys);
    }
    runs++;
  }
}
// Actual unseeded test draw before dispatch remembered the last district.
const tour = districtTour();
for (const key of start) tour.visit(key);
let last = 'fidi';
for (const [i, first] of [1093954362, 2962011176, 1141771073].entries()) {
  const shift = i + 1;
  const picked = nightRoll(shift, mkrng(first));
  assert.equal(game.load(5, { shift, seed: first }).scKey, picked.scene);
  const s = game.load(5, { shift, seed: tour.draw(shift, last, first) });
  console.log('Night', shift, s.scKey, s.seed);
  tour.visit(s.scKey);
  last = s.scKey;
}
console.log(
  runs,
  'runs,',
  rolls,
  'tickets without a consecutive district repeat,',
  replays,
  'paired replays. All districts by the third night of a full campaign, or six shifts from the night board.',
);
