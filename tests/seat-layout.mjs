import { browserTest } from './seat-browser.mjs';
import { runOrder } from './work-player.mjs';
import { replayKeys } from './replay-keys.mjs';
import { breakLine } from './strike-player.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { laptops } from './mac-sizes.mjs';
export const dimensions = laptops;
export function panels() {
  const issues = [];
  const mode = document.body.dataset.mode;
  const playing = mode === 'play';
  const selector = playing
    ? '#deck > .pilot-panel, #deck > button, #deck > .touch-surface'
    : mode === 'rodeo'
      ? '.yardNav button,.yard header,.heat,.yardFooter button'
      : mode === 'xray'
        ? '.sectitle,.sectools'
        : '.seatCard,.frontLinks>button,.takeJob,#openingTitle,.frontSound,.locality';
  const items = Array.from(document.querySelectorAll(selector))
    .filter((el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
    .map((el) => {
      const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
      const id = el.id || el.dataset.action || el.className;
      if (
        left < -0.5 ||
        top < -0.5 ||
        right > innerWidth + 0.5 ||
        bottom > innerHeight + 0.5 ||
        height < 3 ||
        width < 3
      )
        issues.push(id + ' off-screen ' + [left, top, right, bottom].map(Math.round).join('/'));
      return { id, left, top, right, bottom };
    });
  const overlap = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
  for (let i = 0; i < items.length; i++)
    for (const b of items.slice(i + 1)) {
      const a = items[i];
      const dx = overlap([a.left, a.right], [b.left, b.right]);
      const dy = overlap([a.top, a.bottom], [b.top, b.bottom]);
      if (dx > 1 && dy > 1) issues.push([a.id, b.id, Math.round(dx) + 'x' + Math.round(dy)].join(' '));
    }
  if (playing) {
    const next = document.getElementById('next-key');
    if (next.hidden) issues.push('No hint');
    const text = next.textContent;
    if (next.scrollWidth > next.clientWidth + 2) issues.push('Clipped prompt ' + text);
    const modeBadge = document.querySelector('#pilot-badge strong');
    if (!modeBadge?.checkVisibility() || !modeBadge.textContent) issues.push('No active pilot badge');
  }
  if (!items.length) issues.push('No visible ' + mode + ' panels');
  return issues;
}
export async function checkPanels(env) {
  const { page, open, advance, hold, snap } = env;
  const results = [];
  let count = 0;
  const sizes = async (name) => {
    for (const [width, height] of dimensions) {
      count++;
      await page.setViewportSize({ width, height });
      await advance(0, 'hud');
      const defects = await page.evaluate(panels);
      if (defects.length) results.push([name, width, height, ...defects]);
      if (
        process.env.CAPTURE &&
        ((['title', 'triple'].includes(name) && width === 1280) ||
          (process.env.CAPTURE !== 'cue' && width === 1512 && ['start', 'strike', 'deep'].includes(name)))
      ) {
        await advance(0, true);
        await snap('layout-' + name + '-' + width);
        await advance(0, false);
      }
    }
  };
  await open('?qa&batch&menu');
  await sizes('title');
  await page.keyboard.press('g');
  await sizes('rodeo');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await sizes('start');
  for (const [key, time] of [
    ['i', 1.24],
    ['d', 1.2],
    ['w', 1.47],
    ['k', 1.84],
    ['s', 1.15],
  ])
    await hold(key, time, false);
  await sizes('grip');
  await open('?qa&batch&level=free');
  await sizes('free');
  await page.keyboard.press('m');
  await sizes('junior');
  await page.keyboard.press('Tab');
  await sizes('message');
  for (const [name, job, tool] of [
    ['feel', 'feel', 1],
    ['grade', 'grade', 1],
    ['pothole', 'pothole', 1],
    ['vac', 'trust', 2],
    ['radar', 'trust', 3],
    ['night', 'night', 1],
    ['dunk', 'dunk', 1],
    ['tires', 'tires', 1],
    ['pins', 'pins', 1],
  ]) {
    await advance(0, false);
    await page.evaluate((id) => {
      __level(id, { seed: 142, pilot: 'pro', rain: true, shift: 4 });
    }, job);
    if (tool !== 1) await page.keyboard.press(String(tool));
    await sizes(name);
  }
  const opts = { seed: 142, pilot: 'pro' };
  const r = runOrder('grade', opts);
  const track = [];
  let left = 1539;
  for (const { chord, frames } of r.p.track) {
    track.push({ chord, frames: Math.min(left, frames) });
    left -= frames;
    if (left <= 0) break;
  }
  await page.evaluate((opts) => {
    __level('grade', opts);
  }, opts);
  await replayKeys(env, track);
  assert.ok(await page.evaluate(() => __state().hint?.tap));
  await page.keyboard.press('Tab');
  await sizes('triple');
  const strike = breakLine('water');
  await page.evaluate((seed) => {
    __level('night', { scene: 'fidi', seed, rain: false, shift: 6, pilot: 'pro' });
  }, strike.s.seed);
  await replayKeys(env, strike.p);
  await advance(0.15, 'hud');
  assert.ok(await page.locator('#site-message').isVisible());
  await sizes('strike');
  await page.evaluate(() => {
    __level('trust', { seed: 142, rain: true });
    __setCam('deep');
  });
  await advance(2, true);
  await sizes('deep');
  if (results.length) console.table(results);
  if (!process.env.ALLOW_DEFECTS) assert.equal(results.length, 0, JSON.stringify(results));
  console.log(count, 'screen layouts with', results.length, 'collisions or overflows');
  return results;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await browserTest(checkPanels);
