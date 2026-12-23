// Start on the shipping menu. Before the result appears, this player can
// only see the printed label on the next-key prompt. It has no access to
// pose, targets, timer, bucket load, task index, guide logic or seed.
import { browserTest } from './seat-browser.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const name = (k) =>
  ({ '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight', Space: 'Space' })[k] ??
  k.toLowerCase();
export async function firstLoad(page, { sample = 12, read = 25, capture } = {}) {
  let held = '',
    frames = 0;
  const route = [];
  // QA steps use exactly the live simulation tick. Updating the DOM
  // without drawing the street between reads keeps the shared GPU free.
  const look = async (n) => {
    frames += n;
    return await page.evaluate((n) => {
      __advance(n / 60, 'hud');
      const result = document.querySelector('#overlay.result');
      if (result && result.innerText.trim()) return { done: true };
      const prompt = document.getElementById('next-key');
      const cap = prompt?.querySelector('kbd');
      if (!cap || !cap.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return {};
      const r = cap.getBoundingClientRect();
      return {
        key: cap.innerText.trim(),
        release: prompt.classList.contains('release'),
        text: prompt.innerText.trim().replace(/\s+/g, ' '),
        inFrame:
          r.width > 0 &&
          r.height > 0 &&
          r.left > 0 &&
          r.top > 0 &&
          r.right < innerWidth &&
          r.bottom < innerHeight,
      };
    }, n);
  };
  let cue = await look(0);
  while (!cue.done && frames < 240 * 60) {
    if (cue.key) {
      assert.ok(cue.inFrame, 'Next key not on screen');
      assert.ok(cue.text.split(/\s+/g).length <= 8, 'Too many words on one instruction ' + cue.text);
    }
    const next = cue.key && !cue.release ? name(cue.key) : '';
    const changed = next !== held;
    if (changed) {
      if (held) await page.keyboard.up(held);
      held = '';
      if (next) {
        const fresh = await look(read);
        if (fresh.done || fresh.release || fresh.key !== cue.key) {
          cue = fresh;
          continue;
        }
        await page.keyboard.down(next);
        held = next;
        route.push({ key: cue.key, prompt: cue.text, at: +(frames / 60).toFixed(2) });
      }
    }
    cue = await look(sample);
    if (changed && held && capture) await capture(route.length, held, route.at(-1));
  }
  if (held) await page.keyboard.up(held);
  assert.ok(cue.done, 'First truck load never reached results. Prompts ' + JSON.stringify(route));
  const result = await page.evaluate(() => {
    const s = __state();
    return {
      pilot: s.pilot,
      pattern: s.pattern,
      job: s.base.id,
      loaded: s.truckLoad / s.capacity,
      seconds: +s.finishedAt.toFixed(3),
      stars: s.stars,
      spill: s.spill,
    };
  });
  assert.equal(result.job, 'meet');
  assert.ok(result.loaded >= 0.9999, 'Full load required');
  assert.ok(result.seconds > 0 && result.seconds < 240);
  return { ...result, route, resultsScreen: +(frames / 60).toFixed(3) };
}
export async function lessonTest({ page, open, snap, advance }) {
  const results = [];
  for (const pilot of ['pro', 'junior']) {
    await open('?qa&batch&menu&seed=142');
    if (pilot === 'junior') await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    const result = await firstLoad(page, {
      read: 30,
      sample: 12,
      capture: process.env.CAPTURE
        ? async (n, k) => {
            if (![1, 3, 4, 6, 8, 9].includes(n)) return;
            await advance(0, true);
            await snap(pilot + '-' + n + '-' + k);
          }
        : null,
    });
    assert.equal(result.pilot, pilot);
    assert.equal(result.route[0].key, 'I');
    console.log(JSON.stringify(result));
    results.push(result);
  }
  return results;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await browserTest(lessonTest);
