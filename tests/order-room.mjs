// Isolate the printed job tickets so all sizes can run on one browser
// without loading a new map or rendering a WebGL frame on the shared host.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { launchBrowser } from './browser-launch.mjs';
import { simulation } from '../src/simulation.js';
import { orders } from '../src/panels.js';
const sizes = [
  '320x568',
  '344x640',
  '360x640',
  '375x667',
  '390x844',
  '430x932',
  '480x852',
  '520x315',
  '560x315',
  '568x320',
  '568x360',
  '560x375',
  '560x430',
  '560x480',
  '585x539',
  '586x540',
  '610x364',
  '614x449',
  '640x360',
  '643x361',
  '667x375',
  '780x360',
  '800x450',
  '810x540',
  '820x460',
  '844x390',
  '854x480',
  '911x461',
  '912x512',
  '896x414',
  '920x600',
  '960x540',
  '970x558',
  '976x550',
  '976x551',
  '1000x650',
  '1024x576',
  '1024x768',
  '1104x621',
  '1141x642',
  '1180x665',
  '1280x720',
  '1440x810',
  '1920x1080',
];
const dir = process.env.OUT || 'shots/tickets';
mkdirSync(dir, { recursive: true });
const browser = await launchBrowser();
const g = simulation(),
  S = g.load(4, { seed: 708, shift: 19 });
const css = readFileSync('web/index.html', 'utf8').match(/<style>(.*)<\/style>/s)[1];
const html = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style>';
const ratings = [{}, { grade: 3, feel: 3, pothole: 2, trust: 3, night: 321 }];
let count = 0,
  tight = Infinity;
const issues = [];
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({ isMobile: touch, hasTouch: touch });
    for (let i = 0; i < 2; i++) {
      await p.setContent(
        '<!doctype html>' +
          html +
          '<main><div id="overlay" class="orders">' +
          orders(S, { best: { night: 0, ...ratings[i] } }) +
          '</div></main>',
      );
      for (const size of sizes) {
        const [width, height] = size.split('x').map(Number);
        await p.setViewportSize({ width, height });
        const result = await p.evaluate(() => {
          const body = document.querySelector('.bodyPaper');
          const br = body.getBoundingClientRect();
          const list = [];
          const ticket = [...document.querySelectorAll('.ticket')];
          for (const button of ticket) {
            const r = button.getBoundingClientRect();
            if (
              r.left < br.left ||
              r.right > br.right + 1 ||
              button.scrollWidth > r.width + 1 ||
              r.bottom > br.bottom + 1
            )
              list.push([
                button.dataset.action,
                'clipped',
                +(r.bottom - br.bottom).toFixed(1),
                button.scrollWidth - Math.round(r.width),
              ]);
            if (!button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
              list.push([button.dataset.action, 'center']);
          }
          return { min: Math.min(...ticket.map((t) => t.offsetHeight)), list };
        });
        if (result.list.length) issues.push([touch, i, size, ...result.list]);
        tight = Math.min(tight, result.min);
        if (process.env.PROOF && touch && i === 1 && ['320x568', '560x315', '1024x576'].includes(size))
          await p.screenshot({ path: dir + '/saved-' + size + '.jpg', quality: 94 });
        count++;
      }
    }
    await p.close();
  }
} finally {
  await browser.close();
}
console.log(
  'Work orders',
  count,
  'lists',
  count * 5,
  'tickets, least height',
  tight,
  issues.length,
  'problems',
);
for (const item of issues.slice(0, 14)) console.log(JSON.stringify(item));
assert.equal(issues.length, 0);
assert.ok(tight >= 44);
