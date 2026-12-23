import assert from 'node:assert/strict';

// Short screens keep the fixed actions in reach. Exercise a native swipe,
// repeated weather selections, a hardware keyboard and the pause selector.
export async function paperFlow(page, dir) {
  const capture = (label) =>
    page.screenshot({ path: dir + '/paper-' + label + '.jpg', quality: 92, animations: 'disabled' });
  const next = () =>
    page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const read = () =>
    page.evaluate(() => {
      const area = document.querySelector('.paper .bodyPaper');
      const rail = document.querySelector('.paperRail');
      const thumb = rail.firstElementChild.getBoundingClientRect();
      const r = area.getBoundingClientRect(),
        bar = rail.getBoundingClientRect();
      const { seed, scene, mode, t, clock } = __state();
      return {
        seed,
        rain: !!scene.rain,
        fog: !!scene.fogLook,
        mode,
        t,
        clock,
        top: area.scrollTop,
        range: area.scrollHeight - area.clientHeight,
        upper: area.classList.contains('moreAbove'),
        lower: area.classList.contains('moreBelow'),
        coarse: matchMedia('(pointer:coarse)').matches,
        visible: bar.width > 0,
        hasBar: area.offsetWidth > area.clientWidth,
        contained:
          thumb.left >= r.left &&
          thumb.top >= r.top &&
          thumb.bottom <= r.bottom + 0.5 &&
          thumb.right <= r.right + 0.5,
        railAtEnd: Math.abs(thumb.bottom - bar.bottom) < 1.5,
        focus: document.activeElement?.dataset?.action,
      };
    });
  const send = async (code) => {
    await page.keyboard.press(code);
    await next();
  };
  await page.evaluate(() => __level('trust', { start: false, seed: 784, rain: false }));
  await next();
  const before = await read();
  const touch = before.coarse;
  assert.ok(
    before.range > 4 &&
      before.lower &&
      !before.upper &&
      before.visible !== before.hasBar &&
      (!before.visible || before.contained),
    JSON.stringify(before),
  );
  const tap = async (action) => {
    const btn = page.locator('.paper [data-action="' + action + '"]');
    if (touch) await btn.tap({ timeout: 10000 });
    else await btn.click({ timeout: 10000 });
    await next();
  };
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    const r = await page.locator('.paper .bodyPaper').boundingBox();
    const swipe = async (type, n) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          n === null ? [] : [{ x: r.x + r.width * 0.4, y: r.y + r.height * (0.84 - n * 0.06), id: 77 }],
      });
    await swipe('touchStart', 0);
    for (let i = 1; i <= 11; i++) await swipe('touchMove', i);
    await swipe('touchEnd', null);
    await next();
    const moved = await read();
    assert.ok(
      moved.upper && moved.top > 4 && moved.mode === 'intro',
      'Swipe did not scroll ' + JSON.stringify(moved),
    );
    await cdp.detach();
  }
  await send('End');
  await page.waitForFunction(() => !document.querySelector('.bodyPaper.moreBelow'));
  await capture('weather');
  for (const choice of ['rain', 'fog', 'clear', 'rain']) {
    await tap('weather-' + choice);
    const s = await read();
    assert.equal(s.rain, choice === 'rain');
    assert.equal(s.fog, choice === 'fog');
    assert.equal(s.seed, before.seed);
    assert.ok(s.upper && !s.lower && s.range - s.top < 2, JSON.stringify(s));
    if (touch) assert.ok(s.railAtEnd && s.contained);
    if (!touch) assert.equal(s.focus, 'weather-' + choice);
  }
  await capture('hard');
  await send('Home');
  assert.ok((await read()).lower && !(await read()).upper);
  await send('PageDown');
  assert.ok((await read()).upper);
  await send('PageUp');
  assert.ok(!(await read()).upper);
  await tap('start');
  await send('t');
  await send('Escape');
  await send('End');
  const at = await read();
  assert.ok(at.range > 0 && at.mode === 'pause');
  await tap('twin');
  const change = await read();
  assert.ok(change.range - change.top < 2 && change.mode === 'pause', JSON.stringify(change));
  assert.equal(change.clock, at.clock);
  assert.equal(change.t, at.t);
  assert.equal(change.seed, at.seed);
  await tap('resume');
  assert.equal(await page.evaluate(() => __state().mode), 'play');
  console.log(
    touch ? 'Touch and swipe' : 'Mouse and keyboard',
    'work orders, paging, four weather switches on one seed, paused control switch, resume passed.',
  );
}
