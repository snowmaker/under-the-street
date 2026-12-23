import { browserTest } from './seat-browser.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export async function touchLesson({ page, ctx, open, advance, snap }) {
  const client = await ctx.newCDPSession(page);
  const touch = async (p) => {
    await client.send('Input.dispatchTouchEvent', {
      type: p ? 'touchStart' : 'touchEnd',
      touchPoints: p ? [{ id: 8, x: p.x, y: p.y }] : [],
    });
  };
  for (const pilot of ['pro', 'junior']) {
    await open('?qa&batch&menu');
    if (pilot === 'junior') await page.tap('[data-action=select-junior]');
    await page.tap('[data-action=dispatch]');
    await advance(0, 'hud');
    let held,
      sequence = [];
    for (let i = 0; i < 185; i++) {
      const p = await page.evaluate(
        ({ pilot }) => {
          const cap = document.querySelector('#next-key kbd');
          if (!cap?.checkVisibility()) return {};
          const key = cap.textContent.trim();
          const hands = ['ADWS', ['J', 'L', 'K', 'I']];
          const left = hands[0].includes(key);
          const direction = hands[left ? 0 : 1].indexOf(key);
          const pad =
            pilot === 'junior' ? cap : document.querySelector('[data-joystick="' + (left ? 0 : 1) + '"]');
          const b = pad.getBoundingClientRect();
          return {
            key,
            x: b.left + b.width * (0.5 + (pilot === 'junior' ? 0 : [-0.39, 0.39, 0, 0][direction])),
            y: b.top + b.height * (0.5 + (pilot === 'junior' ? 0 : [0, 0, -0.39, 0.39][direction])),
          };
        },
        { pilot },
      );
      if (p.key !== held) {
        if (held) await touch();
        held = p.key;
        if (held) {
          sequence.push(held);
          await touch(p);
          if (process.env.CAPTURE && sequence.length === 4) {
            await advance(0.38, true);
            await snap(pilot + '-touch');
            await advance(0, false);
          }
        }
      }
      await advance(0.25, 'hud');
      if (!held && (await page.locator('#overlay.result').count())) break;
    }
    const result = await page.evaluate(() => {
      const s = __state();
      return { mode: s.mode, pilot: s.pilot, ratio: s.truckLoad / s.capacity, spill: s.spill, t: s.t };
    });
    assert.equal(result.mode, 'result', JSON.stringify({ sequence, result }));
    assert.equal(result.pilot, pilot);
    assert.ok(result.ratio >= 0.9999 && result.spill < 0.00001);
    console.log(pilot, 'touch', sequence.join(' '), result.t.toFixed(2), 's to report');
    await page.tap('[data-action=free]');
    assert.equal(await page.evaluate(() => __state().base.id), 'free');
  }
  await client.detach();
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await browserTest(touchLesson, { touch: true, size: '1280x800' });
