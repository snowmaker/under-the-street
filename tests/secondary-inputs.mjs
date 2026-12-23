// Browser button/axis events. The machines receive a Gamepad-shaped
// object from navigator or two independent fingers via CDP. No writes to
// game state, arm, field or controls. Use scripts/one-browser.sh.
import { browserTest } from './seat-browser.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export async function peripherals({ page, ctx, open, advance, snap }) {
  await page.addInitScript(() => {
    window.testPad = {
      index: 0,
      connected: true,
      axes: [0, 0, 0, 0],
      mapping: 'standard',
      buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false, touched: false })),
    };
    navigator.getGamepads = () => [window.testPad, null, null, null];
  });
  const sample = () =>
    page.evaluate(() => {
      const s = __state(),
        j = s.joints;
      return {
        arm: [j.swing.a, j.boom.a, j.stick.a, j.bucket.a],
        fore: s.tip.fore,
        height: s.tip.y,
        device: s.drive.device,
        on: s.drive.active,
        fine: s.drive.fine,
        peek: s.drive.peek,
        mode: s.pilot,
        levers: s.drive.levers.slice(),
      };
    });
  async function pad(axes, t, buttons = []) {
    await page.evaluate(
      ([axes, buttons]) => {
        testPad.axes = axes;
        testPad.buttons.forEach((b, i) => {
          b.pressed = buttons.includes(i);
          b.value = Number(b.pressed);
        });
      },
      [axes, buttons],
    );
    await advance(t, 'hud');
    return await sample();
  }
  await open('?qa&batch&level=free');
  const idle = await sample();
  const dead = await pad([0.1, -0.09, 0.06, -0.04], 0.57);
  assert.deepEqual(dead.arm, idle.arm);
  const half = await pad([-0.64, -0.51, -0.47, 0.57], 0.44);
  assert.ok(
    half.arm[0] > 0.056 &&
      half.arm[1] > idle.arm[1] + 0.04 &&
      half.arm[2] > idle.arm[2] + 0.04 &&
      half.arm[3] < idle.arm[3] - 0.042,
    'four axis analog control',
  );
  assert.equal(half.device, 'pad');
  assert.ok(half.levers.every((x) => Math.abs(x) > 0.32 && Math.abs(x) < 0.7));
  const fine = await pad([1, 0, 0, 0], 0.11, [4, 5]);
  assert.ok(fine.peek && fine.fine);
  assert.ok(Math.abs(fine.levers[0] - 0.2) < 0.01);
  await pad([0, 0, 0, 0], 1.3);
  await page.keyboard.press('m');
  const kid = await sample();
  const up = await pad([0, 0, 0, -0.81], 0.5);
  assert.equal(up.mode, 'junior');
  assert.ok(up.height > kid.height + 0.84);
  assert.ok(Math.abs(up.fore - kid.fore) < 0.08);
  await pad([0, 0, 0, 0], 0.52);
  await page.keyboard.press('m');
  await page.keyboard.press('r');
  await advance(0.16, true);
  // A hybrid laptop reports a coarse pointer before anyone uses it.
  // Real keyboard and trackpad input must keep both corners clear.
  const sticks = () => page.locator('.touch-surface:visible').count();
  assert.equal(await sticks(), 0);
  await page.mouse.click(620, 330);
  await page.evaluate(() =>
    document.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true })),
  );
  await advance(0.04, 'hud');
  assert.equal(await sticks(), 0, 'Untrusted or mouse events cannot enable touch controls');
  await page.touchscreen.tap(620, 330);
  await advance(0.04, 'hud');
  assert.equal(await sticks(), 2, 'A trusted touch should bring up both sticks');
  // Each stick can keep its own capture and return without affecting
  // the other. Cancel the remaining contact without a normal lift.
  const bounds = await page.evaluate(() =>
    [...document.querySelectorAll('[data-joystick]')].map((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 };
    }),
  );
  assert.equal(bounds.length, 2);
  const client = await ctx.newCDPSession(page);
  const tap = async (type, points) => {
    const touchPoints = points.map(([id, x, y]) => {
      const b = bounds[id];
      assert.ok(b.r >= 28, 'Touch ring must be finger-sized');
      return { id: id + 1, x: b.x + x * b.r, y: b.y + y * b.r };
    });
    await client.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
  await tap('touchStart', [[0, 0, 0]]);
  await tap('touchStart', [
    [0, 0, 0],
    [1, 0, 0],
  ]);
  const rest = await sample();
  await tap('touchMove', [
    [0, -0.84, -0.67],
    [1, -0.76, 0.77],
  ]);
  await advance(0.39, process.env.CAPTURE ? true : 'hud');
  const both = await sample();
  assert.equal(both.device, 'touch');
  assert.ok(both.arm[0] > rest.arm[0] + 0.047 && both.arm[1] > rest.arm[1] + 0.045);
  assert.ok(both.arm[2] > rest.arm[2] + 0.035 && both.arm[3] < rest.arm[3] - 0.045);
  if (process.env.CAPTURE) await snap('two-sticks');
  await tap('touchCancel', []);
  await advance(1, 'hud');
  const reset = await sample();
  assert.ok(!reset.on && reset.levers.every((x) => !x), 'cancel must not stick');
  await page.keyboard.press('m');
  await advance(0, 'hud');
  assert.equal(await sticks(), 0, 'Return to keyboard-only controls');
  await client.detach();
  console.log(
    'Analog dead zone, four-axis blend, shoulder fine and peek, Junior leveling, dual touch and cancel.',
  );
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await browserTest(peripherals, { touch: true, size: process.env.SIZE || '1280x800' });
