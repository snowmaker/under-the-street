// Compare the full cost of two no-strike approaches, including every
// return to the truck and every +15 min tank discharge.
import { simulation } from '../src/simulation.js';
import assert from 'node:assert/strict';
import { drive } from './pilot.js';
import { potholeThenDig } from './crew.js';
const count = process.argv.includes('--more') ? 192 : 32;
const runs = [];
for (let seed = 1; seed <= count; seed++) {
  const job = { seed };
  let cut;
  for (const style of ['wand', 'mixed']) {
    let drains = 0,
      trips = 0;
    const g = simulation({
      onEffect: (key) => {
        if (key === 'release') drains++;
        if (key === 'pour') trips++;
      },
    });
    const s = g.load(2, { seed, rain: false });
    g.start();
    const d = drive(g);
    d.breakStreet();
    const start = [s.clock, s.tank, { ...s.B }, s.progress, s.dug.slice()];
    if (!cut) cut = start;
    else assert.deepEqual(start, cut, 'the two crews must start alike');
    if (style === 'wand') d.vacuum();
    else {
      const p = potholeThenDig(g);
      assert.equal(p.found, p.marks, 'line missed on street ' + seed);
      job.marks = p.marks;
      job.bucket = p.finishWithBucket;
    }
    assert.equal(s.stars, 3);
    assert.ok(s.done && s.progress >= 0.85 && s.acc >= 0.92);
    assert.equal(s.cracks + s.scrapes + s.fines, 0, 'strike on street ' + seed);
    assert.ok(Math.abs(s.clock - (s.finishedAt * 2 + 15 * drains)) < 1e-5);
    job[style] = s.clock;
    job[style + 'Drains'] = drains;
    job[style + 'Trips'] = trips;
  }
  runs.push(job);
}
const sum = (fn) => runs.reduce((n, r) => n + Number(fn(r)), 0);
const avg = (fn) => +(sum(fn) / count).toFixed(2);
const stats = {
  streets: count,
  lines: sum((r) => r.marks),
  faster: sum((r) => r.mixed < r.wand),
  bucketFinish: sum((r) => r.bucket),
  wand: avg((r) => r.wand),
  mixed: avg((r) => r.mixed),
  saved: avg((r) => r.wand - r.mixed),
  wandTrips: sum((r) => r.wandTrips),
  mixedTrips: sum((r) => r.mixedTrips),
  wandDrains: sum((r) => r.wandDrains),
  mixedDrains: sum((r) => r.mixedDrains),
};
console.log(stats);
assert.equal(stats.faster, count);
assert.ok(stats.mixedTrips > stats.wandTrips * 2);
assert.ok(stats.saved > 25 && stats.bucketFinish > count / 2);
assert.ok(stats.mixedDrains < 0.1 * count && stats.wandDrains >= 2 * count);
