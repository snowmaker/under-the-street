// Prove the live prompts and aiming marks against the single-file build.
// Use the same keyboard edges that were checked at the simulation boundary.
import assert from 'node:assert/strict';
import { browserTest } from './seat-browser.mjs';
import { replayKeys } from './replay-keys.mjs';
import { potholeTrace } from './pothole-advisor.mjs';
import { atKeys, follow, ticket } from './work-player.mjs';
import { gradeBox } from './keyboard-player.mjs';

await browserTest(async (env) => {
  const { page, open, advance, snap } = env;
  await open('?qa&batch&level=meet&seed=142');
  const start = (level, pilot) =>
    page.evaluate(
      ([level, pilot]) => {
        __batch(() => __level(level, { seed: 142, pilot, cam: 'cab' }));
      },
      [level, pilot],
    );
  const read = () =>
    page.evaluate(() => {
      const n = document.getElementById('next-key');
      const text = Array.from(n.childNodes, (a) => a.textContent)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const panel = document.getElementById('hands');
      if (
        !n.checkVisibility() ||
        !panel.checkVisibility() ||
        n.scrollWidth > n.clientWidth + 1 ||
        text.split(' ').length > 8
      )
        throw Error('Hidden or long instruction ' + text);
      return text;
    });
  await advance(0, true);
  await snap('start');
  await start('pothole', 'junior');
  const jet = potholeTrace('junior');
  await replayKeys(env, jet.p, { captures: jet.captures });
  const found = await read();
  assert.match(found, /lines found.*Press 1 for the excavator/i);
  assert.ok(await page.locator('#implement-1.invited').isVisible());
  assert.equal(await page.locator('#hands .invited').count(), 0);
  console.log(found);
  await page.keyboard.press('1');
  await advance(0.2, true);
  console.log('After handoff', await read());
  await snap('after');
  for (const pilot of ['pro', 'junior']) {
    await start('grade', pilot);
    // Follow the keys from an untouched inlet. After the first truck
    // trip the empty arm is too long for the operator to see the box.
    const back = ticket('grade', { pilot, seed: 142 });
    let swung = false,
      pullAt = 0,
      frame = 0;
    const replay = atKeys(back.g, (s) => {
      frame++;
      if (s.truckLoad < s.capacity - 0.001 || pullAt) return;
      if (s.hint.axis === 'swing') {
        swung = true;
        assert.ok(!s.hint.fine);
      } else if (swung) {
        assert.equal(s.hint.code, 'KeyS', JSON.stringify(s.hint));
        assert.ok(!s.hint.fine);
        pullAt = frame;
      }
    });
    follow(replay, { max: 26, read: 22 });
    assert.ok(pullAt);
    await replayKeys(
      {
        ...env,
        snap: async (id) => {
          assert.equal(await read(), 'Hold S to pull the stick in');
          await snap(id);
        },
      },
      replay.p,
      { captures: [[pullAt + 22, pilot + '-return']] },
    );

    await start('grade', pilot);
    const { s, g } = ticket('grade', { pilot, seed: 142 });
    const captures = [];
    frame = 0;
    const { p } = atKeys(g, (s) => {
      frame++;
      if (!s.finalLoad || s.done) return;
      const h = s.hint;
      if (!captures.length && h.axis === 'boom' && s.drive.keys[h.code] && s.B.load > 0) {
        captures.push([frame, pilot + '-lift']);
      } else if (
        captures.length === 1 &&
        h.axis === 'bucket' &&
        h.sign > 0 &&
        s.drive.keys[h.code] &&
        s.B.load < 0.36 * s.capacity &&
        s.flight > 0.1
      ) {
        captures.push([frame, pilot + '-dump']);
      } else if (captures.length === 2 && !s.B.load && s.flight > 0.1) {
        captures.push([frame, pilot + '-landing']);
      }
    });
    gradeBox(s, p);
    assert.equal(captures.length, 3);
    assert.ok(s.done && !s.spill && !s.B.load && s.truckLoad > 0);
    await replayKeys(
      {
        ...env,
        snap: async (id) => {
          const cue = await read();
          const [playing, waiting, load, flight] = await page.evaluate(() => {
            const s = __state();
            return [!s.done && s.mode === 'play', s.finalLoad, s.B.load, s.flight];
          });
          assert.ok(playing && waiting && (load || flight), cue);
          assert.ok(await page.locator('#grade-meter .submit').isHidden());
          assert.match(cue, /^Box dug\./);
          if (id.endsWith('-dump')) {
            assert.equal(cue, 'Box dug. Hold ' + (pilot === 'pro' ? 'L' : 'E') + ' to dump and finish');
            assert.ok(load && flight && (await page.locator('#next-key kbd.held').isVisible()));
          }
          if (id.endsWith('-landing')) assert.ok(!load && flight && cue.includes('Release'));
          console.log(id, cue);
          await snap(id);
        },
      },
      p,
      { captures },
    );
    await advance(2, 'hud');
    const result = await page.evaluate(() => {
      const s = __state();
      return [s.mode, s.finishedAt, s.lastDump, s.B.load, s.truckLoad, s.stars, s.spill];
    });
    assert.deepEqual(result.slice(0, 4), ['result', s.finishedAt, s.finishedAt, 0]);
    assert.ok(result[4] > s.capacity && result[5] === 3 && result[6] === 0);
    console.log(pilot, result);
  }
});
