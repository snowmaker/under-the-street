import { ticket, follow } from './work-player.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { EVENTS, watch, podium } from '../src/rodeo-events.js';
import { TIRE, BALL, RIM, WIRE } from '../src/rodeo.js';
import { recordBook, nextJob } from '../src/records.js';
import { actionKey } from '../src/controls.js';
import { angles } from '../src/machine.js';

// Follow the same HUD prompts as a first attempt. No direct props,
// timers, flags or joint angles are used to drive the rig.
export function playHeat(id, opts = {}, schedule = {}) {
  const run = ticket(id, opts);
  const { s, p } = run,
    r = s.rodeo;
  const read = schedule.read ?? 20,
    sample = schedule.sample ?? 9;
  if (schedule.wait) {
    p.press(s.hint.code, 3);
    p.press('', schedule.wait * 60);
  }
  follow(run, { read, sample, max: (id === 'tires' ? 86 : 32) + (schedule.wait || 0) });
  run.release();
  assert.ok(
    s.done?.ok,
    id +
      ' ' +
      s.pilot +
      ' ' +
      JSON.stringify([s.hint, r.result, r.time, r.score, read, sample, s.scene.rain]),
  );
  assert.equal(s.stars, podium(s.base, r.time));
  assert.equal(s.B.load, 0);
  assert.equal(s.moved, 0);
  assert.equal(r.score, r.goal);
  assert.equal(s.progress, 1);
  assert.equal(r.time, r.ticks * (1 / 60) + 3 * r.misses);
  if (r.id === 'dunk') {
    assert.ok(r.release.y > r.goalpost.y + BALL);
    assert.ok(r.ball.swish > r.ball.fall);
    assert.ok(r.centerError <= RIM - BALL - WIRE + 0.006);
    assert.ok(!r.held);
    assert.ok(r.ball.vy < 0);
  } else if (r.id === 'tires') {
    assert.equal(r.misses, 0);
    let prev = Infinity;
    r.tires.forEach((q, i) => {
      assert.equal(q.stage, 'stacked');
      assert.ok(q.threaded);
      assert.ok(Math.hypot(q.x - r.goalpost.x, q.z - r.goalpost.z) + TIRE.post <= TIRE.inner + 1e-5);
      assert.equal(q.y, TIRE.base + TIRE.thickness * (i + 0.5));
      assert.ok(i === 0 || q.landed > prev + 0.5);
      prev = q.landed;
    });
  } else {
    assert.deepEqual(
      r.pins.map((q) => q.hit),
      [false, true, false],
    );
    assert.ok(r.pins[1].lean > 0 && r.pins[1].y < r.goalpost.y - 0.5);
  }
  return run;
}

function failures(pilot) {
  const opt = { seed: 9, pilot };
  const { s, p } = ticket('dunk', opt);
  const before = angles(s.arm);
  p.press('Shift+V', 110);
  p.press('', 105);
  assert.equal(s.rodeo.live, false);
  assert.equal(s.rodeo.time, 0);
  for (const [axis, value] of Object.entries(before)) assert.ok(Math.abs(s.joints[axis].a - value) < 1e-12);
  p.press(actionKey(s.drive, 'bucket', 1), 138);
  assert.equal(s.done?.ok, false);
  assert.equal(s.stars, 0);
  assert.equal(nextJob(s).id, 'dunk');
  const time = s.rodeo.time;
  p.press('', 122);
  assert.equal(s.rodeo.time, time);
  assert.ok(s.rodeo.ball.bounces);
  const foul = ticket('pins', opt);
  foul.p.press('W', 115);
  assert.equal(foul.s.done?.ok, false);
  assert.equal(foul.s.stars, 0);
  assert.ok(foul.s.rodeo.pins.some((q) => q.hit && !q.target));
  const dropped = ticket('tires', opt);
  const cmd = (axis, v) => actionKey(dropped.s.drive, axis, v);
  const press = dropped.p.press;
  press(cmd('bucket', -1), 45);
  press('', 45);
  assert.ok(dropped.s.rodeo.held);
  press(cmd('boom', 1), 86);
  press('', 30);
  press(cmd('bucket', 1), 121);
  press('', 127);
  assert.ok(!dropped.s.done);
  assert.equal(dropped.s.rodeo.score, 0);
  assert.equal(dropped.s.rodeo.misses, 1);
  assert.equal(dropped.s.rodeo.tires[0].stage, 'rack');
  assert.equal(dropped.s.rodeo.time, dropped.s.rodeo.ticks * (1 / 60) + 3);
  return s;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let past;
  const store = { setItem: (_, v) => (past = v), getItem: () => past };
  const book = recordBook(store);
  assert.equal(watch(60 - 1 / 60), '0:59.98');
  assert.equal(watch(7.294), '0:07.29');
  const counters = { gold: 0, silver: 0, bronze: 0 };
  const samples = process.env.EXTENDED ? [4, 6, 8, 9, 10, 11, 12, 14, 16, 17] : [6, 9, 12];
  for (const pilot of ['pro', 'junior']) {
    const bad = failures(pilot);
    const before = JSON.stringify(book.heats);
    book.complete(bad);
    assert.equal(JSON.stringify(book.heats), before);
    for (const event of EVENTS) {
      let min = Infinity,
        max = 0;
      for (const rain of [true, false])
        for (const read of [10, 23, 32])
          for (const sample of samples) {
            const opts = { seed: 134 + sample * read, pilot, pattern: read % 2 ? 'SAE' : 'ISO', rain };
            const { s } = playHeat(event.id, opts, { read, sample });
            assert.equal(nextJob(s).id, EVENTS[event.heat % 3].id);
            book.complete(s);
            const r = s.rodeo;
            assert.ok(book.heats[event.id] <= r.time);
            min = Math.min(min, r.time);
            max = Math.max(max, r.time);
            counters[r.trophy.toLowerCase()]++;
          }
      const fast = book.heats[event.id];
      const slow = playHeat(event.id, { seed: 731, pilot }, { wait: event.silver + 3 });
      assert.equal(slow.s.rodeo.trophy, 'Bronze');
      book.complete(slow.s);
      assert.equal(book.heats[event.id], fast);
      assert.deepEqual(recordBook(store).heats, book.heats);
      assert.ok(min <= event.gold, event.name + ' should permit gold in both seats');
      console.log(pilot, event.name, watch(min), 'to', watch(max), 'and slow bronze');
    }
  }
  assert.ok(!book.best.dunk && !book.best.tires && !book.best.pins);
  assert.ok(!book.best.feel);
  console.log('Successful heats', counters, 'three negative controls per seat, records persisted');
}
