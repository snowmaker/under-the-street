// Run under scripts/one-browser.sh. Exercise the real UI ray/plane conversion,
// including the truck bed, instead of writing to the simulation's target.
import { launchBrowser } from './browser-launch.mjs';
import assert from 'node:assert/strict';
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8793/index.html?qa&seed=142');
  for (const cam of ['operator', 'cab', 'grade']) {
    const x = await page.evaluate((cam) => {
      __level('grade', { cam, seed: 142 });
      return __state().box.x1 + 2;
    }, cam);
    const move = async (x, y, z = 0) => {
      const p = await page.evaluate(([x, y, z]) => __screen(x, y, z), [x, y, z]);
      assert.ok(p.x > 0 && p.x < 1280 && p.y > 0 && p.y < 720, JSON.stringify(p));
      await page.mouse.move(p.x, p.y);
    };
    const step = async (s) =>
      page.evaluate((sec) => {
        __sim(sec);
        const { B, truckLoad, progress } = __state();
        return { ...B, truckLoad, progress };
      }, s);
    await move(x, 2);
    let p = await step(1.5);
    assert.ok(
      Math.abs(p.x - x * 20) < 2 && Math.abs(p.y - 110) < 2,
      'wrong aim ' + cam + ' ' + JSON.stringify(p),
    );
    await page.mouse.down();
    await move(x, -2.3);
    p = await step(1.1);
    assert.ok(p.load >= 45 && p.progress > 0.075, 'no dirt ' + cam + ' ' + JSON.stringify(p));
    await page.mouse.up();
    await move(x, 3);
    await step(0.8);
    if (cam === 'grade') await page.mouse.move(50, 155);
    else await move(9.96, 5.8, -5.1);
    p = await step(2.3);
    assert.ok(p.load === 0 && p.truckLoad > 40, 'no dump ' + cam + ' ' + JSON.stringify(p));
    console.log(cam, 'pointer cut, lift and dump passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
