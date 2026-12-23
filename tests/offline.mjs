// Put the release in an empty folder that has no project assets beside it.
// Verify the published console example as well as the regular front door.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser } from './browser-launch.mjs';
import { soundNames } from '../src/foley.js';

const dir = process.env.OUT || 'shots/offline';
mkdirSync(dir, { recursive: true });
const folder = mkdtempSync(join(tmpdir(), 'under the street '));
let browser;
try {
  assert.deepEqual(readdirSync('web'), ['index.html']);
  const path = join(folder, 'index.html');
  copyFileSync('web/index.html', path);
  const size = statSync(path).size;
  assert(size <= 15_000_000);
  const file = pathToFileURL(path).href;
  browser = await launchBrowser();
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 800 } });
  const errors = [];
  context.on('request', (req) => {
    const url = req.url();
    if (!/^(data|blob):/.test(url) && url.split('?')[0] !== file) errors.push('Requested ' + url);
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  page.on('websocket', (s) => errors.push(s.url()));
  await page.goto(file);
  assert.deepEqual(await page.evaluate(() => [navigator.onLine, __state().mode]), [false, 'title']);
  await page.keyboard.press('b');
  await page.locator('article:visible').waitFor();
  assert.equal(await page.evaluate(() => __state().mode), 'journal');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => __state().mode), 'title');
  await page.goto(file + '?qa&audio&level=feel&seed=142');
  await page.waitForFunction((n) => __audioStatus().ready === n, soundNames.length);
  const sample = await page.evaluate(() => {
    __level('feel', { seed: 86, rain: false, cam: 'cab' });
    const camera = __state().cam;
    __sim(50 / 60, 'K');
    __sim(1.5, '');
    __sim(3, 'Shift+D', (state) => !state.done);
    const { stars, touches, fines } = __state();
    __setCam('xray');
    return {
      stars,
      touches,
      fines,
      camera,
      cut: __state().cam,
      mode: __state().mode,
      cams: __cams.map((c) => c.name),
      audio: __audioStatus().ready,
      tris: __tris,
      fps: __fps,
    };
  });
  assert.deepEqual(
    [sample.stars, sample.touches, sample.fines, sample.camera, sample.cut, sample.mode],
    [3, 1, 0, 'cab', 'xray', 'xray'],
  );
  assert(sample.tris > 1000 && Number.isFinite(sample.fps));
  for (const name of ['cab', 'chase', 'xray', 'split-hero']) assert.ok(sample.cams.includes(name));
  await page.screenshot({ path: join(dir, 'offline-section.jpg'), quality: 92 });
  const point = await page.evaluate(() => {
    __setCam({ pos: [25, 10, 16], look: [26, 0, 0], fov: 65 });
    let calls = 0;
    __sim(0.5, {}, (_, t, i) => {
      calls++;
      return i < 5;
    });
    return { calls, ...__screen(26, 0, 0) };
  });
  assert.equal(point.calls, 6);
  const { width, height } = page.viewportSize();
  assert(Math.hypot(point.x - width / 2, point.y - height / 2) < 0.1, JSON.stringify(point));
  assert.deepEqual(readdirSync(folder), ['index.html']);
  assert.deepEqual(errors, []);
  console.log(
    'Offline single file',
    size,
    'bytes. Title, journal, console example, cutaway, custom camera, callback and',
    sample.audio,
    'sounds loaded with no other files or requests.',
  );
} finally {
  await browser?.close();
  rmSync(folder, { recursive: true, force: true });
}
