import assert from 'node:assert/strict';
import { CARDS } from '../src/content.js';
import { pages } from '../src/journal.js';

export async function verifyJournal(page, outdir) {
  const state = () =>
    page.evaluate(() => {
      const s = __state();
      return { mode: s.mode, clock: s.clock, seed: s.seed, cam: s.cam, soil: s.revision, x: s.B.x, y: s.B.y };
    });
  const press = (key) => page.keyboard.press(key);
  const action = (key) => page.locator('button[data-action="' + key + '"]:visible').click();
  const id = () => page.locator('.leaf article').getAttribute('data-id');
  await page.evaluate(() =>
    __batch(() => {
      __level('feel', { seed: 142, cam: 'cab' });
      __sim(0.8, { ft: 26, depth: 1.1, down: true });
    }),
  );
  const start = await state();
  await press('j');
  assert.equal((await state()).mode, 'journal');
  await press('r');
  assert.equal((await state()).seed, 142);
  await press('Escape');
  assert.deepEqual(await state(), start);
  await page.evaluate(() =>
    __batch(() => {
      __level('feel', { seed: 142 });
      const ft = __state().target.mark.x;
      __sim(1.3, { ft, depth: -1.2, down: false });
      __sim(5, (t) => ({ ft, depth: Math.min(5, -1.2 + 1.43 * t), down: true }));
      document.getElementById('resultButton').click();
    }),
  );
  assert.equal((await state()).mode, 'result');
  await action('journal');
  assert.equal(await id(), 'gas');
  assert.match(await page.locator('.annotation').innerText(), /mission/i);
  const baseline = await page.viewportSize();
  await action('card-electric');
  let changed = 0;
  for (const p of pages) {
    const c = CARDS[p.id];
    assert.equal(await id(), p.id);
    const data = await page.evaluate(() => {
      const a = document.querySelector('.leafBottom a');
      const prose = document.querySelector('.prose');
      const art = document.querySelector('.leaf article');
      const box = document.querySelector('.plate').getBoundingClientRect();
      return {
        dst: a.href,
        rel: a.rel,
        target: a.target,
        t: prose.textContent,
        w: box.width,
        h: box.height,
        clip: art.scrollWidth - art.clientWidth,
        overflow: art.scrollHeight - art.clientHeight,
      };
    });
    assert.equal(data.dst, c.src);
    assert.ok(data.rel.includes('noopener') && data.target === '_blank');
    assert.ok([c.t, c.b, c.f, c.tag].every((s) => data.t.includes(s)));
    assert.ok(data.w > 182 && data.h > 88 && data.clip <= 1);
    if (data.overflow > 2) changed++;
    await press('ArrowRight');
  }
  assert.equal(await id(), 'electric');
  await press('ArrowLeft');
  assert.equal(await id(), 'granite');
  console.log(
    '17 journal illustrations, stories, originals and protected source anchors. Pages needing vertical scroll at',
    baseline,
    changed,
  );
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await action('index');
    await action('card-ship');
    assert.equal(await id(), 'ship');
    const fits = await page.evaluate(() =>
      ['.leaf', '.leafTop', '.leafBottom', '.prose', '.plateWrap', '.closeBook'].every((sel) => {
        const b = document.querySelector(sel).getBoundingClientRect();
        return b.x >= -1 && b.right <= innerWidth + 1 && b.width > 1;
      }),
    );
    assert.ok(fits);
    const extra = await page.locator('.leaf article').evaluate((a) => a.scrollHeight - a.clientHeight);
    console.log(width, height, 'extra story height', extra);
    if (width > 320) assert.ok(extra < 2);
    if (extra) {
      await page.locator('.leaf article').evaluate((a) => a.scrollTo(0, a.scrollHeight));
      assert.ok(await page.locator('.leaf article').evaluate((a) => a.scrollTop > 0));
    }
    if (width !== 320)
      await page.screenshot({
        path: outdir + '/pocket-' + width + '.jpg',
        quality: 91,
        animations: 'disabled',
      });
    await action('nextCard');
    assert.equal(await id(), 'horseshoe');
  }
  await page.setViewportSize(baseline);
  await action('closeBook');
  assert.equal((await state()).mode, 'result');
  await press('Tab');
  const reveal = await state();
  assert.equal(reveal.mode, 'xray');
  await action('journal');
  assert.equal((await state()).mode, 'journal');
  await press('j');
  assert.deepEqual(await state(), reveal);
  await press('Tab');
  assert.equal((await state()).mode, 'post');
  console.log(
    'Journal unlock from actual Mission contact, saved pose, Tab, arrow keys, phone index and return from section passed.',
  );
}
