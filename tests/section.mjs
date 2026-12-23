import assert from 'node:assert/strict';
import { simulation, PX, SURF } from '../src/simulation.js';
import { sectionData, SOIL_TAG, INK, LABEL } from '../src/geology.js';
import { CARDS, JOBS } from '../src/content.js';
import { Batch } from '../src/geometry.js';
import { steamJacket } from '../src/steam-jacket.js';

const game = simulation();
let count = 0,
  plans = 0;
for (let i = 0; i < JOBS.length; i++)
  for (let n = 0; n < 48; n++) {
    const S = game.load(i, { seed: 14307 * n + 17 * i, shift: (n % 11) + 1 });
    const { pockets, utilities, soil, finds, downtown, hill, resting } = sectionData(S);
    assert.ok(resting.toArray().every(Number.isFinite));
    if (S.lesson) assert.equal(pockets.filter((p) => p.id === 'water').length, 1);
    const jobs = S.objs.filter((o) => !o.find);
    assert.equal(utilities.length, jobs.length);
    assert.equal(finds.length + jobs.length, S.objs.length);
    assert(soil.every((a, i) => SOIL_TAG[a.k] && a.from < a.to && (!i || a.from === soil[i - 1].to)));
    assert(soil.at(-1).to > 25);
    for (const item of S.objs) {
      const visible = pockets.find((p) => p.o === item);
      assert(visible);
      const { anchor = visible.x, d, id } = visible;
      assert(Math.abs(anchor * PX - item.G.cx) < 0.000001);
      assert(Math.abs(SURF + d * PX - item.G.cy) < 0.000001);
      assert(INK[id] && CARDS[item.card]);
      if (!item.find) {
        assert(LABEL[id] && visible.real && visible.a < anchor && anchor < visible.b);
        if (item.mark) assert(Math.abs(item.mark.x - item.x - item.mark.off) < 0.00001);
        else assert(Math.abs(S.clues[0] - item.x) <= 0.401);
        for (const j of jobs)
          if (j !== item && item.r && j.r)
            assert(Math.hypot(j.x - anchor, j.d - d) >= item.r + j.r, 'physically intersecting barrels');
      }
      count++;
    }
    assert(pockets.some((p) => p.id === 'sewer'));
    assert.equal(
      downtown,
      pockets.some((p) => p.id === 'ship'),
    );
    assert.equal(
      hill,
      pockets.some((p) => p.id === 'vault'),
    );
    assert.equal(
      hill || downtown,
      pockets.some((p) => p.id === 'cistern'),
    );
    plans++;
  }
console.log(
  'Cutaway matches ' +
    count +
    ' underground object centers and layer order in ' +
    plans +
    ' blocks. No intersecting utilities.',
);

// The heightfield needs clearance for a lance on either side of a pipe.
// Verify the full fittings fit every Night Shift without reducing them.
let pairs = 0,
  pressure = 0,
  tight = 0,
  closest = Infinity,
  jackets = 0,
  compact = 0,
  verts = 0;
for (let seed = 40; seed < 620; seed++) {
  const state = game.load(
    JOBS.findIndex((l) => l.endless),
    { seed, shift: 3 + (seed % 12) },
  );
  const lines = sectionData(state).utilities.filter((p) => p.o.r);
  for (let i = 0; i < lines.length; i++) {
    const p = lines[i];
    if (p.id === 'awss') {
      pressure++;
      if (p.collar < p.o.r * 1.185) tight++;
    }
    if (p.id === 'steam') {
      const b = new Batch(),
        light = new Batch();
      steamJacket(b, light, { ...p, stopA: true, stopB: true });
      for (const { p: coords } of [b, light]) {
        for (let k = 0; k < coords.length; k += 3) {
          const radial = Math.hypot(coords[k] - p.anchor, coords[k + 1] + p.d);
          assert.ok(radial <= p.collar + 0.00001, 'jacket exceeds fitting clearance');
          assert.ok(coords[k + 2] > -2.37 && coords[k + 2] < 5.8);
          verts++;
        }
      }
      jackets++;
      if (p.collar < p.o.r * 1.097) compact++;
    }
    assert(p.collar >= p.o.r, 'undersized fitting');
    for (const q of lines.slice(i + 1)) {
      const space = Math.hypot(p.anchor - q.anchor, p.d - q.d) - p.collar - q.collar;
      assert(space >= 0, 'fittings intersect on ' + seed);
      closest = Math.min(closest, space);
      pairs++;
    }
  }
}
assert(pressure > 300 && tight === 0);
assert(jackets > 300 && compact === 0 && closest > 0.15);
console.log(jackets, 'steam jackets,', compact, 'tight fits,', verts, 'vertices within clearance.');
console.log(
  pairs,
  'crossing pairs with room for collars.',
  pressure,
  'fire mains.',
  tight,
  'with a narrower collar. Minimum gap',
  closest.toFixed(4),
  'ft.',
);
