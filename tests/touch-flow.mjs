import assert from 'node:assert/strict';
import { CAP } from '../src/simulation.js';

// CDP sends the same touch/pointer events as a touchscreen. Only the amount
// of game time between events is controlled. No direct simulation input.
export async function testTouch(page, outdir) {
  await page.evaluate(() => {
    window.touchLog = [];
    for (const kind of ['pointerdown', 'touchstart', 'touchend', 'click', 'pointercancel']) {
      addEventListener(
        kind,
        (e) =>
          touchLog.push([
            e.type,
            e.target?.closest?.('button')?.dataset?.action || e.target.nodeName,
            __state().mode,
          ]),
        { capture: true, passive: true },
      );
    }
  });
  const original = page.viewportSize();
  const cdp = await page.context().newCDPSession(page);
  const snap = (name) =>
    page.screenshot({
      path: outdir + '/' + name + '.jpg',
      type: 'jpeg',
      quality: 91,
      animations: 'disabled',
    });
  const act = (key) =>
    page
      .locator('button[data-action="' + key + '"]:visible')
      .first()
      .tap({ timeout: 10000 });
  const get = (fn, ...args) => page.evaluate(fn, ...args);
  const steady = (s, draw = false) => get(([sec, show]) => __advance(sec, show), [s, draw]);
  const view = () =>
    get(() => {
      const {
        box,
        B,
        truckLoad,
        stars,
        mode,
        acc,
        progress,
        cracks,
        impact,
        touches,
        scrapes,
        t,
        cam,
        tool,
        mouse,
        target,
        scans,
        clock,
        tank,
      } = __state();
      return {
        box,
        B,
        truckLoad,
        stars,
        mode,
        acc,
        progress,
        cracks,
        touches,
        scrapes,
        t,
        impact,
        cam,
        tool,
        mouse,
        mark: target?.mark?.x,
        scans: scans.length,
        clock,
        tank,
      };
    });
  const point = (x, d) => get(([x, d]) => __screen(x, -d), [x, d]);
  const fire = (type, p) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: p ? [{ x: p.x, y: p.y, radiusX: 9, radiusY: 9, force: 0.85, id: 1 }] : [],
    });
  const begin = (x, d) => point(x, d).then((p) => fire('touchStart', p));
  const move = (x, d) => point(x, d).then((p) => fire('touchMove', p));
  const end = () => fire('touchEnd');
  const collision = async (names) => {
    const clashes = await get((names) => {
      const nodes = names.map((n) => document.querySelector(n)).filter((o) => o?.getClientRects().length);
      const bad = [];
      for (const [i, n] of nodes.entries()) {
        const a = n.getBoundingClientRect();
        if (
          a.left < -0.01 ||
          a.top < -0.01 ||
          a.right > innerWidth + 0.01 ||
          a.bottom > innerHeight + 0.01 ||
          a.width < 1
        )
          bad.push('offscreen ' + n.className);
        for (const e of nodes.slice(i + 1)) {
          const b = e.getBoundingClientRect();
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
          )
            bad.push((n.id || n.className) + ' vs ' + (e.id || e.className) + ' ' + JSON.stringify([a, b]));
        }
      }
      return bad;
    }, names);
    if (clashes.length) await snap('blocked');
    assert.deepEqual(clashes, []);
  };
  const hud = ['.status', '.tablet', '.implement', '#bed', '#drain', '#radio'];
  assert.ok(await get(() => matchMedia('(pointer:coarse)').matches));
  await get(() => __level('grade', { seed: 142, start: false }));
  await act('start');
  await act('xray');
  assert.equal((await view()).mode, 'play');
  await steady(2.6);
  const { box } = await view();
  let count = 0;
  const n = Math.ceil((box.x2 - box.x1) / 1.12);
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < n; j++) {
      const x = box.x1 + ((j + 0.5) * (box.x2 - box.x1)) / n;
      const cut = async (shot) => {
        await begin(x, -1.33);
        await steady(1.27);
        const ready = await view();
        assert.ok(ready.mouse.down, 'touch failed to reach cutting plane ' + JSON.stringify(ready));
        await move(x, box.grade);
        await steady(0.95, shot);
        if (shot) {
          await collision(hud);
          await snap('drag');
        }
        await end();
        await steady(0.879);
      };
      await cut(!pass && j === 1);
      let s = await view();
      if (s.stars) break;
      assert.ok(!s.mouse.down && s.B.y < 139, 'no automatic lift after release');
      if (s.B.load >= CAP) {
        await steady(0, true);
        if (!count) {
          await collision(hud);
          await snap('loaded');
        }
        await act('dump');
        await steady(2.47);
        count++;
        s = await view();
        assert.equal(s.B.load, 0, 'did not empty');
        await cut(false);
      }
      if ((await view()).stars) break;
    }
    if ((await view()).stars) break;
  }
  await steady(2.31, true);
  const complete = await view();
  console.log(
    'Grade via touch',
    count,
    'truck loads',
    complete.progress,
    complete.acc,
    complete.stars,
    complete.clock,
  );
  assert.ok(
    complete.mode === 'result' && complete.stars === 3 && complete.truckLoad >= CAP * 2,
    JSON.stringify(complete),
  );
  if (original.height < 500) {
    await page.setViewportSize({ width: original.height, height: original.width });
    await steady(0, true);
  }
  await act('xray');
  const info = await get(() => ({
    mode: __state().mode,
    hidden: document.querySelector('#ui').hidden,
    seen: !!document.querySelector('.fieldItems'),
    last: touchLog.slice(-10),
  }));
  console.log('Reveal tap', info);
  await snap('inspector');
  assert.equal(info.mode, 'xray');
  await collision(['.sectools', '.sectitle', '#fieldIndex']);
  await act('inspect-0');
  await act('readItem');
  assert.equal(await page.locator('article').getAttribute('data-id'), 'electric');
  await act('closeBook');
  assert.equal((await view()).mode, 'xray');
  await act('surface');
  await act('result');
  await act('next');
  await act('start');
  await act('cam');
  assert.equal((await view()).cam, 'cab');
  // Read the paint, not the real line depth. Feed in a slow drag, one
  // fifteenth of a second per touch sample and ~1.45 ft/s down the face.
  const p = (await view()).mark;
  await begin(p, -1.53);
  await steady(1.426);
  for (let k = 0; k <= 62; k++) {
    await move(p, -1.53 + k * 0.096);
    await steady(4 / 60);
    if ((await view()).stars) break;
  }
  await end();
  await steady(2.4, true);
  const gas = await view();
  console.log('Gas mark only', gas.impact, 'stars', gas.stars);
  assert.ok(gas.mode === 'result' && gas.touches && gas.stars === 3, JSON.stringify(gas));
  await snap('gentle');
  await act('xray');
  await act('readItem');
  assert.equal(await page.locator('article').getAttribute('data-id'), 'gas');
  await act('closeBook');
  await page.setViewportSize(original.height < 500 ? original : { width: 844, height: 390 });
  await get(() => __level('trust', { seed: 784, cam: 'operator' }));
  await act('tool3');
  const clue = await get(() => __state().clues[0]);
  await steady(0, true);
  const onStreet = await view();
  await snap('old-lid');
  await act('scanLid');
  await steady(0, true);
  const atLid = await view();
  assert.equal(atLid.scans, 1);
  assert.equal(atLid.clock - onStreet.clock, 5);
  assert.equal(await get(() => __state().scans[0].x / 20), clue);
  assert.ok(!(await page.locator('#oldLid').isVisible()));
  await begin(clue, 0);
  await end();
  await steady(0.6, true);
  assert.equal((await view()).scans, 2);
  await collision(hud);
  await act('tool1');
  await begin(clue, -1.81);
  await steady(1.27);
  await move(clue, 0.776);
  await steady(0.98);
  await end();
  await steady(1.37, true);
  await act('tool2');
  await begin(clue, 0.78);
  await steady(0.72, true);
  await snap('phone-wand');
  await collision(hud);
  await end();
  const used = await view();
  assert.ok(used.tank > 0, JSON.stringify(used));
  await act('tank');
  const empty = await view();
  assert.equal(empty.tank, 0);
  assert.ok(Math.abs(empty.clock - used.clock - 15) < 0.01);
  await act('pause');
  assert.equal((await view()).mode, 'pause');
  await act('resume');
  assert.equal((await view()).mode, 'play');
  console.log(
    'Touchscreen, truck, approach, field index, journal, rotation, scan, peel, safe suction, tank dump and resume passed.',
  );
  await cdp.detach();
}

// A keyboard on a touch device can be removed mid-pass. A live excavation
// should always have a physical way back to the normal drag controls.
export async function verifySwitch(page) {
  const snap = () =>
    page.evaluate(() => {
      const { sticks, mode, mouse, tool, B, truckLoad } = __state();
      return { on: !!sticks, mode, down: mouse.down, tool, load: B.load, truckLoad };
    });
  const act = (selector) =>
    page
      .locator(selector + ':visible')
      .first()
      .tap({ timeout: 12000 });
  const advance = (sec, present = true) => page.evaluate(([s, p]) => __advance(s, p), [sec, present]);
  const key = (code) => page.keyboard.press(code);
  const accessible = async () => {
    const issues = await page.evaluate(() => {
      const errors = [];
      for (const selector of ['#bed', '#tool1', '#twin button', '[data-action="pause"]']) {
        const button = document.querySelector(selector);
        const a = button.getBoundingClientRect();
        if (a.width < 40 || a.height < 40) errors.push([selector, 'small', a.toJSON()]);
        for (const x of [a.x + 10, a.x + a.width * 0.5, a.right - 10]) {
          for (const y of [a.y + 10, a.y + a.height * 0.5, a.bottom - 10]) {
            const front = document.elementFromPoint(x, y);
            if (!front || !button.contains(front)) errors.push([selector, x, y, front?.tagName, front?.id]);
          }
        }
      }
      return errors;
    });
    assert.deepEqual(issues, []);
    assert.equal(await page.locator('#twin button').getAttribute('aria-label'), 'Return to touch controls');
    assert.equal(await page.locator('#twin button kbd').textContent(), 'Exit');
  };
  await page.evaluate(() => __batch(() => __level('pothole', { seed: 779, cam: 'cab' })));
  await advance(0, false);
  await key('t');
  assert.ok((await snap()).on);
  await page.keyboard.down('Shift');
  await page.keyboard.down('s');
  await page.keyboard.down('Space');
  await advance(3.278);
  await accessible();
  const cut = await snap();
  assert.ok(cut.down && cut.load > 0);
  await act('#twin button');
  const exited = await snap();
  assert.ok(!exited.on && !exited.down && exited.tool === 1 && exited.load === cut.load);
  for (const code of ['Shift', 's', 'Space']) await page.keyboard.up(code);
  await act('[data-action="pause"]');
  assert.equal((await snap()).mode, 'pause');
  await key('t');
  assert.ok((await snap()).on);
  assert.match(await page.locator('#overlay').innerText(), /return to touch controls/);
  await act('.switchTwin');
  assert.ok(!(await snap()).on);
  await key('t');
  await act('[data-action="resume"]');
  assert.ok((await snap()).on);
  await advance(0.2);
  await accessible();
  await act('#bed');
  await advance(3.6);
  const dumped = await snap();
  assert.ok(
    dumped.on && !dumped.down && !dumped.load && dumped.truckLoad >= cut.load,
    JSON.stringify(dumped),
  );
  await act('#twin button');
  await advance(0.2, false);
  assert.ok(!(await snap()).on);
  await key('t');
  await advance(0.1);
  await act('#tool2');
  const suction = await snap();
  assert.ok(!suction.on && !suction.down && suction.tool === 2);
  await act('#tool1');
  assert.ok(!(await snap()).on);
  console.log(
    'Keyboard to touch, paused handoff, touch dump and hydrovac handoff passed. 72 points clear across the four live buttons.',
  );
}
