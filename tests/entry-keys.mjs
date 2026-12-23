// Open the normal HTTP entry, or an actual unzipped copy in a fresh,
// offline profile. Exercise the first two instructions on the real clock.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { browserTest } from './seat-browser.mjs';

const path = process.argv[2];
if (path) assert.ok(readFileSync(path).equals(readFileSync('web/index.html')), 'ZIP content changed');
for (const [pilot, size] of [
  ['pro', '1280x800'],
  ['junior', '1440x900'],
]) {
  await browserTest(
    async ({ page, open, errors }) => {
      await open('');
      assert.deepEqual(
        await page.evaluate(() => [navigator.onLine, __state().mode, typeof window.__advance]),
        [!path, 'title', 'undefined'],
      );
      if (pilot === 'junior') await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.waitForFunction(
        () =>
          __state().mode === 'play' &&
          __tris > 1000 &&
          document.querySelector('#next-key kbd')?.checkVisibility(),
      );
      const first = await page.evaluate(() => {
        const s = __state();
        return [s.pilot, s.base.id, s.cam, document.querySelector('#next-key kbd').innerText.trim(), s.tip.y];
      });
      assert.deepEqual(first.slice(0, 4), [pilot, 'meet', 'cab', 'I']);
      assert.equal(await page.locator('#hands kbd:visible').count(), 8);
      // Junior arrows also steer swing. The matching Pro keys are J/L.
      const next = pilot === 'junior' ? '→' : 'D';
      await page.keyboard.down('ArrowUp');
      await page.waitForFunction(
        ([y, cap]) =>
          __state().tip.y > y + 0.1 && document.querySelector('#next-key kbd').innerText.trim() === cap,
        [first[4], next],
        { timeout: 15000 },
      );
      await page.keyboard.up('ArrowUp');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => __state().mode), 'pause');
      console.log(
        path ? 'Extracted offline' : 'Normal HTTP',
        pilot,
        size,
        'real-time ↑ lift reached ' + next + ', paused.',
        errors.length,
        'errors',
      );
    },
    { local: !!path, url: path ? pathToFileURL(path).href : undefined, size },
  );
}
