// Use actual pointer and keyboard events to scan an old lid, peel asphalt,
// vacuum exposed soil, then discharge. The QA clock advances in fixed ticks.
import assert from 'node:assert/strict';
export async function verifyField(page) {
  const point = async (ft, depth, z = 0) => page.evaluate((a) => __screen(a[0], -a[1], a[2]), [ft, depth, z]);
  const select = async (n) => {
    await page.keyboard.press(String(n));
    assert.equal(await page.evaluate(() => __state().tool), n);
    assert.equal(await page.locator('.implement .selected').getAttribute('id'), 'tool' + n);
  };
  const snapshot = () =>
    page.evaluate(() => {
      const { tool, scans, tank, msg, clock, mouse, wand, cracks, scrapes, touches, fines, revision } =
        __state();
      return { tool, scans, tank, msg, clock, mouse, wand, cracks, scrapes, touches, fines, revision };
    });
  const info = await page.evaluate(() => {
    __level('trust', { seed: 784, scene: 'mission', cam: 'cab' });
    const s = __state();
    return { lid: s.clues[0], duct: s.objs.find((o) => o.id === 'deadduct').x };
  });
  await select(3);
  const label = page.getByRole('button', { name: /Scan old PT&T lid/ });
  assert.ok(await label.isVisible());
  const p = await point(info.lid, -0.084, -3.43);
  await page.mouse.click(p.x, p.y);
  let a = await snapshot();
  assert.equal(a.scans.length, 1);
  assert.ok(Math.abs(a.scans[0].x / 20 - info.lid) < 0.14);
  await page.evaluate(() => __advance(0, true));
  assert.ok(!(await label.isVisible()));
  assert.equal(a.clock, 5);
  assert.ok(Math.abs(a.scans[0].x / 20 - info.duct) <= 4);
  assert.match(a.msg, /Radar/);
  await select(2);
  const q = await point(info.lid, 0.206);
  await page.mouse.move(q.x, q.y);
  await page.mouse.down();
  await page.evaluate(() => __sim(0.55).tank);
  a = await snapshot();
  assert.equal(a.scans.length, 1);
  assert.equal(a.revision, 0);
  assert.equal(await page.locator('#equipState').textContent(), 'Asphalt');
  assert.match(await page.locator('#equipTip').textContent(), /bucket/i);
  assert.equal(a.tank, 0);
  assert.ok(Math.abs(a.wand.x / 20 - info.lid) < 0.1);
  await page.mouse.up();
  await select(1);
  // Approach the lid in open air and only take the asphalt layer.
  await page.evaluate(
    (ft) =>
      __batch(() => {
        __sim(1.5, { ft, depth: -1.61, down: false });
        __sim(0.85, { ft, depth: -0.029, down: true });
        __sim(0.79, { ft, depth: -2.7, down: false });
      }),
    info.lid,
  );
  assert.ok((await snapshot()).revision > 0);
  await select(2);
  const aim = await point(info.lid, 0.729);
  await page.mouse.move(aim.x, aim.y);
  await page.mouse.down();
  await page.evaluate(() => __sim(0.218).tank);
  assert.equal(await page.locator('#equipState').textContent(), 'Suction');
  await page.evaluate(() => __sim(0.29).tank);
  await page.mouse.up();
  a = await snapshot();
  assert.ok(a.tank > 0 && a.tank <= 9, JSON.stringify(a));
  assert.equal(a.cracks + a.scrapes + a.touches + a.fines, 0);
  await page.keyboard.press('d');
  const b = await snapshot();
  assert.ok(Math.abs(b.clock - a.clock - 15) < 1e-6);
  assert.equal(b.tank, 0);
  await page.evaluate(() => __sim(8).progress);
  assert.equal((await snapshot()).scans.length, 0);
  // A lateral mark has the largest parallax from the high seat.
  // Click both ends. Neither scan can drift toward the camera.
  const mark = await page.evaluate(() => {
    __batch(() => {
      __level('trust', { seed: 784, cam: 'grade' });
      __sim(0.12, { tool: 3, down: false });
    });
    const s = __state();
    return Math.max(...s.objs.filter((o) => o.mark && o.x > s.box.x1 && o.x < s.box.x2).map((o) => o.mark.x));
  });
  for (const z of [5.01, -5.01]) {
    const q = await point(mark, -0.012, z);
    await page.mouse.click(q.x, q.y);
    const log = (await snapshot()).scans;
    assert.ok(Math.abs(log.at(-1).x / 20 - mark) < 0.051);
  }
  assert.equal((await snapshot()).scans.length, 2);
  console.log(
    'Cab pointer and keys passed from old lid to arch, asphalt refusal, peel, safe wand, discharge and fade.',
  );
}
