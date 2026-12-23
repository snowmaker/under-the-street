import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser-launch.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const dir = process.env.OUT || 'shots/front';
const base = 'http://127.0.0.1:8793/index.html';
const root = process.env.LOCAL ? pathToFileURL(resolve('web/index.html')).href : base;
mkdirSync(dir, { recursive: true });
const browser = await launchBrowser();
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
    isMobile: true,
  });
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => {
    errors.push(String(e));
    console.log(e.message);
  });
  page.on('request', (req) => {
    if (!req.isNavigationRequest() && !/^(blob|data):/.test(req.url())) errors.push(req.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const state = () =>
    page.evaluate(() => {
      const { mode, i, t, clock, caves, seed, stars, tool, started, done, B } = __state();
      return { mode, i, t, clock, caves, seed, stars, tool, started, done, B };
    });
  const act = (k) => page.locator('#overlay [data-action="' + k + '"]').tap();
  const shot = (label) =>
    page.screenshot({ path: dir + '/' + label + '.jpg', quality: 90, animations: 'disabled' });
  await page.goto(root);
  assert.equal((await state()).mode, 'title');
  console.log(
    'Title boot',
    await page.evaluate(() => [
      performance.now().toFixed(0) + 'ms',
      __tris,
      document.createElement('video').canPlayType('video/mp4;codecs="avc1.64002A,mp4a.40.2"'),
      document.createElement('video').canPlayType('video/webm;codecs="vp9,opus"'),
    ]),
  );
  const sizes = process.env.SIZES || '1440x810 390x844 844x390';
  const problems = [];
  for (const size of sizes.split(' ')) {
    const [width, height] = size.split('x').map(Number);
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const bounds = await page.evaluate(() => {
      const els = [...document.querySelectorAll('.station,.frontMenu button,.frontSound,#openingTitle')];
      return els.map((e) => {
        const { x, y, width, height } = e.getBoundingClientRect();
        return [
          e.dataset.action || e.id || 'frame',
          Math.floor(x),
          Math.floor(y),
          Math.ceil(width),
          Math.ceil(height),
          e.scrollWidth > e.clientWidth + 1,
        ];
      });
    });
    console.log(size, bounds[0].slice(1).join(' '));
    for (const [k, x, y, w, h, clip] of bounds)
      if (x < 0 || x + w > width + 1 || y < 0 || y + h > height + 1 || clip || h < 35)
        problems.push([size, k, x, y, w, h, clip]);
    if (!process.env.SCAN || process.env.SCAN.split(' ').includes(size)) await shot(size);
  }
  if (process.env.PATHS) {
    await page.setViewportSize({ width: 1024, height: 720 });
    // A quick trip back to the menu must cancel a deferred first load.
    const early = await page.evaluate(() => {
      const press = (k) => document.querySelector('#overlay [data-action="' + k + '"]').click();
      press('orders');
      press('back');
      return [__state().mode, __tris];
    });
    assert.deepEqual(early, ['title', 0]);
    await act('sound');
    assert.equal(await page.locator('body').getAttribute('data-muted'), 'true');
    await act('journal');
    assert.equal((await state()).mode, 'journal');
    if (process.env.INSIDE) await shot('journal');
    await act('closeBook');
    assert.equal((await state()).mode, 'title');
    await act('orders');
    assert.equal((await state()).mode, 'orders');
    await act('back');
    assert.equal((await state()).mode, 'title');
    await act('dispatch');
    assert.equal((await state()).mode, 'intro');
    if (process.env.INSIDE) await shot('briefing');
    await act('start');
    await page.keyboard.press('Escape');
    assert.equal((await state()).mode, 'pause');
    const a = await state();
    await act('orders');
    await act('title');
    const b = await state();
    assert.equal(b.mode, 'title');
    assert.equal(b.t, a.t);
    assert.equal(b.seed, a.seed);
    assert.deepEqual(a.B, b.B);
    assert.equal(a.clock, b.clock);
    assert.ok((await page.locator('.takeJob b').textContent()) === 'Resume shift');
    await act('dispatch');
    assert.equal((await state()).mode, 'play');
    assert.equal((await state()).seed, a.seed);
    await page.keyboard.press('Escape');
    await page.evaluate(() =>
      localStorage.setItem(
        'under-the-street.story.1',
        JSON.stringify({ best: { grade: 3, feel: 2 }, muted: true }),
      ),
    );
    await page.reload();
    assert.equal((await state()).i, 2);
    assert.equal((await state()).mode, 'title');
    assert.ok((await page.locator('.takeJob').textContent()).includes('Chinatown'));
    await shot('continue');
    await page.keyboard.press('Enter');
    assert.equal((await state()).mode, 'intro');
    assert.equal((await state()).i, 2);
    await page.locator('#overlay.preparing').waitFor({ state: 'hidden' });
    assert.ok(await page.evaluate(() => __tris > 1000 && __state().cam === 'operator'));
    await page.goto(root + '?level=feel');
    assert.equal((await state()).mode, 'intro');
    assert.equal((await state()).i, 1);
    await page.locator('#overlay.preparing').waitFor({ state: 'hidden' });
    assert.ok(await page.evaluate(() => __tris > 1000 && __state().cam === 'operator'));
    console.log('Main menu, journal, order selection, hold, resume, saved marks and deep link OK');
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
}
