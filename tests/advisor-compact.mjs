// The live keys must also remain visible when touch sticks share the screen.
import assert from 'node:assert/strict';
import { browserTest } from './seat-browser.mjs';
import { panels } from './seat-layout.mjs';

await browserTest(
  async ({ page, open, advance, snap }) => {
    const problems = [];
    let screens = 0;
    for (const [width, height] of [
      [390, 844],
      [320, 640],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await open('?qa&batch&menu&seed=142');
      await page.tap('[data-action=select-junior]');
      await page.tap('[data-action=dispatch]');
      for (const [job, tool, keys] of [
        ['meet', 1, 8],
        ['grade', 1, 9],
        ['pothole', 2, 7],
        ['trust', 3, 4],
      ]) {
        if (job !== 'meet')
          await page.evaluate(
            (id) => __batch(() => __level(id, { pilot: 'junior', seed: 142, cam: 'cab' })),
            job,
          );
        if (tool !== 1) await page.tap('#implement-' + tool);
        await advance(0, true);
        const issues = await page.evaluate(panels);
        const active = await page.evaluate(() => {
          const visible = (k) =>
            k.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
            getComputedStyle(k).color !== 'rgba(0, 0, 0, 0)' &&
            k.getBoundingClientRect().top >= 0 &&
            k.getBoundingClientRect().bottom <= innerHeight;
          return [
            __state().tool,
            [...document.querySelectorAll('#hands kbd')].filter(visible).length,
            [...document.querySelectorAll('.thumb')].filter(visible).length,
          ];
        });
        screens++;
        if (issues.length || active[0] !== tool || active[1] !== keys || !active[2])
          problems.push({ width, job, tool, active, issues });
        if (process.env.CAPTURE) await snap(job + '-' + width);
      }
    }
    assert.deepEqual(problems, []);
    console.log('All keycaps visible across', screens, 'compact layouts with touch controls.');
  },
  { touch: true },
);
