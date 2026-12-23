import assert from 'node:assert/strict';
import { distance } from '../src/machine.js';
import { ticket } from './work-player.mjs';

// Two unmodified work orders. Enter the soil, wait for the boom to
// settle, then change only the swing speed. Units are simulation ticks.
function crossing(seed, sequence, pilot = 'pro') {
  const cues = [];
  const { s, p } = ticket(
    'feel',
    { seed, pilot },
    { onContact: (type, o, speed) => cues.push([type, o.id, speed]) },
  );
  for (const [key, ticks] of sequence) p.press(key, ticks);
  assert.ok(s.done);
  assert.equal(cues.length, 1);
  assert.deepEqual([s.impact.type, s.impact.id, s.impact.speed], cues[0]);
  assert.equal(s.peak, cues[0][2]);
  return s;
}
for (const [seed, key, ticks, turn] of [
  [86, 'K', 50, 'D'],
  [115, 'Shift+K', 213, 'A'],
]) {
  const dip = [
    [key, ticks],
    ['', 90],
  ];
  const fast = crossing(seed, [...dip, [turn, 150]]);
  const slow = crossing(seed, [...dip, ['Shift+' + turn, 196]]);
  assert.ok(fast.peak > 3.6 && fast.cracks === 1 && fast.fines === 50000);
  assert.equal(fast.impact.part, 'teeth');
  assert.equal(slow.impact.part, 'teeth');
  assert.ok(slow.peak < 1.6 && slow.touches === 1 && !slow.fines && !slow.cracks);
  assert.ok(distance(fast.tip, slow.tip) < 0.025, 'same pipe and point of contact');
  assert.equal(slow.stars, 3);
  assert.ok(fast.stars < 3 && fast.clock > 120);
  console.log(
    'Seed',
    seed,
    turn,
    'against same line',
    fast.peak.toFixed(2),
    fast.impact.type,
    slow.peak.toFixed(2),
    slow.impact.type,
  );
}
const shell = crossing(2, [
  ['J', 28],
  ['', 76],
  ['K', 240],
]);
assert.equal(shell.impact.part, 'shell');
assert.equal(shell.impact.type, 'crack');
const kid = crossing(2, [['K', 240]], 'junior');
assert.equal(kid.impact.type, 'scrape');
assert.ok(!kid.cracks && kid.scrapes === 1 && kid.fines === 1000);
assert.ok(kid.peak > 3.6 && kid.peak < 5.4);
const fine = crossing(2, [['Shift+K', 440]], 'junior');
assert.equal(fine.impact.type, 'touch');
console.log(
  'Heel hit detected. Junior thresholds confirmed',
  kid.peak.toFixed(2),
  kid.impact.type,
  '·',
  fine.peak.toFixed(2),
  fine.impact.type,
);
