// Render a rain-filled slot and a real main strike through the same
// keyboard and simulation loop as the downloadable build.
import { browserTest } from './seat-browser.mjs';
import { replayKeys } from './replay-keys.mjs';
import { breakLine } from './strike-player.mjs';
import { ticket } from './work-player.mjs';
import { gradingPass, truckCycle } from './keyboard-player.mjs';
import { moveTool, draw } from './crew-player.mjs';
import assert from 'node:assert/strict';
export async function fieldReplay(env) {
  const { page, open, advance, snap, hold } = env;
  const drawView = async (t, id) => {
    await advance(t, true);
    if (process.env.CAPTURE) await snap(id);
    const status = await page.evaluate(() => {
      const s = __state();
      return {
        id: s.base.id,
        stars: s.stars,
        t: s.t,
        tool: s.tool,
        last: s.impact?.id,
        caves: s.caves || 0,
        active: s.water,
        count: s.field.changed.length,
        calls: __calls,
        tris: __tris,
      };
    });
    console.log(id, status.id, status.t.toFixed(2), status.tool, status.calls, status.tris, status.count);
    await advance(0);
    return status;
  };
  await open('?qa&batch&level=trust&seed=142');
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.press('Digit3');
  await advance(0.06, 'hud');
  assert.ok(
    await page.evaluate(
      () => __state().drive.fine && !!document.querySelector('#hands [data-code=Shift].held'),
    ),
  );
  await page.keyboard.up('ShiftLeft');
  await advance(0.05);
  assert.equal(await page.evaluate(() => __state().tool), 3);
  await hold('Space', 0.85);
  assert.ok(await page.evaluate(() => __state().cart.passes === 1));
  await hold('Shift+Digit2', 0.05);
  assert.equal(await page.evaluate(() => __state().tool), 2);
  await hold('Shift+Digit1', 0.05);
  assert.equal(await page.evaluate(() => __state().tool), 1);
  const opts = { seed: 7, rain: true, pilot: 'pro' };
  const r = ticket('pothole', opts),
    { s, p } = r;
  await page.evaluate((o) => __level('pothole', o), opts);
  const x = s.objs.find((o) => o.mark && o.id === 'water').mark.x;
  gradingPass(s, p, x, { altitude: -0.655 });
  const lift = p.duration;
  truckCycle(s, p);
  p.press('2', 4);
  moveTool(s, p, x, (s.box.z1 + s.box.z2) * 0.5);
  draw(s, p, 13);
  while (!s.caves && s.t < 300) p.press('', 5);
  assert.ok(s.caves);
  r.release();
  await replayKeys(env, p, {
    captures: process.env.CAPTURE
      ? [
          [lift - 22, 'blade'],
          [p.duration - 91, 'pool'],
        ]
      : [],
  });
  const rain = await drawView(0.37, 'bank');
  assert.ok(rain.active > 0 && rain.caves === 1);
  const b = breakLine('water');
  await page.evaluate(
    (seed) => __level('night', { scene: 'fidi', seed, rain: false, shift: 6, pilot: 'pro' }),
    b.s.seed,
  );
  await replayKeys(env, b.p);
  const br = await drawView(0.15, 'water');
  assert.equal(br.last, 'water');
  await hold('i', 0.62);
  await drawView(0.08, 'break');
  const hit = await page.evaluate(() => __state().impact);
  assert.ok(Math.abs(hit.z - b.s.impact.z) < 0.0001);
  assert.equal(hit.type, 'crack');
  assert.ok(hit.speed > 3.6);
  console.log('Tool changes with Shift held, active slide and main strike passed.');
}
await browserTest(fieldReplay);
