// Unmodified game entry with the real display clock. No level jump,
// simulation helper, mocked time or forced frame. Listen at the WebAudio
// boundary and time the first submission separately from software drawing.
import { browserTest } from './seat-browser.mjs';
import assert from 'node:assert/strict';

await browserTest(
  async ({ page, open, snap }) => {
    const press = (k) => page.keyboard.press(k);
    await page.addInitScript(() => {
      const log = (window.playLog = { sounds: [], loops: [], submitted: 0, entered: 0 });
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const event = { seconds: this.buffer?.duration, state: this.context.state };
        (this.loop ? log.loops : log.sounds).push(event);
        return start.apply(this, args);
      };
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.code === 'Enter' && !log.entered) log.entered = performance.now();
        },
        true,
      );
      const observer = new MutationObserver(() => {
        if (!log.entered || !window.__state || !window.__tris || !document.querySelector('#next-key kbd'))
          return;
        log.submitted = performance.now() - log.entered;
        observer.disconnect();
      });
      observer.observe(document, { subtree: true, childList: true });
    });
    await open('');
    const mode = () => page.evaluate(() => __state().mode);
    assert.equal(await mode(), 'title');
    assert.equal(await page.evaluate(() => typeof window.__advance), 'undefined');
    assert.equal(await page.locator('button[data-action="select-pro"]').getAttribute('aria-pressed'), 'true');
    if (process.env.CAPTURE) await snap('title');
    await press('Enter');
    await page.waitForFunction(
      () => __state().mode === 'play' && __tris > 0 && document.querySelector('#next-key kbd'),
    );
    const first = await page.evaluate(() => {
      const s = __state();
      return {
        stage: s.lesson.stage,
        cam: s.cam,
        job: s.base.id,
        key: document.getElementById('next-key').innerText.replace(/\s+/g, ' '),
        a: s.joints.boom.a,
        calls: __calls,
        tris: __tris,
        ms: Math.round(playLog.submitted),
      };
    });
    assert.equal(first.stage, 0);
    assert.equal(first.cam, 'cab');
    assert.equal(first.job, 'meet');
    assert.equal(await page.locator('#next-key kbd').innerText(), 'I');
    assert.match(first.key, /raise the boom/i);
    assert.ok(first.ms > 0 && first.calls > 0 && first.tris > 10000);
    console.log('First submitted lesson frame in this process', first);
    if (process.env.CAPTURE) await snap('cab');
    await page.keyboard.down('i');
    await page.waitForFunction((a) => __state().joints.boom.a > a + 0.02, first.a);
    await page.waitForFunction(() => __state().lesson.stage > 0);
    await page.keyboard.up('i');
    await page.waitForFunction(() => playLog.sounds.length > 0 && playLog.loops.length >= 2);
    const audio = await page.evaluate(() => playLog);
    assert.ok(audio.loops.some((s) => s.state === 'running' && s.seconds > 0));
    await press('Escape');
    assert.equal(await mode(), 'pause');
    const before = await page.evaluate(() => __state().t);
    await press('d');
    assert.equal(await page.evaluate(() => __state().t), before);
    await press('Escape');
    await page.waitForFunction((t) => __state().t > t, before);
    await press('m');
    assert.equal(await page.evaluate(() => __state().pilot), 'junior');
    await press('c');
    assert.equal(await page.evaluate(() => __state().cam), 'chase');
    await press('b');
    assert.equal(await mode(), 'journal');
    await press('Escape');
    if ((await mode()) === 'journal') await press('Escape');
    assert.equal(await mode(), 'play');
    await press('Escape');
    console.log(
      'Live keyboard, hydraulic motion, pause, switch, chase and journal. WebAudio',
      audio.loops.length,
      'loops and',
      audio.sounds.length,
      'effects.',
    );
  },
  { size: process.env.SIZE || '1280x800', local: true },
);
