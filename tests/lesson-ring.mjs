// Inspect the arcs actually drawn on the overlay, including the expanding
// check mark. Projected tooth centers alone miss clipping by the live keys.
import assert from 'node:assert/strict';
import { browserTest } from './seat-browser.mjs';
import { ticket, follow } from './work-player.mjs';
import { replayKeys } from './replay-keys.mjs';

await browserTest(async (env) => {
  const { page, open } = env;
  await open('?qa&batch&level=meet&seed=142');
  await page.evaluate(() => {
    const { arc } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.arc = function (x, y, r, a, b, ...args) {
      if (
        this.canvas.id === 'display' &&
        x === 0 &&
        y === 0 &&
        r > 15 &&
        a === 0 &&
        b > 6.28 &&
        window.rings
      ) {
        const matrix = this.getTransform();
        const ratio = this.canvas.getBoundingClientRect().height / this.canvas.height;
        const panel = document.querySelector('#hands');
        const rect = panel.getBoundingClientRect();
        const hint = document.querySelector('#next-key');
        if (
          !panel.checkVisibility() ||
          !hint.checkVisibility() ||
          panel.querySelectorAll('.keygroup kbd').length !== 8 ||
          [...panel.querySelectorAll('.keygroup kbd')].some(
            (k) =>
              !k.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ||
              !k.textContent ||
              getComputedStyle(k).color === 'rgba(0, 0, 0, 0)',
          )
        )
          throw Error('Incomplete live legend');
        // The ticks extend 3px past the circle, plus a 3px half stroke.
        const radius = (r + 6.1) * matrix.d * ratio;
        const cx = matrix.e * ratio,
          cy = matrix.f * ratio;
        if (cx + radius >= rect.left && cx - radius <= rect.right) {
          const gap = rect.top - cy - radius;
          if (gap < 0) throw Error('Clipped ring ' + JSON.stringify({ cx, cy, radius, rect, gap }));
          window.rings.closest = Math.min(window.rings.closest, gap);
        }
        window.rings.count++;
        window.rings.stages[__state().lesson.stage] = true;
      }
      return arc.call(this, x, y, r, a, b, ...args);
    };
  });
  for (const [width, height] of [
    [1280, 800],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const pilot of ['pro', 'junior']) {
      await page.evaluate((pilot) => {
        window.rings = null;
        __batch(() => __level('meet', { pilot, cam: 'cab', seed: 142 }));
        window.rings = { count: 0, closest: Infinity, stages: {} };
        __advance(0, true);
      }, pilot);
      const r = ticket('meet', { pilot, seed: 142 });
      follow(r);
      assert.ok(r.s.done?.ok);
      const sample = {
        ...env,
        advance: async (t) =>
          page.evaluate((t) => {
            for (let frames = Math.round(t * 60); frames > 0; frames -= 6)
              __advance(Math.min(6, frames) / 60, true);
          }, t),
      };
      await replayKeys(sample, r.p);
      const summary = await page.evaluate(() => ({ ...window.rings, delivered: __state().done?.ok }));
      assert.ok(
        summary.delivered && summary.count > 100 && Object.keys(summary.stages).length >= 8,
        JSON.stringify(summary),
      );
      assert.ok(Number.isFinite(summary.closest));
      if (pilot === 'pro' && width === 1280)
        assert.ok(summary.closest < 12, 'Exercise a low ring near the panel with the moving camera');
      console.log(
        width + 'x' + height,
        pilot,
        summary.count,
        'rings, smallest gap',
        summary.closest.toFixed(1),
        'CSS px',
      );
    }
  }
});
