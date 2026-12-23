import { pathToFileURL } from 'node:url';
import { browserTest } from './seat-browser.mjs';
import { runOrder } from './work-player.mjs';
import { playHeat } from './rodeo.mjs';
import { assertTrace } from './replay-keys.mjs';
import assert from 'node:assert/strict';
export async function menuCheck(env, capture = !!process.env.CAPTURE) {
  const { page, open, snap, advance } = env;
  const shot = async (name) => {
    if (!capture) return;
    await advance(0, true);
    await snap(name);
    await advance(0, false);
  };
  const key = (key) => page.keyboard.press(key);
  const mode = async (expected) => assert.equal(await page.evaluate(() => __state().mode), expected);
  const options = () =>
    page.evaluate(() => {
      const s = __state();
      return { pilot: s.pilot, seed: s.seed, pattern: s.pattern };
    });
  const cards = async () => {
    const images = await page.evaluate(async () => {
      const all = Array.from(document.querySelectorAll('.heat .course'));
      return Promise.all(
        all.map(async (el) => {
          const img = new Image();
          img.src = getComputedStyle(el).backgroundImage.slice(5, -2);
          await img.decode();
          return img.naturalWidth;
        }),
      );
    });
    assert.deepEqual(images, [800, 800, 800]);
  };
  await open('?qa&batch&menu&seed=94');
  await mode('title');
  await shot('front');
  await key('g');
  await mode('rodeo');
  await cards();
  assert.equal(await page.locator('button.heat:disabled').count(), 3);
  await shot('locked');
  for (const k of ['1', '2', '3']) {
    await key(k);
    await mode('rodeo');
  }
  await key('Escape');
  await mode('title');
  await key('o');
  await mode('orders');
  await shot('orders');
  await key('g');
  await mode('rodeo');
  await key('Escape');
  await mode('orders');
  await key('g');
  await key('Enter');
  await mode('intro');
  assert.equal(await page.evaluate(() => __state().base.id), 'feel');
  await key('Enter');
  const order = runOrder('feel', await options());
  const ret = await assertTrace(env, order);
  assert.deepEqual(ret.contacts, [0, 0, 1]);
  await advance(2);
  await mode('result');
  assert.equal(await page.locator('button.open-yard').count(), 1);
  await shot('unlock');
  await key('g');
  await mode('rodeo');
  assert.equal(await page.locator('button.heat:enabled').count(), 3);
  await key('m');
  assert.equal((await options()).pilot, 'junior');
  await shot('select');
  await key('1');
  for (const [j, job] of ['dunk', 'tires', 'pins'].entries()) {
    await mode('play');
    assert.equal(await page.evaluate(() => __state().base.id), job);
    await advance(3.2);
    assert.equal(await page.evaluate(() => __state().rodeo.time), 0);
    if (job === 'dunk') {
      await key('h');
      await mode('pause');
      await shot('help');
      await advance(4);
      await key('h');
      await mode('play');
      await key('Tab');
      assert.equal(await page.evaluate(() => __state().xray), false);
      await key('r');
    }
    const r = playHeat(job, await options());
    const end = Math.round(r.s.finishedAt * 60);
    const targets = {
      dunk: [
        [end - 43, 'swing'],
        [end - 6, 'dunk'],
      ],
      tires: [
        [end - 62, 'aim'],
        [end - 6, 'treads'],
      ],
      pins: [
        [end - 39, 'reach'],
        [end - 2, 'red'],
      ],
    };
    const rep = await assertTrace(env, r, {
      elapsed: job === 'dunk' ? 0 : 3.2,
      captures: capture ? targets[job] : [],
    });
    assert.equal(await page.evaluate(() => __state().rodeo.time), r.s.rodeo.time);
    await advance(2.12);
    await mode('result');
    assert.equal(await page.evaluate(() => __state().rodeo.personal), true);
    console.log('Rodeo', job, rep.pilot, rep.stars, r.s.rodeo.time.toFixed(3));
    if (j < 2) await key('Enter');
  }
  await shot('report');
  await key('g');
  await mode('rodeo');
  await cards();
  assert.equal(await page.locator('.prize').count(), 3);
  await shot('personal');
  await key('t');
  await mode('title');
  await shot('unlocked-title');
  assert.match(await page.locator('[data-action="yard"]').innerText(), /3\s*\/\s*3/);
  await key('g');
  await key('m');
  await key('p');
  assert.equal((await options()).pattern, 'SAE');
  await key('3');
  await mode('play');
  const opts = await options();
  assert.equal(opts.pilot, 'pro');
  assert.equal(opts.pattern, 'SAE');
  await key('h');
  await key('g');
  await mode('rodeo');
  await key('Escape');
  await mode('pause');
  await key('o');
  await mode('orders');
  await key('3');
  await mode('intro');
  assert.equal(await page.evaluate(() => __state().base.id), 'grade');
  console.log(
    'Locked selector, L2 unlock, all three heats, persistent PBs in session, seat changes and keyboard return to L3 passed.',
  );
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await browserTest(menuCheck);
