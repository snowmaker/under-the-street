// Red-team the lesson gates independently of the actual naive player in
// first-load.mjs. Vary key overlap, long holds, poor timing, and the seat
// switches which change what the currently displayed key means.
import assert from 'node:assert/strict';
import { simulation, mkrng } from '../src/simulation.js';
import { LEVELS3 } from '../src/content.js';
import { actionFor, actionKey } from '../src/controls.js';
import { instructionHTML } from '../src/seat.js';
import { angles } from '../src/machine.js';
import { ticket } from './work-player.mjs';

const meet = LEVELS3.findIndex((l) => l.id === 'meet');
const trials = mkrng(1906);
const N = Number(process.env.LESSONS || 36);
const keys = ['A', 'S', 'D', 'W', 'I', 'J', 'K', 'L', 'Space', 'E'];
const names = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
function run(i, rng = trials) {
  const game = simulation();
  const pilot = i % 2 ? 'junior' : 'pro';
  const pattern = i % 3 ? 'ISO' : 'SAE';
  const seed = Math.floor(rng() * 4294967296);
  const S = game.load(meet, { pilot, pattern, seed, rain: i % 4 > 1 });
  game.start();
  const first = pilot === 'pro' && pattern === 'SAE' ? 'KeyW' : 'KeyI';
  assert.equal(S.hint.code, first);
  const read = Math.floor(rng() * 62 + 5),
    scan = Math.floor(rng() * 18 + 4);
  let prev = '',
    delay = 0,
    again = 0,
    count = 0,
    max = 0,
    step = 0,
    stage = 0,
    seq = [],
    clean = true;
  for (let t = 0; t < 240 * 60 && !S.done; t++) {
    if (S.lesson.stage !== stage) {
      step = 0;
      stage = S.lesson.stage;
    }
    if (++step > 45 * 60) break;
    const d = S.drive;
    if (--again <= 0) {
      again = scan;
      if (i >= 8 && rng() < 0.066 && stage < 8 && count < 11) {
        const before = angles(S.arm);
        if (rng() < 0.66) game.input({ pilot: d.mode === 'pro' ? 'junior' : 'pro' });
        else game.input({ pattern: d.pattern === 'SAE' ? 'ISO' : 'SAE' });
        assert.deepEqual(angles(S.arm), before);
        game.tick();
        prev = '';
        count++;
        again = 1;
        delay = read;
        continue;
      }
      const prompt = S.hint?.code;
      if (!prompt) {
        game.input('');
        game.tick();
        continue;
      }
      if (prev !== prompt) {
        const text = instructionHTML(S.hint)
          .replace(/<[^>]+>/g, ' ')
          .trim();
        assert.ok(text.split(/\s+/).length <= 8, text);
        delay = read;
        prev = prompt;
        seq.push(prompt);
      }
      if (delay > 0) {
        delay -= scan;
        game.input('');
      } else {
        let chord = [prompt];
        const fn = actionFor(d, prompt);
        assert.ok(fn, 'Unexpected lesson key ' + prompt);
        if (i > 5 && rng() < 0.07) {
          chord = [keys[Math.floor(rng() * keys.length)]];
          clean = false;
        } else {
          // Lean into the next stick. A practiced player can start
          // reaching before turning finishes, then curl+lift+swing.
          if (i % 4 >= 2 || i === 4) {
            if (stage === 1) chord.push(actionKey(d, 'stick', 1));
            if (stage === 3 && S.tip.y < 0.3) chord.push(actionKey(d, 'stick', -1));
            if (stage === 5) chord.push(actionKey(d, 'boom', 1), actionKey(d, 'swing', 1));
            if (stage === 6) chord.push(actionKey(d, 'swing', 1));
          }
          if (i >= 4 && rng() < 0.46)
            chord = chord.map((code) => names.find((n) => actionFor(d, n)?.code === code) ?? code);
        }
        if (i === 2 || i === 3 || (i > 7 && rng() < 0.27)) chord.push('Shift');
        game.input({ keys: chord });
      }
    }
    game.tick();
    if (S.pilot === 'pro')
      max = Math.max(max, Object.values(S.joints).filter((j) => Math.abs(j.v) > 0.005).length);
    assert.ok(!S.xray, 'No early reveal');
    assert.ok(S.B.load >= 0 && S.B.load <= S.capacity + 0.00001);
  }
  assert.ok(
    S.done && S.finishedAt < 240,
    'Stalled ' +
      JSON.stringify({
        i,
        pilot,
        pattern,
        seed,
        stage,
        seconds: S.t,
        mode: S.drive.mode,
        currentPattern: S.drive.pattern,
        hint: S.hint,
        block: S.arm.block,
        angles: angles(S.arm),
        load: S.B.load,
        truck: S.truckLoad,
        spill: S.spill,
        seq,
      }),
  );
  assert.ok(S.truckLoad >= S.capacity - 0.0001, 'A full scoop must arrive in the truck');
  assert.ok(S.spill < 0.0001, 'A spill should not count toward truck fill');
  return { max, seconds: S.finishedAt, count, clean };
}
// Pin the input streams for the difficult handovers so later changes in
// one randomly timed run cannot shift them out of the following suite.
const handovers = [
  [306, 1237885032], // loaded Junior pull at the wrist stop
  [551, 92583303], // open Pro carry after a long Junior reach
  [552, 3873535557], // lifting and pulling near the pitch threshold
  [682, 2287067239], // reach completes before the swing to the cone
  [849, 3338116554], // lifting the heel toward the rail
];
for (const [i, seed] of handovers) run(i, mkrng(seed));
console.log(handovers.length, 'mixed-seat handovers repeated with full deliveries.');
const summary = [];
for (let i = 0; i < N; i++) summary.push(run(i));
assert.ok(
  summary.some((s) => s.max === 3),
  'Three overlapping joints should be possible in Pro',
);
console.log(
  N,
  'full deliveries,',
  summary.reduce((a, b) => a + b.count, 0),
  'mode/pattern changes. Slowest',
  Math.max(...summary.map((s) => s.seconds)).toFixed(1),
  's.',
);

// Give someone looking down at a keyboard time to find the next
// letter. An idle pause with the bucket loaded must not lose the soil.
function unhurried(pilot, pattern, rain, delay) {
  const { s, p, release } = ticket('meet', { pilot, pattern, rain, seed: 142 });
  const read = () => {
    if (s.done) return '';
    const html = instructionHTML(s.hint);
    const text = html
      .replace(/<[^>]+>/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
    assert.ok(text.split(' ').length <= 8, text);
    const caps = [...html.matchAll(/<kbd[^>]*>([^<>]+)<\/kbd>/g)];
    assert.equal(caps.length, 1, text);
    return text.startsWith('Release') ? '' : caps[0][1];
  };
  let held = '';
  while (!s.done && s.t < 240) {
    const next = read();
    if (held !== next) {
      held = '';
      if (next) {
        p.press('', delay * 60);
        if (next !== read()) continue;
        held = next;
      }
    }
    p.press(held, 24);
  }
  release();
  const label = [pilot, pattern, rain, delay, s.t, s.spill, s.hint?.code].join(' ');
  assert.ok(s.done?.ok && s.finishedAt < 240, label);
  assert.ok(!s.spill && s.truckLoad + 0.0001 >= s.capacity, label);
  return s.finishedAt;
}
for (const pilot of ['pro', 'junior']) {
  const times = [];
  for (const pattern of pilot === 'pro' ? ['ISO', 'SAE'] : ['ISO'])
    for (const rain of [false, true])
      for (const delay of [2, 4, 8, 12]) times.push(unhurried(pilot, pattern, rain, delay));
  console.log(
    pilot,
    times.length,
    'deliveries with 2–12 s per key. Longest',
    Math.max(...times).toFixed(2),
    's',
  );
}
