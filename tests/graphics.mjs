import { laptops } from './mac-sizes.mjs';
// Force one lost context using the WebGL test extension. Also run with
// WebGL unavailable from first load, with normal DOM, canvas and audio.
import assert from 'node:assert/strict';
import { launchBrowser } from './browser-launch.mjs';
import { mkdirSync } from 'node:fs';
const dir = process.env.OUT || 'shots/graphics';
mkdirSync(dir, { recursive: true });
const url = 'http://127.0.0.1:8793/index.html';
const browser = await launchBrowser();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('request', (r) => {
    if (!r.isNavigationRequest() && !/^(blob|data):/.test(r.url())) errors.push(r.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.setDefaultTimeout(60000);
  const shot = (name) =>
    page.screenshot({ path: dir + '/' + name + '.jpg', quality: 92, animations: 'disabled' });
  const press = (key) => page.locator('#overlay button[data-action="' + key + '"]').click();
  const state = () =>
    page.evaluate(() => {
      const { seed, t, clock, revision, B, mode, tool } = __state();
      return { seed, t, clock, revision, load: B.load, mode, tool };
    });
  await page.goto(url + '?qa&batch&level=grade&seed=677&weather=rain');
  await page.keyboard.down('k');
  await page.evaluate(() => __advance(0.7, true));
  await page.keyboard.up('k');
  const before = await state();
  assert(before.revision > 3 && before.load > 1.7);
  await shot('before');
  await page.evaluate(() => {
    window.gl = document.getElementById('view').getContext('webgl2');
    window.ext = gl.getExtension('WEBGL_lose_context');
    ext.loseContext();
  });
  await page.locator('#restore').waitFor({ state: 'visible' });
  assert.equal((await state()).mode, 'pause');
  await page.keyboard.press('Escape');
  await page.evaluate(() => __advance(6, false));
  await shot('lost');
  await page.evaluate(() => ext.restoreContext());
  await page.locator('#restore').waitFor({ state: 'hidden' });
  await page.evaluate(() => __advance(0));
  assert.deepEqual(await state(), { ...before, mode: 'pause' });
  await press('resume');
  assert.deepEqual(await state(), before);
  const stats = await page.evaluate(() => [__tris, gl.isContextLost(), gl.getError()]);
  assert(stats[0] > 10000 && !stats[1] && !stats[2], stats.join(' '));
  await shot('restored');
  await page.evaluate(() => __advance(0.5, true));
  assert((await state()).clock > before.clock);
  console.log('Graphics recovered on the same street', { ...before, tris: stats[0] });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    const fn = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args) {
      return args[0] === 'webgl2' && !window.permitWebGL ? null : fn.apply(this, args);
    };
  });
  await page.goto(url);
  assert.equal((await state()).mode, 'title');
  await press('dispatch');
  await page.locator('.graphicError').waitFor();
  assert.equal((await state()).mode, 'unsupported');
  // The fallback uses the same dialog and fixed actions as an ordinary
  // order. Both the reader and retry must work before any renderer exists.
  for (const [width, height] of laptops) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const result = await page.evaluate(() => {
      const panel = document.querySelector('.graphicError');
      const page = panel.querySelector('.bodyPaper');
      const buttons = [...panel.querySelectorAll('button')].map((b) => {
        const r = b.getBoundingClientRect();
        return (
          r.x >= 0 &&
          r.right <= innerWidth &&
          r.y >= 0 &&
          r.bottom <= innerHeight &&
          r.height >= 44 &&
          b.scrollWidth <= b.clientWidth + 1 &&
          b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        );
      });
      return {
        buttons,
        rail: !!panel.querySelector('.paperRail i'),
        fits: page.scrollWidth <= page.clientWidth + 1 && page.scrollHeight <= page.clientHeight + 2,
      };
    });
    if ([1280, 1728].includes(width)) await shot('fallback-' + width);
    assert.deepEqual(
      result,
      { buttons: [true, true, true], rail: true, fits: true },
      'Fallback at ' + width + 'x' + height + ' ' + JSON.stringify(result),
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await press('journal');
  assert.equal((await state()).mode, 'journal');
  await press('closeBook');
  await press('retryGraphics');
  await page.locator('.graphicError').waitFor();
  assert.equal((await state()).mode, 'unsupported');
  await press('title');
  assert.equal((await state()).mode, 'title');
  await press('dispatch');
  await page.locator('.graphicError').waitFor();
  const failedSeed = (await state()).seed;
  await page.evaluate(() => {
    window.permitWebGL = true;
  });
  await press('retryGraphics');
  await page.waitForFunction(() => __state().mode === 'intro' && __tris > 0);
  assert.equal((await state()).seed, failedSeed);
  await press('start');
  assert.equal((await state()).mode, 'play');
  await shot('retried');
  assert.deepEqual(errors, []);
  console.log(
    'Four no-WebGL sizes. Journal, failed retry, title and successful retry on the same ticket passed.',
  );
} finally {
  await browser.close();
}
