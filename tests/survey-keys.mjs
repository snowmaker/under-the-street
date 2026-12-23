import { browserTest } from './seat-browser.mjs';
import { pathToFileURL } from 'node:url';
import { driveTicket } from './autopilot.mjs';
import { assertTrace } from './replay-keys.mjs';
import assert from 'node:assert/strict';
// Exercise the actual post-shift transition, particularly jobs without
// grade rectangles. The camera QA shortcut cannot substitute for Tab.
export async function surveyKeys(env) {
  const { page, open, advance, snap } = env;
  const key = (code) => page.keyboard.press(code);
  const mode = () => page.evaluate(() => __state().mode);
  const draw = async (name, secs = 0) => {
    await advance(secs, true);
    if (process.env.CAPTURE && name) await snap(name);
    await advance(0, false);
  };
  await open('?qa&batch&menu&seed=142&uncover');
  for (const id of (process.env.JOBS || 'meet dunk tires pins').split(' ')) {
    const job = { id, seed: 142, pilot: 'pro' };
    if (id === 'meet') await key('Enter');
    else
      await page.evaluate((o) => {
        __level(o.id, o);
      }, job);
    const r = driveTicket(job);
    await key('Tab');
    assert.equal(await mode(), 'play');
    await assertTrace(env, r);
    await advance(2);
    assert.equal(await mode(), 'result');
    await key('Tab');
    await draw(id, 2.2);
    assert.equal(await mode(), 'xray');
    const report = await page.evaluate(() => {
      const keys = Array.from(document.querySelectorAll('.sectools kbd'), (el) => el.textContent);
      const tags = Array.from(document.querySelectorAll('#mapStories button')).filter(
        (el) => el.getClientRects().length,
      );
      return {
        keys,
        tags: tags.length,
        seed: __state().seed,
        cam: __state().cam,
        closed: __state().revealing,
        labels: document.querySelector('#legend').hidden,
        tri: __tris,
      };
    });
    assert.deepEqual(report.keys, ['L', 'D', 'B', 'Tab', 'Esc']);
    assert.equal(report.seed, 142);
    assert.ok(!report.closed && !report.labels && report.tags > 0 && report.tri > 0, JSON.stringify(report));
    if (id === 'meet') {
      await key('l');
      await advance(0, 'hud');
      assert.ok(await page.locator('#legend').isHidden());
      await key('l');
      await key('d');
      await draw('lesson-deep');
      assert.equal(await page.evaluate(() => __state().cam), 'deep');
      await key('ArrowRight');
      const picked = await page.evaluate(() => document.activeElement?.dataset.action);
      assert.ok(picked?.startsWith('story-'));
      await key('Enter');
      assert.equal(await mode(), 'journal');
      await key('Escape');
      assert.equal(await mode(), 'xray');
    }
    await key('Tab');
    assert.equal(await mode(), 'post');
    await key('Escape');
    assert.equal(await mode(), 'result');
    console.log(id, report.tags, 'labels', report.cam, report.tri, 'triangles, return to report');
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await browserTest(surveyKeys);
