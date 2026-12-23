// Open a completed FiDi section by keyboard and navigate its real labels.
import { browserTest } from './seat-browser.mjs';
import { assertTrace } from './replay-keys.mjs';
import { driveTicket } from './autopilot.mjs';
import { testStories } from './section-stories.mjs';
await browserTest(async (env) => {
  const { open, page, advance, out } = env;
  await open('?qa&batch&level=trust&seed=142');
  const r = driveTicket({ id: 'trust', pilot: 'pro', seed: 142 });
  await assertTrace(env, r);
  await advance(2.08);
  await page.keyboard.press('Tab');
  await advance(2.6, true);
  if (await page.evaluate(() => __state().cam !== 'deep')) {
    await page.keyboard.press('d');
    await advance(0.8, true);
  }
  await testStories(page, out);
});
