import assert from 'node:assert/strict';
import { simulation } from '../src/simulation.js';
import { hillStreet } from '../src/hillside.js';
import { sectionData } from '../src/geology.js';
import { projection } from './cameras.mjs';
import { finishTicket } from './finish-ticket.mjs';

const game = simulation(),
  extra = process.argv.includes('--more'),
  samples = extra ? 240 : 36;
const project = projection('deep', 1280, 800);
const unique = { sewer: new Set(), cistern: new Set(), ship: new Set() };
let layouts = 0,
  outer = 0,
  left = 0,
  right = 0,
  tight = 100,
  anchored = 0;
for (let j = 0; j < samples; j++)
  for (let level = 0; level < 6; level++) {
    const seed = j * 17 + 271;
    const s = game.load(level, { seed, shift: (j % 10) + 1 });
    const info = sectionData(s);
    if (j < 3) {
      game.start();
      finishTicket(game);
      assert(s.done);
    }
    const after = sectionData(s);
    const active = after.pockets.filter((p) => p.arch || p.hull || p.id === 'vault');
    for (const p of active) {
      const before = info.pockets.find((q) => q.id === p.id);
      assert.equal(p.x, before.x);
      assert.equal(p.d, before.d);
      const { x, y } = project(p.x, -p.d, -2.56);
      assert(x > 100 && x < 1180 && y > 211 && y < 749, 'main feature off screen');
      for (const other of after.pockets) {
        if (p === other || other.o?.find) continue;
        const horizontal = Math.abs(p.x - other.x) - p.hw - other.hw;
        const vertical = Math.abs(p.d - other.d) - p.hh - other.hh;
        const gap = Math.max(horizontal, vertical);
        tight = Math.min(tight, gap);
        assert.ok(
          gap > 0.13,
          'adjacent cavities ' + p.id + ' ' + other.id + ' on ' + s.scKey + ' ' + seed + ' ' + gap.toFixed(4),
        );
      }
      if (p.id !== 'vault') unique[p.id].add(p.x.toFixed(4) + ' ' + p.d.toFixed(4));
      if (p.id === 'cistern') {
        if (after.hill) {
          assert.equal(p.x, hillStreet.circleX);
          anchored++;
        } else if (p.x < 25) left++;
        else right++;
      }
      if (p.hull) {
        assert(p.hw >= 11 && p.hw <= 15);
        assert(p.d - p.hh > 14.5);
      }
    }
    for (const p of after.utilities) {
      if (!s.box) continue;
      if (p.o.x < s.box.x1) {
        assert(p.b + 0.21 < s.box.x1, 'lateral into left end of box');
        outer++;
      }
      if (p.o.x > s.box.x2) {
        assert(p.a - 0.21 > s.box.x2, 'lateral into right end of box');
        outer++;
      }
    }
    layouts++;
  }
assert.equal(unique.sewer.size, layouts);
assert.ok(left >= samples * 0.47 && right >= samples * 0.47 && anchored > 0);
console.log(
  layouts,
  'repeatable layouts.',
  outer,
  'outside services stay clear. Minimum gap',
  tight.toFixed(2),
  'ft,',
  left,
  right,
  'cistern positions and',
  anchored,
  'brick circles.',
);
