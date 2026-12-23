import { writeFileSync } from 'node:fs';
import { launchBrowser } from './browser-launch.mjs';
import assert from 'node:assert/strict';
import { result } from '../src/panels.js';
import { simulation } from '../src/simulation.js';
import { summit } from '../src/towers.js';
import { projection } from './cameras.mjs';

// Check CSS at the real Three.js tape positions. Loading the production markup
// once keeps this sweep independent of raster speed on the shared machine.
const browser = await launchBrowser();
const sizes = [
  '320x568',
  '344x660',
  '360x640',
  '375x667',
  '390x844',
  '414x896',
  '430x932',
  '457x823',
  '480x852',
  '560x315',
  '568x320',
  '640x360',
  '640x480',
  '643x360',
  '667x375',
  '678x417',
  '744x390',
  '780x360',
  '800x450',
  '800x600',
  '800x539',
  '810x540',
  '820x460',
  '844x390',
  '854x480',
  '911x461',
  '912x512',
  '896x414',
  '920x600',
  '900x800',
  '960x540',
  '970x558',
  '976x550',
  '976x551',
  '992x554',
  '1000x650',
  '1024x576',
  '1024x768',
  '1120x630',
  '1104x621',
  '1141x642',
  '1180x665',
  '1280x720',
  '1440x810',
  '1920x1080',
];
const reports = [0, 1, 2, 3, 4].map((level) => {
  const g = simulation(),
    S = g.load(level, { shift: 12, seed: 799 });
  g.start();
  Object.assign(S, {
    stars: 1,
    fines: 110000,
    clock: Math.max(242, S.spec.par + 12.1),
    streak: 11,
    progress: 0.8765,
    acc: 0.9172,
    late: true,
    overdig: 134,
    scrapes: 2,
  });
  if (level)
    S.impact = {
      id: level === 1 ? 'gas' : level === 4 ? 'awss' : 'electric',
      type: level === 4 ? 'touch' : 'scrape',
      speed: level === 4 ? 33 : 87,
    };
  return result(S, { best: { night: 27 } });
});
let panels = 0,
  lips = 0,
  lipMiss = 0;
const metrics = [];
let probes = 0,
  blocked = 0,
  bad = [],
  worst = Infinity;
try {
  const src = await browser.newPage();
  await src.goto('http://127.0.0.1:8793/index.html?qa&batch&level=night&seed=440&shift=9');
  const html = await src.evaluate(() => {
    __level('night', { seed: 440, scene: 'fidi', rain: true, shift: 9 });
    const root = document.getElementById('ui');
    root.className = 'play';
    root.hidden = false;
    return (
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      document.querySelector('style').textContent +
      '</style><body data-mode="play">' +
      root.outerHTML
    );
  });
  await src.close();
  for (const hasTouch of [true, false]) {
    const page = await browser.newPage({ hasTouch });
    await page.setContent(html);
    await page.evaluate((forms) => {
      const deck = document.createElement('div');
      deck.id = 'overlay';
      document.body.append(deck);
      deck.innerHTML = forms.join('');
      for (const form of deck.children) form.style.cssText = 'position:absolute;inset:0';
    }, reports);
    for (const name of sizes) {
      let [width, height] = name.split('x').map(Number);
      await page.setViewportSize({ width, height });
      const kit = await page.evaluate(() => {
        const $ = (k) => document.querySelector(k);
        $('#bed').hidden = $('#radio').hidden = true;
        for (const [id, value] of Object.entries({
          streak: '18 clean',
          quality: 'Accuracy 91.9%',
          time: '12:57 AM',
          fine: 'Fines $390,000',
          coverage: '83% / 85%',
          loadN: '100%',
          tankN: '100%',
          speed: '18.8',
        }))
          $('#' + id).textContent = value;
        const rect = (k) => {
          const { left, top, right, bottom } = $(k).getBoundingClientRect();
          return { k, left, top, right, bottom };
        };
        return [1, 2, 3].map((tool) => {
          $('#ui').dataset.tool = tool;
          $('#drain').hidden = tool !== 2;
          $('#twin').hidden = tool !== 1;
          $('#twinMode').textContent = 'Twin stick';
          $('#twin button kbd').textContent = matchMedia('(pointer: coarse)').matches ? 'Exit' : 'T';
          $('#equipName').textContent = tool === 2 ? 'Hydrovac' : 'Ground radar';
          $('#equipState').textContent = tool === 2 ? 'Tank full' : '+5 min';
          $('#equipTip').textContent =
            tool === 2 ? 'Dump the tank to continue.' : 'Click the street to scan.';
          const boxes = [
            '.tablet',
            '.implement',
            '#drain',
            '#twin',
            '.objective',
            '.timeBlock',
            '[data-action=cam]',
            '[data-action=pause]',
          ]
            .map(rect)
            .filter((b) => b.right > 0);
          const problems = [];
          if (tool === 1) {
            const t = rect('#twin button');
            if (
              t.right - t.left < 44 ||
              t.top < 0 ||
              t.bottom > innerHeight ||
              $('#twin button').scrollWidth > $('#twin button').clientWidth + 1
            )
              problems.push('No room for switch');
            $('#quality').textContent = '3 cracks · 12 scrapes';
            if (
              rect('#quality').right > rect('.timeBlock').right + 0.1 ||
              (rect('.account').left < rect('.par').right && rect('.account').top < rect('.par').bottom)
            )
              problems.push('strike count runs out of room');
            $('#quality').textContent = 'Accuracy 91.9%';
          }
          for (const [i, a] of boxes.entries()) {
            if (a.left < -0.1 || a.top < -0.1 || a.right > innerWidth + 0.1 || a.bottom > innerHeight + 0.1)
              problems.push('offscreen ' + a.k);
            for (const b of boxes.slice(i + 1))
              if (
                Math.min(a.right, b.right) > Math.max(a.left, b.left) + 0.1 &&
                Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 0.1
              )
                problems.push(a.k + ' crosses ' + b.k);
          }
          for (const [inner, outer] of [
            ['.speedline small', '.speedline'],
            ['#coverage', '.objective'],
            ['#quality', '.timeBlock'],
            ['#tankN', '.tablet'],
            ['#loadN', '.tablet'],
            ['#equipTip', '.tablet'],
            ['#reveal', '.implement'],
          ]) {
            const a = rect(inner),
              b = rect(outer);
            if (
              a.right &&
              (a.right > b.right + 0.5 ||
                a.bottom > b.bottom + 0.1 ||
                a.left < b.left - 0.1 ||
                a.top < b.top - 0.1)
            )
              problems.push(inner + ' clipped by ' + outer);
          }
          return { tool, boxes, problems };
        });
      });
      if (process.env.METRICS) metrics.push({ width, height, hasTouch, kit });
      const header = await surveyMenu(page, width, height);
      const slips = await page.evaluate(() => {
        const failures = [];
        for (const [i, d] of [...document.querySelectorAll('.report')].entries()) {
          const body = d.querySelector('.bodyPaper'),
            b = body.getBoundingClientRect();
          if (body.scrollWidth > body.clientWidth + 1) failures.push(i + ' side scroll');
          if (d.querySelector('.finalNumbers').getBoundingClientRect().bottom > b.bottom + 3)
            failures.push(i + ' hidden stats');
          for (const el of d.querySelectorAll('button,.topPaper span')) {
            const q = el.getBoundingClientRect();
            if (
              q.top < 0 ||
              q.bottom > innerHeight ||
              q.left < 0 ||
              q.right > innerWidth ||
              el.clientWidth + 2 < el.scrollWidth
            )
              failures.push(i + ' ' + (el.dataset.action || 'masthead') + ' clipped');
          }
        }
        return failures;
      });
      panels += reports.length;
      let miss = 0,
        min = Infinity,
        at = '';
      const problems = new Set([...slips, ...header, ...kit.flatMap((s) => s.problems)]);
      for (const camera of ['operator', 'cab', 'grade']) {
        const screen = projection(camera, width, height);
        {
          let local = 0;
          for (let x = 18; x <= 40; x += 0.25) {
            const p = screen(x, 0, 6.13);
            const hits = kit[0].boxes.filter(
              (b) => p.x > b.left - 2 && p.x < b.right + 2 && p.y > b.top - 2 && p.y < b.bottom + 2,
            );
            lips++;
            if (hits.length) {
              local++;
              lipMiss++;
            }
          }
          if (local)
            console.log('Near saw cut', camera, hasTouch ? 'touch' : 'mouse', name, local, 'under a panel');
        }
        for (const depth of [3, 3.8, 4, 4.2, 4.4, 4.5, 4.6, 4.8, 5]) {
          for (let x = 18; x <= 40; x += 0.25) {
            const p = screen(x, -depth);
            for (const { boxes, tool } of kit.slice(0, 2)) {
              let gap = Math.min(p.x, width - p.x, p.y, height - p.y);
              let hit = 'edge';
              for (const b of boxes) {
                const d = Math.max(b.left - p.x, p.x - b.right, b.top - p.y, p.y - b.bottom);
                if (d < gap) {
                  gap = d;
                  hit = b.k;
                }
              }
              probes++;
              if (gap < min) {
                min = gap;
                at = [camera, x, depth, tool, hit].join('/');
              }
              if (gap < 7) miss++;
            }
          }
        }
      }
      worst = Math.min(worst, min);
      if (miss || problems.size || process.env.VERBOSE)
        console.log(hasTouch ? 'touch' : 'mouse', name, miss, min.toFixed(1) + 'px', at, ...problems);
      if (problems.size) bad.push([name, ...problems]);
      blocked += miss;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
if (process.env.METRICS) writeFileSync(process.env.METRICS, JSON.stringify(metrics));
console.log({ panels, lips, lipMiss, probes, blocked, worst: worst.toFixed(1), layout: bad.length });
assert.equal(blocked, 0);
assert.equal(lipMiss, 0);
assert.deepEqual(bad, []);

// A short landscape display has a very narrow view between the legend
// and the section controls. Measure their real extents against the skyline.
async function surveyMenu(page, width, height) {
  const controls = await page.evaluate(() => {
    const ui = document.getElementById('ui'),
      hint = document.getElementById('storyHint');
    ui.className = 'xray';
    hint.hidden = false;
    const idle = hint.querySelector('span');
    idle.textContent = (matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Select') + ' a label';
    const boxes = ['.sectitle', '.sectools'].map((k) => {
      const { top, left, bottom, right } = document.querySelector(k).getBoundingClientRect();
      return { top, left, bottom, right };
    });
    const visible = idle.getBoundingClientRect().width > 0;
    const clipped = visible && idle.scrollWidth > idle.clientWidth + 1;
    ui.className = 'play';
    hint.hidden = true;
    return { boxes, clipped };
  });
  const problems = [];
  if (controls.clipped) problems.push('idle hint cut off');
  const p = summit(1);
  if (width >= 550)
    for (const cam of ['xray', 'deep']) {
      const { x, y } = projection(cam, width, height)(p.x, p.y + 0.637, p.z);
      const gap = Math.min(
        ...controls.boxes.map((b) => Math.max(b.left - x, x - b.right, b.top - y, y - b.bottom)),
      );
      if (gap < 4)
        problems.push(
          [
            cam,
            'beacon',
            x.toFixed(0),
            y.toFixed(0),
            controls.boxes[0].right.toFixed(0),
            controls.boxes[1].left.toFixed(0),
            gap.toFixed(0),
          ].join('/'),
        );
    }
  return problems;
}
