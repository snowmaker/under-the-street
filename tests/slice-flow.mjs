import assert from 'node:assert/strict';
// Exercise the default, live URL, including a real locked Tab and the report button.
export async function verifySlice(page, outdir) {
  await page.goto('http://127.0.0.1:8793/index.html?level=feel&seed=142');
  assert.equal(await page.evaluate(() => __state().mode), 'intro');
  await page.getByRole('button', { name: 'Start shift' }).click();
  await page.keyboard.press('Tab');
  const locked = await page.evaluate(() => {
    const s = __state();
    return s.mode === 'play' && !s.xray && /unlock/.test(s.msg);
  });
  assert.ok(locked, 'X-ray cannot expose the shift early');
  await page.evaluate(() => {
    const s = __state(),
      ft = s.target.mark.x;
    __sim(1.3, { ft, depth: -1.2, down: false });
    __sim(5, (t) => ({ ft, depth: Math.min(5, -1.2 + 1.43 * t), down: true }));
  });
  await page.waitForFunction(() => __state().mode === 'result', null, { timeout: 25000 });
  assert.equal(await page.evaluate(() => __state().stars), 3);
  await page.screenshot({ path: outdir + '/live-report.jpg', quality: 91 });
  await page.evaluate(() => {
    window.sectionFrames = [];
    const measure = (rafTime) => {
      const s = __state();
      if (s.mode === 'xray') {
        // The host can request many animation callbacks per rendered
        // frame. Do not count a pose until the camera has moved again.
        const y = __screen(26, 0, -2.33).y;
        if (!s.revealing || sectionFrames.at(-1)?.y !== y)
          sectionFrames.push({ at: performance.now(), rafTime, open: s.revealing, y });
        if (!s.revealing) return;
      }
      requestAnimationFrame(measure);
    };
    requestAnimationFrame(measure);
  });
  await page.keyboard.press('Tab');
  await page.waitForFunction(
    () =>
      __state().mode === 'xray' &&
      __state().xray &&
      !__state().revealing &&
      !document.getElementById('legend').hidden,
  );
  await page.waitForSelector('.xmenu', { state: 'visible' });
  await page.screenshot({ path: outdir + '/live-reveal.jpg', quality: 91 });
  const frames = await page.evaluate(() => sectionFrames);
  const samples = frames.map(({ at }) => Math.round(at - frames[0].at));
  console.log('Presented reveal samples in ms', samples.length, samples.slice(0, 6), 'end', samples.at(-1));
  assert.ok(!frames.at(-1).open);
  if (samples.length > 2) {
    const penultimate = frames.at(-2).rafTime - frames[0].at;
    assert(penultimate < 1400, 'camera still moving after ' + penultimate + ' ms');
  }
  assert.deepEqual(await page.evaluate(() => [__state().stars, __state().cracks]), [3, 0]);
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => __state().mode === 'post' && !__state().xray);
  await page.keyboard.press('r');
  await page.waitForFunction(() => __state().mode === 'intro' && __state().seed !== 142);
  console.log(
    'Live Mission flow passed: start, lock, paint-only touch, 3 stars, Tab X-ray, street and random retry.',
  );
}
