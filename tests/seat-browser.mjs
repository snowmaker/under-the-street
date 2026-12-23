// All entry points using this helper run through scripts/one-browser.sh.
import { launchBrowser } from './browser-launch.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const buildUrl = 'http://127.0.0.1:8793/index.html';
export const viewport = (s) => {
  const [width, height] = s.split('x').map(Number);
  return { width, height };
};
export async function browserTest(task, options = {}) {
  const browser = await launchBrowser();
  const out = options.out ?? process.env.OUT ?? 'shots/seat';
  const local = options.local ?? !!process.env.LOCAL;
  const url = options.url ?? (local ? pathToFileURL(resolve('web/index.html')).href : buildUrl);
  const touch = options.touch ?? !!process.env.TOUCH;
  const size = options.size ?? process.env.SIZE ?? '1280x800';
  const errors = [],
    warnings = [];
  mkdirSync(out, { recursive: true });
  try {
    const ctx = await browser.newContext({
      viewport: viewport(size),
      hasTouch: touch,
      isMobile: touch,
      offline: local,
      deviceScaleFactor: Number(process.env.DPR ?? 1),
      reducedMotion: process.env.REDUCE ? 'reduce' : 'no-preference',
    });
    ctx.on('request', (r) => {
      if (
        !r.url().startsWith('data:') &&
        !r.url().startsWith('blob:') &&
        (!r.isNavigationRequest() || r.url().split('?')[0] !== url)
      )
        errors.push('Unexpected request ' + r.url());
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => {
      errors.push(e.stack || e.message);
      console.error(e);
    });
    page.on('console', (m) => {
      if (m.type() === 'error' || /context lost/i.test(m.text())) {
        errors.push(m.text());
        console.error(m.text());
      }
      if (m.type() === 'warning') warnings.push(m.text());
    });
    page.on('websocket', (s) => errors.push('Socket ' + s.url()));
    page.on('crash', () => errors.push('Page crashed'));
    const open = async (params = '?qa&batch&level=meet') => {
      await page.goto(url + params);
      assert.ok(await page.evaluate(() => !!window.__state), 'The standalone build failed to start');
    };
    const snap = async (id, quality = 94) => {
      const path = join(out, id + '.jpg');
      // Software compositing can show an older 2D guide over a newer
      // WebGL frame when skipping many seconds between keys. Present both
      // surfaces before copying the paused QA frame. Leave live play alone.
      await page.evaluate(async () => {
        if (!window.__advance) return;
        const ui = document.querySelector('#display');
        if (ui && !ui.hidden) ui.getContext('2d').getImageData(0, 0, 1, 1);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.screenshot({ path, quality, timeout: 90000 });
      return path;
    };
    const advance = async (t, show = false) => page.evaluate(([dt, p]) => window.__advance(dt, p), [t, show]);
    const hold = async (keys, t, show = false, release = true) => {
      const codes = Array.isArray(keys) ? keys : keys ? keys.split('+') : [];
      for (const code of codes) await page.keyboard.down(code);
      await advance(t, show);
      if (release) for (const code of codes.reverse()) await page.keyboard.up(code);
    };
    const info = async () =>
      page.evaluate(() => {
        const s = __state(),
          p = s.tip;
        return {
          level: s.base.id,
          seed: s.seed,
          pilot: s.pilot,
          mode: s.mode,
          cam: s.cam,
          time: +s.t.toFixed(3),
          tris: __tris,
          calls: __calls,
          pose: p && [p.x, p.y, p.z, p.angle].map((v) => +v.toFixed(2)),
          pixel: p && __screen(p.x, p.y, p.z),
          load: s.B.load,
          truck: s.truckLoad,
          hint: s.hint?.text,
          progress: s.progress,
          stars: s.stars,
        };
      });
    const result = await task({ page, ctx, out, open, snap, advance, hold, info, errors, warnings });
    assert.deepEqual(errors, [], 'Unexpected browser error or request');
    return result;
  } finally {
    await browser.close();
  }
}
