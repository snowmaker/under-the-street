import { pct, gradePct } from '../src/instruments.js';
import assert from 'node:assert/strict';
import { dryRuns } from '../src/grade.js';
import { simulation, PX, SURF, CS, GX, R0, GY } from '../src/simulation.js';
import { drive } from './pilot.js';
import { waterLine } from '../src/floodwater.js';
function spans(s, water = Infinity) {
  const arr = [];
  dryRuns(s, water, (a, b, c) => arr.push([a, b, c]));
  return arr;
}
const game = simulation();
let good = 0,
  red = 0,
  verified = 0;
for (const id of [0, 2, 3, 4])
  for (let i = 0; i < 8; i++) {
    const S = game.load(id, { seed: i + 921, shift: i + 1, rain: false });
    game.start();
    assert.deepEqual(spans(S), []);
    drive(game).complete();
    const grade = SURF + PX * S.box.grade;
    const colors = spans(S);
    assert.deepEqual(spans(S, grade - 3), [], 'obscured floor displayed');
    let p0 = S.box.x1;
    for (const [a, b, mode] of colors) {
      assert.ok(a >= p0 && a < b && b <= S.box.x2);
      p0 = b;
      for (let c = 0; c < GX; c++) {
        if (((c + 0.5) * CS) / PX <= a || ((c + 0.5) * CS) / PX >= b) continue;
        const column = S.boxCells.filter((x) => x % GX === c);
        assert.ok(
          column.every((x) => S.dug[x]),
          'unfinished column colored in',
        );
        let paid = false,
          last = 0;
        for (let j = R0; j < GY; j++) {
          const k = j * GX + c;
          if (!S.dug[k] && S.solid[k] === -1) break;
          if (S.dug[k]) last = (j + 1) * CS;
          if (S.dug[k] === 1 && (j + 0.5) * CS > grade + 8) paid = true;
        }
        if (paid) red++;
        else good++;
        assert.equal(mode, paid ? -1 : 1);
        const occluded = spans(S, last - 1).filter(
          ([x, y]) => x < ((c + 0.5) * CS) / PX && y > ((c + 0.5) * CS) / PX,
        );
        assert.ok(!occluded.length, 'submerged column visible');
        verified++;
      }
    }
  }
assert.ok(good > 200);
const S = game.load(0, { seed: 142, rain: true });
game.start();
game.simulate(1.4, { ft: S.box.x1 + 3, depth: -1.34 });
game.simulate(1.1, { ft: S.box.x1 + 3, depth: 5.07, down: true });
assert(spans(S).some((r) => r[2] === -1));
game.simulate(40, { depth: -1.34, down: false });
assert.deepEqual(spans(S, waterLine(game)), []);
console.log(
  verified,
  'floor columns across 32 dry shifts. Paid overdig correctly marked and flooding removes success information.',
);

for (let i = 0; i <= 10000; i++) {
  const part = i / 10000;
  assert.equal(parseFloat(pct(part, 0.85)) >= 85, part >= 0.85);
  assert.equal(parseFloat(gradePct(part)) >= 92, part >= 0.92);
  assert.equal(parseFloat(pct(part)) === 100, part === 1);
}
console.log('10,001 readings match 85% coverage, 92% accuracy and full equipment thresholds.');

import { projection } from './cameras.mjs';
import { inFront, projectTape } from '../src/grade.js';
const shoulder = projection('operator');
assert.deepEqual(projectTape(shoulder, 19, 31, 4), [shoulder(19, -4), shoulder(31, -4)]);
const profile = projection({ name: 'porch', pos: [23.4, 5.1, 5.75], look: [55.34, 6.69, -18], fov: 44 });
assert(!inFront(profile(18, -3)));
const [a, b] = projectTape(profile, 18, 28, 3);
assert(inFront(a) && inFront(b));
assert(a.y > 720 && b.y > 720, 'tape on the wall behind the truck');
assert.equal(projectTape(profile, 3, 8, 4), null);
assert.deepEqual(projectTape(profile, 28, 18, 3), [b, a]);
let visible = 0,
  behind = 0;
for (let k = 0; k < 90; k++) {
  const f = (k / 45) * Math.PI;
  const screen = projection({
    name: 'observer',
    pos: [26, 7, 5],
    look: [26 + 15 * Math.sin(f), 6, 5 + 15 * Math.cos(f)],
    fov: 54,
  });
  const span = projectTape(screen, 18, 35, 4.5);
  if (!span) {
    behind++;
    continue;
  }
  for (const p of span) assert(inFront(p));
  visible++;
}
console.log('Oblique tape projections', visible, 'in front and', behind, 'behind the observer.');
