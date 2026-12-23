import { laptops } from './mac-sizes.mjs';
// Open the journal from the title. All drawings and paragraphs should
// be available even on an offline device before WebGL starts.
import assert from 'node:assert/strict';
import { launchBrowser } from './browser-launch.mjs';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const out = process.env.OUT || 'shots/pages';
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const faults = [];
  p.on('request', (r) => {
    if (!r.isNavigationRequest() && !/^(data|blob):/.test(r.url())) faults.push(r.url());
  });
  p.on('pageerror', (e) => faults.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') faults.push(e.text());
  });
  const url = process.env.LOCAL
    ? pathToFileURL(resolve('web/index.html')).href
    : 'http://127.0.0.1:8793/index.html';
  await p.goto(url);
  assert.ok(await p.locator('.frontSound kbd').isVisible());
  await p.keyboard.press('n');
  assert.equal(await p.locator('body').getAttribute('data-muted'), 'true');
  await p.keyboard.press('n');
  assert.equal(await p.locator('body').getAttribute('data-muted'), 'false');
  await p.keyboard.press('b');
  assert.equal(await p.evaluate(() => __state().mode), 'journal');
  assert.equal(await p.locator('.closeBook kbd').innerText(), 'B');
  const pos = () => p.locator('article').evaluate((a) => [a.scrollTop, a.scrollHeight - a.clientHeight]);
  const seen = new Set();
  let scrolled = 0;
  for (let i = 0; i < 17; i++) {
    seen.add(await p.locator('article').getAttribute('data-id'));
    const [start, max] = await pos();
    assert.equal(start, 0);
    if (max > 2) {
      await p.keyboard.press('ArrowDown');
      assert.ok((await pos())[0] > 0);
      await p.keyboard.press('ArrowUp');
      assert.equal((await pos())[0], 0);
      await p.keyboard.press('PageDown');
      assert.ok((await pos())[0] > 0);
      await p.keyboard.press('PageUp');
      assert.equal((await pos())[0], 0);
      await p.keyboard.press('End');
      assert.ok(Math.abs((await pos())[0] - max) < 2);
      await p.keyboard.press('Home');
      assert.equal((await pos())[0], 0);
      scrolled++;
    }
    await p.keyboard.press('ArrowRight');
  }
  assert.equal(seen.size, 17);
  assert.equal(scrolled, 0, 'Each entry should fit on one laptop page');
  const first = await p.locator('article').getAttribute('data-id');
  await p.keyboard.press('ArrowLeft');
  assert.notEqual(await p.locator('article').getAttribute('data-id'), first);
  await p.keyboard.press('b');
  assert.equal(await p.evaluate(() => __state().mode), 'title');
  await p.keyboard.press('b');
  console.log('All 17 entries paged with the keyboard. N muted and restored audio.');
  const errors = [];
  for (const [width, height] of laptops) {
    await p.setViewportSize({ width, height });
    const { bad, scroll, offset, lines } = await p.evaluate(() => {
      const bad = [],
        entries = [...document.querySelectorAll('.entry')].map((b) => b.dataset.action);
      let scroll = 0,
        offset = 0,
        lines = 1e3;
      for (const key of entries) {
        document.querySelector('button[data-action="' + key + '"]').click();
        const q = (s) => document.querySelector(s);
        const page = q('.leaf article');
        if ('card-' + page.dataset.id !== key) bad.push([key, 'wrong card', page.dataset.id]);
        if (q('.folio').clientHeight > 19) bad.push([key, 'wrapped folio']);
        const rect = (e) => e.getBoundingClientRect();
        const prose = q('.prose p'),
          remark = rect(prose);
        const body = rect(page),
          over = page.scrollHeight - page.clientHeight;
        const shown = (body.bottom - remark.top) / parseFloat(getComputedStyle(prose).lineHeight);
        lines = Math.min(lines, shown);
        if (over > 2) {
          scroll++;
          offset = Math.max(offset, over);
        }
        if (innerWidth >= 1280 && innerHeight >= 720 && over > 2) bad.push([key, 'excess', over]);
        const bar = q('.leafBottom');
        if (bar.scrollWidth > bar.clientWidth + 1) bad.push([key, 'overflow on Source']);
        if (over > 2 !== page.classList.contains('moreText')) bad.push([page.dataset.id, 'scroll cue']);
        if (innerWidth > 470 && innerHeight < 475 && shown < 2)
          bad.push([page.dataset.id, 'first lines', shown]);
        for (const e of ['.plate', '.prose', '.prose h2', '.tag', '.leafBottom a', '.flip', '.closeBook']) {
          const a = q(e),
            r = rect(a);
          if (r.left < body.left - 0.01 || r.right > body.right + 0.01 || r.width < 2 || r.height < 2)
            bad.push([page.dataset.id, e, r.x, r.width]);
        }
        if (page.scrollWidth > page.clientWidth + 1) bad.push([page.dataset.id, 'overflow']);
      }
      if (entries.length !== 17 || window.__tris > 0) bad.push([entries.length, window.__tris]);
      return { bad, scroll, offset, lines };
    });
    console.log(
      width,
      height,
      'pages to scroll',
      scroll,
      'max',
      offset,
      'px. Rows visible before scroll',
      lines.toFixed(1),
    );
    if (bad.length) errors.push([width, height, bad]);
    if (width === 1280 || width === 1728) {
      await p.evaluate(() => document.querySelector('[data-action=card-ship]').click());
      await p.screenshot({
        path: out + '/page-' + width + '.jpg',
        type: 'jpeg',
        quality: 91,
        animations: 'disabled',
      });
      await p.keyboard.press('End');
      await p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
      if (await p.locator('article').evaluate((a) => a.classList.contains('moreText')))
        errors.push([width, height, 'stale cue']);
    }
  }
  assert.deepEqual(faults, []);
  assert.deepEqual(errors, []);
  console.log(
    '68 layouts across 17 stories. All captions readable, sources and paging controls within reach.',
  );
} finally {
  await browser.close();
}
