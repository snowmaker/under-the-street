// Replay a sequence through the page keyboard. Trace frames describe holds,
// including idle frames. These tests do not write to the DOM or game.
import { codeOf } from '../src/controls.js';
import assert from 'node:assert/strict';
export async function replayKeys(env, trace, options = {}) {
  const { page, advance, snap } = env;
  const steps = trace.track || trace;
  const keyboard = page.keyboard;
  const toPlaywright = (code) => (code === 'Shift' ? 'ShiftLeft' : code);
  let held = [];
  async function chord(next) {
    for (const code of held) if (!next.includes(code)) await keyboard.up(toPlaywright(code));
    for (const code of next) if (!held.includes(code)) await keyboard.down(toPlaywright(code));
    held = next;
  }
  const events = [...(options.captures || [])].sort((a, b) => a[0] - b[0]);
  let frames = 0;
  for (let i = 0; i < steps.length; i++) {
    const { chord: keys, frames: n } = steps[i];
    const next = keys ? keys.split('+').map(codeOf) : [];
    await chord(next);
    let end = frames + n;
    while (events.length && events[0][0] <= end) {
      const [at, id] = events.shift();
      await advance((at - frames) / 60, true);
      await snap(id);
      await advance(0, false);
      frames = at;
    }
    await advance((end - frames) / 60, options.hud ? 'hud' : false);
    frames = end;
    if (options.observe) await options.observe(i, steps[i]);
  }
  await chord([]);
  await advance(0, 'hud');
  return frames;
}
export const liveReport = () => {
  const s = __state();
  return {
    level: s.base.id,
    seed: s.seed,
    done: !!s.done,
    mode: s.mode,
    grade: s.acc,
    clock: s.clock,
    stars: s.stars,
    moved: s.moved,
    load: s.truckLoad,
    spill: s.spill,
    coverage: s.progress,
    contacts: [s.cracks, s.scrapes, s.touches],
    t: s.t,
    at: s.finishedAt,
    pass: s.ready,
    caves: s.caves || 0,
    tool: s.tool,
    lastHit: s.impact,
    clues: s.journal.map((j) => j.card),
    pilot: s.pilot,
    pattern: s.pattern,
    keys: Object.keys(s.drive.keys),
  };
};
export async function assertTrace(env, ref, options = {}) {
  const { s, p } = ref;
  await replayKeys(env, p.track, options);
  const browser = await env.page.evaluate(liveReport);
  try {
    assert.equal(browser.level, s.base.id);
    assert.equal(browser.seed, s.seed);
    assert.equal(browser.pilot, s.pilot);
    assert.equal(browser.pattern, s.pattern);
    assert.ok(browser.done && s.done, 'Route must clear the order');
    assert.ok(
      Math.abs(browser.at - (options.elapsed || 0) - s.finishedAt) < 0.02,
      'Door-to-door completion time',
    );
    assert.ok(Math.abs(browser.grade - s.acc) < 0.0001, 'Grade fraction');
    assert.equal(browser.stars, s.stars);
    assert.ok(Math.abs(browser.load - s.truckLoad) < 0.0001, 'Delivered load');
    assert.equal(browser.caves, s.caves || 0, 'Slumps');
    assert.deepEqual(browser.contacts, [s.cracks, s.scrapes, s.touches], 'Contact ledger');
    assert.equal(browser.keys.length, 0, 'No stuck keys');
  } catch (e) {
    console.error({
      expected: {
        id: s.base.id,
        seed: s.seed,
        elapsed: s.t,
        pilot: s.pilot,
        grade: s.acc,
        score: s.stars,
        at: s.finishedAt,
      },
      browser,
    });
    throw e;
  }
  return browser;
}
