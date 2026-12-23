// Invocation goes through scripts/one-browser.sh. Every operation in this
// file comes from Playwright's keyboard except display and state reads.
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { browserTest } from './seat-browser.mjs';

export async function checkControls({ page, open, advance, hold, snap }) {
  const key = (k) => page.keyboard.press(k);
  const sample = () =>
    page.evaluate(() => {
      __advance(0, 'hud');
      const s = __state();
      const { swing, boom, stick, bucket } = s.joints;
      const on = (q) =>
        [...document.querySelectorAll(q)]
          .filter((x) => x.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
          .map((v) => v.innerText.trim());
      return {
        job: s.base.id,
        mode: s.mode,
        cam: s.cam,
        pilot: s.pilot,
        pattern: s.pattern,
        tip: [s.tip.x, s.tip.y, s.tip.z, s.tip.fore],
        t: s.t,
        joints: [swing.a, boom.a, stick.a, bucket.a],
        hot: on('#shortcuts kbd'),
        hands: on('#hands kbd'),
        active: on('#hands .held kbd, #hands kbd.held'),
        current: on('#next-key kbd'),
        keys: Object.keys(s.drive.keys),
        peek: s.drive.peek,
        damage: s.cracks,
        seed: s.seed,
        tool: s.tool,
        xray: s.xray,
        notes: s.msg,
        pressed: s.drive.active,
        overlays: on('#overlay h1'),
      };
    });
  await open('?qa&batch&menu');
  await key('f');
  let state = await sample();
  assert.equal(state.job, 'free');
  assert.equal(state.mode, 'play');
  assert.equal(state.pilot, 'pro');
  assert.equal(state.cam, 'cab');
  assert.equal(state.pattern, 'ISO');
  const needed = ['C', 'M', 'P', 'Tab', 'R', 'B', 'H', 'V', 'N'];
  for (const k of needed) assert.ok(state.hot.includes(k), 'Global cap ' + k + ' in ' + state.hot.join(' '));
  for (const k of 'AWDSIJKL') assert.ok(state.hands.includes(k), 'Hand cap ' + k);
  const rest = state.joints;
  await hold('i', 0.53, 'hud', false);
  state = await sample();
  assert.ok(state.joints[1] > rest[1] + 0.055);
  assert.ok(state.active.includes('I'));
  if (process.env.CAPTURE) {
    await advance(0, true);
    await snap('free-iso');
  }
  await page.keyboard.up('i');
  await advance(0.82, 'hud');
  await key('p');
  state = await sample();
  assert.equal(state.pattern, 'SAE');
  const start = state.joints;
  await hold('ArrowDown', 0.34, 'hud', false);
  state = await sample();
  assert.ok(state.joints[2] < start[2] - 0.024);
  assert.ok(Math.abs(state.joints[1] - start[1]) < 0.001);
  assert.ok(state.active.includes('K') || state.active.includes('↓'));
  await page.keyboard.up('ArrowDown');
  await advance(0.3, 'hud');
  const before = await sample();
  await key('m');
  state = await sample();
  assert.equal(state.pilot, 'junior');
  assert.deepEqual(state.tip, before.tip);
  assert.ok(state.hands.includes('Space') && state.hands.includes('E'));
  assert.ok(!state.hands.includes('J'));
  for (const [key, cap, sign] of [
    ['ArrowUp', '↑', 1],
    ['ArrowDown', '↓', -1],
  ]) {
    const start = await sample();
    await hold(key, 0.44, 'hud', false);
    const moved = await sample();
    assert.ok((moved.tip[1] - start.tip[1]) * sign > 0.2, 'Junior height ' + key);
    assert.ok(Math.abs(moved.tip[3] - start.tip[3]) < 0.04);
    assert.ok(moved.active.includes(cap) && moved.hands.includes('W') && moved.hands.includes('S'));
    await page.keyboard.up(key);
    await advance(0.5, 'hud');
  }
  await key('h');
  assert.match(await page.locator('.altKeys').first().innerText(), /↑.*↓.*height/);
  await key('Escape');
  state = await sample();
  await hold('w', 0.61, 'hud', false);
  const after = await sample();
  assert.ok(after.tip[3] > state.tip[3] + 0.63);
  assert.ok(Math.abs(after.tip[1] - state.tip[1]) < 0.04);
  await page.keyboard.up('w');
  if (process.env.CAPTURE) {
    await advance(0, true);
    await snap('free-junior');
  }
  await hold('v', 0.09, 'hud', false);
  assert.ok((await sample()).peek);
  await page.keyboard.up('v');
  await advance(0.13, 'hud');
  assert.ok(!(await sample()).peek);
  await hold('ShiftLeft+a', 0.2, 'hud', false);
  const angle = (await sample()).joints[0];
  await key('c');
  await advance(0.23, 'hud');
  state = await sample();
  assert.equal(state.cam, 'chase');
  assert.ok(state.active.includes('A') && state.active.includes('Shift'));
  assert.ok(state.joints[0] > angle, 'The current stroke continues through a camera change');
  await page.keyboard.up('a');
  await page.keyboard.up('ShiftLeft');
  await advance(0.48, 'hud');
  await key('c');
  assert.equal((await sample()).cam, 'cab');
  await key('Tab');
  state = await sample();
  assert.equal(state.mode, 'play');
  assert.equal(state.xray, false);
  assert.match(state.notes, /unlock|locked|finish/i);
  await key('h');
  state = await sample();
  assert.notEqual(state.mode, 'play');
  const pause = state.t;
  await hold('w', 0.32, 'hud');
  assert.equal((await sample()).t, pause);
  await key('Escape');
  assert.equal((await sample()).mode, 'play');
  await key('b');
  assert.equal((await sample()).mode, 'journal');
  await key('Escape');
  state = await sample();
  if (state.mode === 'journal') {
    await key('Escape');
    state = await sample();
  }
  assert.equal(state.mode, 'play');
  assert.ok(!state.pressed);
  await key('m');
  assert.equal((await sample()).pattern, 'SAE');
  const j0 = (await sample()).joints[3];
  await hold('j', 0.36, 'hud');
  assert.ok((await sample()).joints[3] < j0);
  assert.equal((await sample()).mode, 'play', 'J should curl');
  await key('r');
  state = await sample();
  assert.equal(state.job, 'free');
  assert.equal(state.mode, 'play');
  assert.notEqual(state.seed, before.seed);
  assert.equal(state.pattern, 'SAE');
  assert.equal(state.pilot, 'pro');
  assert.deepEqual(state.keys, []);
  console.log(
    'Title to Free dig with ISO, SAE, held keycaps, arrow mirrors, Junior, peek, chase, X-ray lock, help, journal, restart.',
  );

  // The new advisor must keep the full-speed pull until the reach is
  // close. Check the change to a fine pull, then intentionally overshoot
  // and confirm that both the key and the goal reverse.
  await advance(0);
  await page.evaluate(() => {
    __level('pothole', { seed: 66, pilot: 'pro', pattern: 'ISO' });
  });
  for (const [keys, ticks] of [
    ['ShiftLeft+a', 27],
    ['l', 27],
    ['ShiftLeft+l', 99],
  ]) {
    await advance(22 / 60);
    await hold(keys, ticks / 60);
  }
  await advance(22 / 60);
  await hold('ShiftLeft+s', 5 / 60, true, false);
  state = await sample();
  assert.deepEqual(state.current, ['S']);
  assert.ok(state.active.includes('Shift') && state.active.includes('S'));
  await advance(6 / 60, true);
  state = await sample();
  assert.deepEqual(state.current, ['Shift', 'S']);
  assert.ok(state.active.includes('Shift') && state.active.includes('S'));
  const readLine = () =>
    page.locator('#next-key').evaluate((el) =>
      [...el.childNodes]
        .map((n) => n.textContent)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    );
  const line = await readLine();
  assert.ok(line.split(' ').length <= 8, line);
  assert.match(line, /pull the stick in/i);
  await advance(108 / 60, true);
  assert.deepEqual((await sample()).current, ['Shift', 'W']);
  const reverse = await readLine();
  assert.ok(reverse.split(' ').length <= 8, reverse);
  assert.match(reverse, /far edge/i);
  if (process.env.CAPTURE) await snap('far-edge');
  await page.keyboard.up('s');
  await page.keyboard.up('ShiftLeft');
  console.log('Chinatown coarse pull, fine pull and reversal.', line, reverse);

  // The work order, help sheet, on-arm prompt and actual movement must
  // agree independently of the bindings used by the scripted driver.
  await open('?qa&batch&menu');
  await key('o');
  await key('3');
  const gradeKeys = () => page.locator('#overlay .tips li:first-child kbd').allTextContents();
  assert.deepEqual(await gradeKeys(), ['S', 'K']);
  await key('p');
  assert.deepEqual(await gradeKeys(), ['K', 'S']);
  await key('p');
  await key('Enter');
  for (const [pattern, up, down, lift, lower] of [
    ['ISO', 'I', 'K', 'ArrowUp', 'ArrowDown'],
    ['SAE', 'W', 'S', 'w', 's'],
  ]) {
    if (pattern === 'SAE') await key('p');
    await key('h');
    const help = await page.locator('.moveGrid > *').allTextContents();
    const boom = help.indexOf('Boom');
    assert.ok(boom >= 0);
    assert.deepEqual(help.slice(boom + 1, boom + 3), [up + ' up', down + ' down']);
    await key('Escape');
    const rest = await sample();
    assert.equal(rest.pattern, pattern);
    await hold(lift, 0.36, 'hud', false);
    const raised = await sample();
    assert.ok(raised.joints[1] > rest.joints[1] + 0.02);
    assert.ok(raised.active.includes(pattern === 'ISO' ? '↑' : up));
    await page.keyboard.up(lift);
    await advance(0.9, 'hud');
    const top = await sample();
    await hold(lower, 0.36, 'hud', false);
    const lowered = await sample();
    assert.ok(lowered.joints[1] < top.joints[1] - 0.02);
    assert.ok(lowered.active.includes(pattern === 'ISO' ? '↓' : down));
    assert.ok(Math.abs(lowered.joints[2] - rest.joints[2]) < 0.001);
    await page.keyboard.up(lower);
    await advance(0.9, 'hud');
  }
  console.log('Grade prompts, H help, ISO arrows and SAE W/S agree on boom up and down.');
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await browserTest(checkControls);
