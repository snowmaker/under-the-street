import { ticket, follow, summary } from './work-player.mjs';
import { mkrng } from '../src/simulation.js';
import { height } from '../src/field.js';
import assert from 'node:assert/strict';
const rng = mkrng(2232);
const n = Number(process.env.LOCATES || 18);
let count = 0,
  min = Infinity,
  max = 0,
  maxTime = 0;
const faults = [];
for (const pilot of ['pro', 'junior'])
  for (let i = 0; i < n; i++) {
    const seed = Math.floor(rng() * 4294967296);
    const pattern = i % 2 ? 'ISO' : 'SAE';
    const r = ticket('feel', { seed, pilot, pattern, rain: i % 3 === 1 }),
      { s, p } = r;
    const gas = s.target;
    assert.equal(gas.id, 'gas');
    assert.ok(!gas.exposed && !s.journal.length, 'the crossing starts buried');
    assert.ok(height(s.field, gas.x, 2) > -gas.d + gas.r);
    const patience = { read: 10 + Math.floor(rng() * 35), sample: 5 + Math.floor(rng() * 9), max: 28 };
    follow(r, patience);
    const speed = s.impact?.speed;
    if (
      !s.done ||
      s.touches !== 1 ||
      s.cracks ||
      s.scrapes ||
      s.stars !== 3 ||
      s.fines ||
      !gas.exposed ||
      !s.journal.find((j) => j.card === 'gas')
    ) {
      if (faults.length < 3)
        console.log({
          ...summary(r),
          patience,
          marker: gas.mark.x,
          gas: gas.x,
          x: s.tip.x,
          y: s.tip.y,
          z: s.tip.z,
          block: s.arm.block,
          route: p.track
            .map((x) => (x.chord ? x.chord + '/' + x.frames : ''))
            .filter(Boolean)
            .slice(0, 15),
        });
      faults.push(seed);
      continue;
    }
    assert.ok(speed > 0 && speed < (pilot === 'pro' ? 1.6 : 2.4));
    count++;
    min = Math.min(min, speed);
    max = Math.max(max, speed);
    maxTime = Math.max(maxTime, s.t);
  }
console.log(
  count,
  'gentle gas locates out of',
  2 * n,
  'approaches.',
  min.toFixed(2),
  'to',
  max.toFixed(2),
  'ft/s · longest',
  maxTime.toFixed(2),
  'seconds',
);
assert.equal(faults.length, 0, faults.slice(0, 12).join());
