import { simulation, PX, CAP, BR } from '../src/simulation.js';
import assert from 'node:assert/strict';
// A novice only sees the white stakes, dashed line and load meter. We issue
// short vertical cuts, starting at the left and moving roughly a foot at a time.
// A second group follows the tooth marker instead of the OS cursor. Both must
// pass despite up to four inches of inconsistent hand movement on different cuts.
const mean = (a) => a.reduce((p, c) => p + c, 0) / a.length;
for (const off of [0, BR / PX])
  for (const tolerance of [0, 0.17, 0.34]) {
    const scores = [],
      min = [],
      clock = [],
      dump = [];
    for (let i = 0; i < 24; i++) {
      const game = simulation();
      const S = game.load(0, { seed: i });
      game.start();
      const { x1, x2, grade } = S.box;
      const n = Math.ceil((x2 - x1) / 1.12);
      let count = 0;
      const move = (sec, cmd) => game.simulate(sec, cmd, () => !S.done);
      for (let pass = 0; pass < 2 && !S.done; pass++) {
        for (let j = 0; j < n && !S.done; j++) {
          const ft = x1 + ((j + 0.5) * (x2 - x1)) / n + 0.09 * Math.sin(j + i);
          const depth = grade - off + tolerance * Math.sin(i * 12 + j * 7.4);
          move(1.23, { ft, depth: -1.6, down: false });
          move(1, { ft, depth, down: true });
          if (S.B.load >= CAP && !S.done) {
            count++;
            move(2.52, { ft: 5.6, depth: -3.8, down: false });
            move(1.37, { ft, depth: -1.3, down: false });
            move(1, { ft, depth, down: true });
          }
          if (!S.done) move(0.77, { depth: -2.2, down: false });
        }
      }
      assert.ok(S.done?.ok && S.progress >= 0.85, 'Grade incomplete ' + i);
      assert.ok(!S.late && !S.cracks, 'First day missed par or damaged a line ' + i);
      assert.ok(S.truckLoad >= CAP * 2, 'Skipped a dump cycle ' + i);
      scores.push(S.acc);
      min.push(S.stars);
      clock.push(S.clock);
      dump.push(count);
    }
    assert.ok(mean(scores) > 0.92);
    if (off) assert.equal(min.filter((n) => n === 3).length, 24);
    console.log({
      target: off === 0 ? 'cursor' : 'teeth',
      tolerance,
      passed: min.filter((n) => n > 0).length,
      stars: min.filter((n) => n === 3).length,
      accuracy: +mean(scores).toFixed(2),
      worst: +Math.min(...scores).toFixed(2),
      time: +mean(clock).toFixed(1),
      cycles: mean(dump).toFixed(2),
    });
  }
