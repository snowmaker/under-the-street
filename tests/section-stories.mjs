// Real pointer, keyboard and touch interactions after a recorded full shift.
// Run the downtown job first. The first lens must include the ship.
import assert from 'node:assert/strict';
import { CARDS } from '../src/content.js';

export async function testStories(page, outdir) {
  const item = (id) => page.locator('#mapStories button[data-action="story-' + id + '"]:visible').first();
  const act = (cmd) => page.locator('button[data-action="' + cmd + '"]:visible').first();
  const open = (p) => (process.env.TOUCH ? p.tap({ timeout: 15000 }) : p.click({ timeout: 15000 }));
  const press = (k) => page.keyboard.press(k);
  const snap = (name) =>
    page.screenshot({
      path: outdir + '/' + name + '.jpg',
      type: 'jpeg',
      quality: 93,
      animations: 'disabled',
    });
  const section = () =>
    page.evaluate(() => {
      const s = __state(),
        buttons = [...document.querySelectorAll('#mapStories button')].filter(
          (b) => b.getClientRects().length,
        );
      const bad = buttons
        .filter((b) => {
          const r = b.getBoundingClientRect(),
            x = r.x + r.width / 2,
            y = r.y + r.height / 2;
          return (
            !b.contains(document.elementFromPoint(x, y)) ||
            r.x < 0 ||
            r.y < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight
          );
        })
        .map((b) => b.dataset.action);
      return {
        mode: s.mode,
        seed: s.seed,
        clock: s.clock,
        revision: s.revision,
        cam: s.cam,
        stars: s.stars,
        labels: buttons.map((b) => b.getAttribute('aria-label')),
        targets: buttons.map((b) => b.dataset.action),
        focus: document.activeElement?.dataset.action || '',
        focused: buttons.indexOf(document.activeElement),
        bad,
      };
    });
  const reading = async (id) => {
    assert.equal((await section()).mode, 'journal');
    assert.equal(await page.locator('.leaf article').getAttribute('data-id'), id);
    assert.equal(await page.locator('.leafBottom a').getAttribute('href'), CARDS[id].src);
    return page.locator('.recordBar span b').textContent();
  };
  const start = await section();
  assert.equal(start.cam, 'deep');
  assert.equal(start.mode, 'xray');
  assert.deepEqual(start.bad, []);
  assert.ok(start.targets.includes('story-gas'));
  assert.ok(start.targets.includes('story-ship'));
  assert.ok(start.labels.some((t) => /unmarked/i.test(t)));
  console.log('Opening', start.seed, start.targets.length, 'stories', start.cam, start.targets.join(', '));
  const focus = start.labels[start.targets.indexOf('story-gas')];
  assert.match(focus, /paint/i);
  if (!process.env.TOUCH) {
    await item('gas').hover();
    const gas = await page.locator('#storyHint span').textContent();
    assert.match(gas, /^Gas · Paint/);
    await snap('locate');
    await item('deadduct').hover();
    assert.match(await page.locator('#storyHint span').textContent(), /^Unmarked duct · [\d.]+ ft deep$/);
  }
  if (process.env.TOUCH) {
    const ship = await item('ship').boundingBox();
    // Aim just outside the painted ink. A touch should still land on the
    // nameplate without overlapping a neighboring target.
    const hit = { x: ship.x + ship.width * 0.5, y: ship.y - 5 };
    assert.equal(
      await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).dataset.action, hit),
      'story-ship',
    );
    await page.touchscreen.tap(hit.x, hit.y);
  } else await open(item('ship'));
  const count = await reading('ship');
  await snap('story');
  await open(act('closeBook'));
  const back = await section();
  for (const k of ['mode', 'seed', 'clock', 'revision', 'cam', 'stars', 'labels', 'targets', 'bad'])
    assert.deepEqual(back[k], start[k]);
  await open(item('gas'));
  assert.equal(await reading('gas'), count);
  await press('Escape');
  assert.equal((await section()).mode, 'xray');
  await press('ArrowRight');
  const selected = await section();
  assert.ok(selected.focused >= 0);
  const which = selected.focus.slice(6);
  await press('Enter');
  assert.equal(await reading(which), count);
  await press('Escape');
  assert.equal((await section()).focus, selected.focus);
  await press('ArrowLeft');
  const reversed = await section();
  assert.equal(reversed.focused, (selected.focused + start.targets.length - 1) % start.targets.length);
  await open(act('labels'));
  assert.equal((await section()).targets.length, 0);
  await open(act('labels'));
  assert.deepEqual((await section()).targets, start.targets);
  await open(act('depth'));
  assert.equal((await section()).cam, 'xray');
  await open(item('deadduct'));
  assert.equal(await reading('deadduct'), count);
  await open(act('closeBook'));
  assert.equal((await section()).cam, 'xray');
  await press('Tab');
  assert.equal((await section()).mode, 'post');
  assert.equal((await section()).targets.length, 0);
  console.log(
    'Ship, gas, keyboard traversal, unmarked duct, hidden labels and return to the original survey passed. Records',
    count,
  );
}
