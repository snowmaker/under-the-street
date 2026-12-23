import assert from 'node:assert/strict';
import { district } from '../src/districts.js';
import { tape } from './tape.mjs';

// Simulate full shifts via the public clock. Use actual menu actions for
// weather changes and progression. Collapse intermediate renders on the host.
export async function verifyCampaign(page, outdir) {
  const status = () =>
    page.evaluate(() => {
      const s = __state();
      return {
        i: s.i,
        seed: s.seed,
        mode: s.mode,
        scene: s.scKey,
        rain: !!s.scene.rain,
        fog: !!s.scene.fogLook,
        shift: s.shift,
        streak: s.streak,
        stars: s.stars,
      };
    });
  await page.evaluate(() =>
    __batch(() => {
      __level('grade', { seed: 881, start: false });
    }),
  );
  await page.getByRole('button', { name: 'Rain · Hard' }).click();
  let start = await status();
  assert.ok(start.rain && start.seed === 881 && start.mode === 'intro');
  await page.getByRole('button', { name: 'Fog', exact: true }).click();
  start = await status();
  assert.ok(!start.rain && start.fog && start.seed === 881);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  start = await status();
  assert.ok(!start.rain && !start.fog && start.seed === 881);
  await page.getByRole('button', { name: 'Work orders', exact: true }).click();
  assert.equal(await page.locator('.ticket').count(), 5);
  await page.locator('[data-action="order-0"]').click();
  start = await status();
  assert.notEqual(start.seed, 881);
  const visited = [];
  for (let turn = 0; turn < 7; turn++) {
    const job = await status();
    assert.equal(job.mode, 'intro');
    assert.equal(job.i, Math.min(4, turn));
    assert.equal(job.shift, Math.max(0, turn - 3));
    const block = district(job.scene);
    assert.notEqual(block, visited.at(-1));
    visited.push(block);
    const t = tape(job);
    const result = await page.evaluate(
      ({ sec, entries }) =>
        __batch(() => {
          const action = (name) => document.querySelector('button[data-action="' + name + '"]').click();
          action('start');
          const s = __state();
          const active = s.mode === 'play' && s.started;
          action('xray');
          const locked = !__state().xray && s.msg.includes('unlock');
          __sim(sec, entries);
          __sim(2.1, { down: false });
          if (__state().mode !== 'result') action('result');
          const report = !!document.querySelector('.report .stars');
          return {
            active,
            locked,
            stars: s.stars,
            clock: s.clock,
            report,
            streak: s.streak,
            cracks: s.cracks,
          };
        }),
      t,
    );
    assert.ok(result.active && result.locked && result.report, JSON.stringify(result));
    assert.ok(result.stars === t.stars && result.cracks === t.cracks);
    assert.ok(Math.abs(result.clock - t.clock) < 0.021);
    if (turn >= 4) assert.equal(result.streak, turn - 3);
    console.log(
      'Browser campaign:',
      job.i + 1,
      job.shift,
      job.scene,
      job.seed,
      result.stars,
      'stars',
      result.streak,
      'clean.',
      await page.evaluate(() => __resources()),
    );
    if (turn === 6) break;
    if (turn === 3) {
      await page.keyboard.press('Tab');
      assert.equal((await status()).mode, 'xray');
      await page.locator('button[data-action="result"]:visible').click();
      assert.equal((await status()).mode, 'result');
    }
    await page.locator('button[data-action="next"]:visible').click();
    assert.notEqual((await status()).seed, job.seed);
  }
  assert.equal(new Set(visited).size, 6, visited.join(', '));
  console.log('Seven jobs across six districts', visited.join(' / '));
  await page.screenshot({ path: outdir + '/verified-run.jpg', quality: 91, animations: 'disabled' });
  await page.getByRole('button', { name: 'Work orders', exact: true }).click();
  assert.equal(await page.locator('.ticket .stars').count(), 4);
  assert.match(await page.locator('.ticket .scoreText').innerText(), /3/);
  await page.keyboard.press('Escape');
  assert.equal((await status()).mode, 'result');
  console.log(
    'Browser verified weather choices, job picker, contact scores, X-ray lock, report navigation and 3 clean Night Shifts.',
  );
}
