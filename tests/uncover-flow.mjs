import { track } from './track.mjs';
import assert from 'node:assert/strict';

export async function checkUncover(page, outdir) {
  const url = 'http://127.0.0.1:8793/index.html?qa&batch&uncover&seed=784&level=trust';
  await page.goto(url);
  const info = () =>
    page.evaluate(() => {
      const S = __state();
      return {
        mode: S.mode,
        cam: S.cam,
        clock: S.clock,
        acc: S.acc,
        cracks: S.cracks,
        open: S.revealing,
        seed: S.seed,
        legend: !document.getElementById('legend').hidden,
        index: !document.getElementById('fieldIndex').hidden,
        position: __screen(26, 0, -2.33),
        deep: __screen(32, -16, -2.33),
        resources: __resources(),
      };
    });
  const open = async (i, seed) => {
    const recording = track(i, seed);
    const initial = await page.evaluate(
      ({ i, seed, duration, commands }) =>
        __batch(() => {
          __level(i, { seed });
          const key = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
          key();
          const locked = !__state().xray && !__state().revealing;
          __sim(duration, commands);
          __advance(1.9, false);
          const S = __state(),
            scored = S.mode === 'result' && S.done?.ok,
            clock = S.clock;
          key();
          return { locked, scored, clock };
        }),
      { i, seed, ...recording },
    );
    assert(initial.locked && initial.scored, 'Section only unlocked after completion');
    return initial.clock;
  };
  const shoot = async (file) =>
    page.screenshot({ path: outdir + '/' + file + '.jpg', quality: 93, animations: 'disabled' });
  const clock = await open(3, 784);
  let prev = Infinity;
  for (const [j, dt] of [0, 18, 17, 19, 22].entries()) {
    if (dt) await page.evaluate((ticks) => __advance(ticks / 60), dt);
    const s = await info();
    const phone = page.viewportSize().width < 500;
    assert.equal(s.index, j === 4 && phone);
    console.log(
      'First reveal',
      j,
      s.cam,
      'asphalt',
      s.position.y.toFixed(2),
      'px',
      s.open ? 'opening' : 'settled',
      'legend',
      s.legend,
    );
    assert.equal(s.mode, 'xray');
    assert.equal(s.open, j < 4);
    assert.equal(s.legend, j === 4);
    assert.equal(s.clock, clock);
    assert(s.position.y < prev);
    prev = s.position.y;
    await shoot('first-' + j);
  }
  const settled = await info();
  await page.evaluate(() =>
    __batch(() => {
      for (let k = 0; k < 2; k++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    }),
  );
  const second = await info();
  assert(!second.open && second.legend && second.mode === 'xray');
  assert.deepEqual(second.position, settled.position);
  assert.deepEqual(second.deep, settled.deep);
  await open(0, 193);
  assert((await info()).open);
  await page.keyboard.press('j');
  assert.equal((await info()).mode, 'journal');
  await page.keyboard.press('Escape');
  const back = await info();
  assert(back.mode === 'xray' && !back.open && back.legend);
  await page.evaluate(() => __setCam('xray'));
  assert.deepEqual((await info()).position, back.position);
  await open(0, 288);
  await page.evaluate(() => document.getElementById('layerDepth').click());
  const deep = await info();
  assert(deep.cam === 'deep' && !deep.open && deep.legend);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(3, 784);
  const reduced = await info();
  assert(reduced.legend && !reduced.open);
  assert.deepEqual(reduced.position, settled.position);
  assert.deepEqual(reduced.deep, settled.deep);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  console.log(
    'Passed desktop/phone reveal. Lock, scoring clock, labels, repeat, skip, Journal, direct pose and reduced motion.',
  );
}
