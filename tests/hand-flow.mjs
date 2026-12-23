// End-to-end mouse pass on a stock work order. The pilot can read the
// stakes, grade and fill gauge, but cannot inspect the buried grid. Its
// only moves are Playwright pointer events. The fixed clock lets these
// strokes run with identical timing on the shared software renderer.
import assert from 'node:assert/strict';
export async function mouseShifts(page, outdir) {
  const status = () =>
    page.evaluate(() => {
      const s = __state();
      return {
        mode: s.mode,
        cam: s.cam,
        done: s.done,
        load: s.B.load,
        truck: s.truckLoad,
        goal: s.progress,
        accuracy: s.acc,
        late: s.late,
        clock: s.clock,
        stars: s.stars,
        cracks: s.cracks,
        down: s.mouse.down,
      };
    });
  const project = (x, y, z = 0) => page.evaluate((p) => __screen(...p), [x, y, z]);
  async function move(x, y, z) {
    const point = await project(x, y, z);
    const { width, height } = page.viewportSize();
    assert.ok(point.x > 0 && point.x < width && point.y > 0 && point.y < height, JSON.stringify(point));
    await page.mouse.move(Math.round(point.x), Math.round(point.y));
  }
  const wait = (sec, present = false) => page.evaluate(([t, show]) => __advance(t, show), [sec, present]);
  let buckets = 0,
    passes = 0;
  for (const [cam, seed] of [
    ['operator', 98],
    ['cab', 949],
    ['grade', 142],
  ]) {
    const { x1, x2, grade } = await page.evaluate(
      ({ seed, cam }) => {
        __batch(() => __level('grade', { seed, cam, start: false }));
        return __state().box;
      },
      { seed, cam },
    );
    await page.locator('button[data-action=start]').click();
    await wait(0.25);
    assert.equal((await status()).mode, 'play');
    const cols = Math.ceil((x2 - x1) / 1.12);
    let dump = 0;
    const bite = async (x, j) => {
      await move(x, 1.48);
      await wait(1.3);
      await page.mouse.down();
      assert((await status()).down, 'could not press ' + cam + ' ' + x);
      await move(x, -grade + 0.7 + 0.184 * Math.sin(j + seed));
      await wait(1);
      await page.mouse.up();
      let state = await status();
      assert(!state.down || state.done, 'could not release ' + cam);
      if (state.done || state.load < 160) return;
      const old = state.truck;
      await move(x, 2.97);
      await wait(0.71, dump === 0);
      if (!dump) {
        // Use the explicit button the first time. This also exercises
        // pointerleave followed by a real click on top of the WebGL view.
        const bed = page.locator('#bed');
        assert(await bed.isVisible());
        await bed.click();
      } else {
        // Return directly over the bed. A narrow high view can use
        // the painted left-hand approach to the truck.
        if (cam === 'grade') await page.mouse.move(52, 149);
        else await move(9.96, 5.8, -5.1);
      }
      await wait(2.51);
      state = await status();
      assert(state.load < 1 && state.truck > old, 'missed truck ' + cam + ' ' + JSON.stringify(state));
      dump++;
      buckets++;
      await move(x, 1.37);
      await wait(1.31);
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < cols; j++) {
        const x = x1 + ((j + 0.5) * (x2 - x1)) / cols + 0.079 * Math.sin(j * 2 + seed);
        await bite(x, j);
        if ((await status()).done) break;
      }
      if ((await status()).done) break;
    }
    await wait(2.04, true);
    const s = await status();
    console.log('Mouse shift', cam, seed, dump, 'dumps', s);
    assert(
      s.mode === 'result' &&
        s.done?.ok &&
        s.goal >= 0.85 &&
        s.stars === 3 &&
        s.cracks === 0 &&
        !s.late &&
        dump >= 2,
    );
    await page.screenshot({ path: outdir + '/mouse-' + cam + '.jpg', quality: 92, animations: 'disabled' });
    passes++;
  }
  console.log(passes, 'entire first shifts played with the mouse.', buckets, 'truck cycles.');
}
