import { track } from './track.mjs';
import { launchBrowser } from './browser-launch.mjs';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const outdir = process.env.OUT || 'shots';
const [width, height] = (process.env.SIZE || '1280x720').split('x').map(Number);
const cases = process.argv.slice(2);
// A shot may stop on an impact, a fixed simulation tick or a target
// fraction of the trench cleared, using the same controls as the pilot.
function frameAt(mode, card) {
  if (['pit', 'wall', 'soak', 'survey'].includes(mode)) return 0.765;
  if (!['mixed', 'spaced'].includes(mode) || !card) return 1;
  if (card === 'contact') return (S) => S.impact && S.t - S.hitTime >= 0.12;
  if (/^t[0-9.]+$/.test(card)) {
    const stop = Number(card.slice(1));
    return (S) => S.t + 1e-6 >= stop;
  }
  return Number(card) || 1;
}

mkdirSync(outdir, { recursive: true });
const browser = await launchBrowser();
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width, height },
    ...(process.env.TOUCH ? { hasTouch: true, isMobile: true } : {}),
  });
  page.setDefaultTimeout(120000);
  page.on('crash', () => console.error('Page crashed during capture.'));
  page.on('close', () => {
    if (browser.isConnected() && errors.length) console.error('Page closed with errors.');
  });
  page.on('console', (m) => {
    if (m.type() === 'warning' && /context lost/i.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  page.on('request', (r) => {
    if (!r.isNavigationRequest() && !r.url().startsWith('data:'))
      errors.push('Unexpected request ' + r.url());
  });
  const origin = process.env.LOCAL
    ? pathToFileURL(resolve('web/index.html')).href
    : 'http://127.0.0.1:8793/index.html';
  await page.goto(
    origin +
      '?qa&batch&seed=321' +
      (cases.some((item) => item.startsWith('uncover:')) ? '&uncover' : '') +
      (process.env.AUDIO ? '&audio' : '') +
      (process.env.CLEAN ? '&clean' : ''),
  );
  if (!(await page.evaluate(() => window.__state !== undefined))) throw Error('Game did not start');
  if (process.env.MEASURE) await (await import('./measure-labels.mjs')).measureLabels(page, outdir);
  for (const entry of cases.length ? cases : ['operator', 'cab', 'dig']) {
    const [mode, id = 'feel', seed = '142', cam, scene, weather, shift, card] = entry.split(':');
    const replay = [
      'pit',
      'wall',
      'soak',
      'survey',
      'locate',
      'mixed',
      'spaced',
      'reveal',
      'receipt',
      'finish',
      'uncover',
    ].includes(mode)
      ? track(
          ['grade', 'feel', 'pothole', 'trust', 'night'].indexOf(id),
          +seed,
          {
            ...(weather ? { rain: weather === 'rain' } : {}),
            ...(scene ? { scene } : {}),
            ...(shift ? { shift: +shift } : {}),
          },
          frameAt(mode, card),
          mode,
        )
      : null;
    const tape = ['slump', 'passes'].includes(mode)
      ? (await import('./twin-tape.mjs')).gradeTape(+seed, mode === 'slump').events
      : null;
    const stats = await page.evaluate(
      ({ mode, id, seed, cam, scene, weather, shift, card, replay, tape, pose }) => {
        const which =
          cam ??
          (['operator', 'cab', 'grade', 'xray', 'deep', 'split-hero'].includes(mode) ? mode : 'operator');
        const level = mode === 'dig' ? 'grade' : id;
        const run = window.__batch ?? ((f) => f());
        const S = run(() => {
          const options = {
            title: mode === 'title',
            seed: +seed,
            scene,
            cam: which,
            start: !['intro', 'orders'].includes(mode),
          };
          if (weather === 'rain') options.rain = true;
          if (weather === 'dry') options.rain = false;
          if (weather === 'fog') options.fog = true;
          if (shift) options.shift = +shift;
          window.__level(level, options);
          const S = window.__state();
          if (replay) {
            __sim(replay.duration, replay.commands);
            for (let key of ['progress', 'acc', 'tank', 'water', 'clock']) {
              if (Math.abs(S[key] - replay[key]) > 1e-5)
                throw Error('replay mismatch at ' + key + ' ' + S[key] + ' vs ' + replay[key]);
            }
            console.log('At depth', S.progress, S.water, S.caves);
            if (mode === 'soak' || mode === 'wall' || mode === 'survey') {
              __sim(mode === 'wall' ? +card : mode === 'soak' ? 8.6 : 1.62, {
                ft: S.box.x2 - 0.5,
                depth: -2.61,
                down: false,
                tool: 1,
              });
            }
            if (mode === 'receipt' || card === 'report') document.getElementById('resultButton').click();
            if (card === 'contact' && !S.impact) throw Error('No impact on pass');
            if (mode === 'spaced' && (S.cracks || S.scrapes)) throw Error('Unexpected contact');
            if (mode === 'reveal' && !S.done) throw Error('Premature section');
          }
          if (['hit', 'break', 'nick', 'burst', 'brake', 'bite', 'punch', 'late'].includes(mode)) {
            const o = S.objs.find((o) => o.id === (card || 'gas'));
            if (!o) throw Error('Missing line ' + card);
            const rate = mode === 'nick' ? 4 : mode === 'brake' ? 1.38 : 19.81;
            __sim(1.337, { ft: o.x, depth: -2.451, down: false });
            __sim(
              6,
              (t) => ({ ft: o.x, depth: Math.min(5.4, rate * t - 2.451), down: true }),
              () => !S.impact,
            );
            if (!S.impact) throw Error('No impact');
            if (mode !== 'hit')
              __sim(mode === 'break' ? 0.36 : mode === 'burst' ? 5.38 : mode === 'punch' ? 0.98 : 0.188, {
                ft: o.x,
                depth: mode === 'bite' ? o.d : -2.083,
                down: false,
              });
          }
          if (tape) {
            const press = (key, down) =>
              window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key }));
            press('t', true);
            let held = new Set(),
              n = +(card || 948);
            for (const e of tape) {
              const want = new Set(e.keys);
              for (const key of held) if (!want.has(key)) press(key, false);
              for (const key of want) if (!held.has(key)) press(key, true);
              held = want;
              __advance(Math.min(n, e.frames) / 60, false);
              n -= e.frames;
              if (n <= 0) break;
            }
          }
          if (mode.startsWith('lever')) {
            const hit = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
            hit('t');
            if (!S.sticks) throw Error('Twin controls were not engaged');
            if (mode === 'lever-pause') hit('Escape');
            else {
              if (mode !== 'lever-hit') hit('Shift');
              hit(' ');
              hit('s');
              __advance(mode === 'lever-hit' ? 0.889 : mode === 'lever-touch' ? 3.998 : 3.278, false);
              if (mode === 'lever-curl') {
                hit('j');
                __advance(0.339, false);
              }
              if (mode === 'lever-dump') {
                hit('f');
                __advance(1.442, false);
              }
            }
          }
          if (mode === 'wipe') __sim(Number(card) || 2.79, { ft: 27.87, depth: -1.5 });
          if (mode === 'shave') {
            const { x1, x2 } = S.box;
            const count = Math.ceil((x2 - x1) / 1.17);
            function cut(ft) {
              __sim(1.49, { ft, depth: -2, down: false });
              __sim(0.99, { ft, depth: 1.8, down: true });
              __sim(0.73, { ft, depth: -2, down: false });
            }
            for (let j = 0; j < count; j++) {
              const ft = x1 + ((j + 0.5) * (x2 - x1)) / count;
              cut(ft);
              if (S.B.load >= 160) {
                __sim(2.41, { ft: 5.58, depth: -3.67 });
                cut(ft);
              }
            }
            __sim(2.41, { ft: 5.58, depth: -3.67 });
            __sim(1.49, { ft: x2 - 0.33, depth: -2, down: false });
          }
          if (mode === 'narrow') {
            const x = S.box.x1 + 1.14;
            __sim(1.221, { ft: x, depth: -1.7 });
            __sim(1.36, { ft: x, depth: S.box.grade - 0.7, down: true });
          }
          if (mode === 'over') {
            __sim(1.4, { ft: S.box.x1 + 3, depth: -1.34 });
            __sim(1.1, { ft: S.box.x1 + 3, depth: Number(card) || 5.07, down: true });
          }
          if (['flood', 'pumpout', 'cut', 'drained'].includes(mode)) {
            const x = S.box.x1;
            __sim(1.37, { ft: x + 0.53, depth: -1.2 });
            __sim(0.68, { ft: x + 0.53, depth: 2.22, down: true });
            __sim(0.74, (t) => ({ ft: x + 0.53 + 4.1 * t, depth: 2.18, down: true }));
            if (mode !== 'cut') {
              __sim(2.59, { ft: 5.84, depth: -3.55, down: false });
              __sim(7.4, { ft: x + 0.8, depth: -1.41, down: false });
              if (mode === 'drained') {
                __sim(1.48, { ft: x + 1.87, depth: 3.17, down: true, tool: 2 });
                __sim(0.91, { ft: x + 3.57, depth: -0.73, down: false, tool: 1 });
              }
              if (mode === 'pumpout') {
                __sim(0.57, { ft: x + 1.48, depth: 2.574, down: true, tool: 2 });
                for (let i = 0; i < Number(card); i++)
                  __sim(0.062, { ft: x + 1.84, depth: 3.13, down: true, tool: 2 });
              }
            }
          }
          if (mode === 'look' || mode === 'photo') __sim(3.91, { ft: 29, depth: -2.02, down: false });
          if (mode === 'lid') __sim(0.63, { ft: S.clues[0] ?? S.box.x1 + 4, depth: 0, tool: 3, down: false });
          if (mode === 'radar' || mode === 'swap') {
            const c = S.clues[0] ?? S.box.x1 + 4;
            __sim(0.74, { ft: c, depth: 0, tool: 3, down: false, scan: true });
            if (mode === 'swap') __sim(0.3, { ft: c, depth: 0.4, tool: 2, down: false });
          }
          if (mode === 'dig' || mode === 'pour' || mode === 'carry') {
            const x = S.box.x1;
            __sim(2.4, [
              { at: 0, ft: x + 0.5, depth: -1.1 },
              { at: 1.2, ft: x + 0.5, depth: 2.29, down: true },
              { at: 1.8, ft: x + 5, depth: 2.29 },
            ]);
          }
          if (
            (mode === 'journal' && S.target) ||
            mode === 'touch' ||
            mode === 'result' ||
            mode === 'lift' ||
            (mode === 'xray' && S.target)
          ) {
            __sim(mode === 'lift' || mode === 'result' ? 7 : 4.8, (t) => ({
              ft: S.target.x,
              depth: t < 1 ? -1 : Math.min(4, -1 + (t - 1) * 1.5),
              down: t > 1,
            }));
          }
          if (mode === 'sealed' || mode === 'reach') {
            const mark = S.objs.find((o) => o.id === 'gas').mark.x;
            __sim(0.56, { tool: 2, down: true, ft: mark, depth: mode === 'sealed' ? 0.128 : 2.4 });
          }
          if (mode === 'vac' || mode === 'vacidle' || mode === 'pump') {
            const gas = S.objs.find((o) => o.id === 'gas') || S.objs[0];
            const c = gas.x,
              x1 = Math.max(S.box.x1 + 0.1, c - 3.2),
              x2 = Math.min(S.box.x2 - 0.1, c + 3.24);
            __sim(1.5, { ft: x1, depth: -1.46, down: false });
            __sim(0.89, { ft: x1, depth: -0.03, down: true });
            __sim(2.91, (t) => ({ ft: Math.min(x2, x1 + 3 * t), depth: -0.041, down: true }));
            __sim(1, { ft: x2, depth: -2.87, down: false });
            if (mode === 'vacidle') __sim(0.51, { tool: 2, ft: c, depth: 0.46, down: false });
            else {
              __sim(Number(card) || 8.65, (t, s) => {
                const a = s.boxCells.find(
                  (i) => !s.dug[i] && Math.abs(((i % 200) + 0.5) / 4 - c) < 2.1 && s.dug[i - 200],
                );
                if (a == null) return { tool: 2, ft: c, depth: gas.d - 0.7, down: true };
                return {
                  tool: 2,
                  ft: ((a % 200) + 0.5) / 4,
                  depth: (Math.floor(a / 200) - 30 + 0.5) / 4,
                  down: true,
                };
              });
              __sim(0.6, { tool: 2, ft: c - 0.55, depth: gas.d - 0.58, down: true });
            }
          }
          if (mode === 'carry') {
            __sim(2.49, { ft: 5.76, depth: -3.69, down: false }, () => S.B.x > Number(card) * 20);
          }
          if (mode === 'pour') {
            __sim(0.83, { ft: S.box.x1 + 4, depth: -3.72, down: false });
            __sim(2.49, { ft: 5.76, depth: -3.69, down: false }, () => !S.lastDump);
            if (!S.lastDump) throw Error('Did not reach the truck');
            __sim(Number(card) || 0.399, { ft: 5.76, depth: -3.69 });
          }
          if (mode === 'dump') {
            __sim(4, [
              { at: 0, ft: 27, depth: -2 },
              { at: 1.2, depth: 2, down: true },
              { at: 2.2, depth: -3, down: false },
              { at: 3, ft: 5.9 },
            ]);
          }
          if (mode === 'late') __sim(2.1, { down: false });
          if (mode === 'result' || mode === 'late') document.getElementById('resultButton').click();
          if (mode === 'orders' || mode === 'pause')
            document.querySelector('[data-action="' + mode + '"]').click();
          const center = S.box ? (S.box.x1 + S.box.x2) * 0.5 : 26;
          if (mode === 'uncover') {
            if (!S.done) throw Error('Shift incomplete');
            __advance(1.9, false);
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
            __advance(Number(card) || 0, false);
          } else if (pose) window.__setCam({ ...__cams.find((c) => c.name === which), ...pose });
          else
            window.__setCam(
              which === 'split-hero'
                ? { ...__cams.find((c) => c.name === which), time: +card || 0 }
                : which === 'porch'
                  ? { name: 'porch', pos: [23.4, 5.1, 5.75], look: [55.34, 6.69, -18], fov: 44 }
                  : which === 'apron'
                    ? { name: 'apron', pos: [19.17, 7.716, 8.192], look: [33.61, 3.97, -5.36], fov: 48 }
                    : which === 'fogvac'
                      ? { name: 'fogvac', pos: [18.66, 5.9, 9.72], look: [34.55, 4.23, -6.4], fov: 43 }
                      : which === 'bed'
                        ? {
                            name: 'bed',
                            pos: [21.04, 12.674, -0.187],
                            look: [10.565, 6.57, -5.621],
                            fov: 43.58,
                          }
                        : which === 'inspect'
                          ? {
                              name: 'inspect',
                              pos: [center + 4.21, 8.294, 8.75],
                              look: [center, -1.513, 0.4],
                              fov: 58,
                            }
                          : which,
            );
          if (mode === 'journal') {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
            if (card) document.querySelector('[data-action="card-' + card + '"]').click();
          }
          return S;
        });
        document.getElementById('ui').style.visibility = mode === 'photo' ? 'hidden' : '';
        document.getElementById('display').style.visibility = mode === 'photo' ? 'hidden' : '';
        const amount = document.querySelector('#jobfill');
        if (S.box && amount?.getClientRects().length) {
          const shown =
            amount.getBoundingClientRect().width / amount.parentElement.getBoundingClientRect().width;
          if (Math.abs(shown - S.progress) > 0.001) throw Error('Job meter ' + shown + ' vs ' + S.progress);
        }
        if (mode === 'wall') {
          const mark = document.querySelector('#refill'),
            h = S.slump;
          if (!h || S.progress >= h.before || !h.lost) throw Error('No actual coverage loss');
          if (!S.msg.includes(((h.lost / S.boxCells.length) * 100).toFixed(1) + '%'))
            throw Error('Radio missed the collapse: ' + S.msg);
          const peak = mark.getBoundingClientRect().width / mark.parentElement.getBoundingClientRect().width;
          if (Math.abs(peak - h.before) > 0.00025) throw Error('Incorrect loss marker ' + [peak, h.before]);
        }
        const panel = document.querySelector('#speedScale');
        if (
          panel?.getClientRects().length &&
          ['dig', 'hit', 'nick', 'brake', 'carry', 'pour'].includes(mode)
        ) {
          const raised = panel.classList.contains('aloft');
          const swing = panel.querySelector('#swing');
          const top = document.querySelector('#speed');
          const expect = S.impact?.speed ?? S.lastSpeed;
          if (top.textContent !== (expect / 20).toFixed(1)) throw Error('Incorrect speed hold');
          if (raised === !!panel.querySelector('.zones:not(#swing)').getClientRects().length)
            throw Error('Two or no indications');
          if (raised !== !!swing.getClientRects().length) throw Error('Flight cue missing');
          if (S.B.x < 330 && ['carry', 'pour'].includes(mode) && !raised)
            throw Error('Truck identified as contact zone');
          if (raised && ['hit', 'brake', 'nick'].includes(mode)) throw Error('Missing contact color');
          if (S.target?.touched && !document.querySelector('#bed').hidden)
            throw Error('Unnecessary dump on gas job');
          if (raised && getComputedStyle(top).color !== 'rgb(247, 245, 237)')
            throw Error('Speed in warning color while over the truck');
          if (raised && swing.scrollWidth > swing.clientWidth + 1) throw Error('Flight cue overflow');
        }
        return [
          window.__tris,
          window.__calls,
          S.scKey,
          S.B.x.toFixed(1),
          S.B.y.toFixed(1),
          Math.round(S.B.load),
          S.done,
          S.acc,
          S.tank,
          S.fines,
          Math.round(S.progress * 1000) * 0.1,
          S.caves || 0,
          Math.round(S.water * 5) / 100,
        ];
      },
      {
        mode,
        id,
        seed,
        cam,
        scene,
        weather,
        shift,
        card,
        replay,
        tape,
        pose: process.env.POSE ? JSON.parse(process.env.POSE) : undefined,
      },
    );
    if (process.env.SLATE) {
      const { wordmark, corner } = await import('../scripts/film/slate.mjs');
      await page.evaluate(
        ({ svg, corner }) => {
          document.getElementById('mark')?.remove();
          if (!svg) return;
          const el = document.createElement('div');
          el.id = 'mark';
          el.style.cssText =
            'position:absolute;z-index:101;right:' +
            corner.right * 100 +
            '%;bottom:' +
            corner.bottom * 100 +
            '%;width:' +
            corner.width * 100 +
            '%;filter:drop-shadow(0 3px 6px #000d)';
          el.innerHTML = svg;
          el.querySelector('svg').style.cssText = 'display:block;width:100%;height:auto';
          document.body.append(el);
        },
        { svg: mode === 'hero' && +card >= 12.184 ? wordmark() : '', corner },
      );
    }
    if (process.env.LEGEND) await (await import('./legend-flow.mjs')).checkOverlays(page, entry);
    console.log('render', entry, ...stats.slice(0, 3));
    const file = outdir + '/' + entry.replaceAll(':', '-') + '.jpg';
    await page.screenshot({ path: file, quality: 91, type: 'jpeg', animations: 'disabled' });
    console.log(file, JSON.stringify(stats));
    if (process.env.CAPTION_PAIR && mode === 'reveal') {
      const toggle = page.locator('button[data-action="labels"]:visible').first();
      const count = () => page.locator('#mapStories button:visible').count();
      const before = await count();
      if (!before) throw Error('Missing labels at ' + entry);
      await toggle.click();
      if (await count()) throw Error('Hidden labels left active links at ' + entry);
      await page.screenshot({
        path: file.slice(0, -4) + '-bare.jpg',
        quality: 93,
        type: 'jpeg',
        animations: 'disabled',
      });
      await toggle.click();
      if ((await count()) !== before) throw Error('Lost labels on return at ' + entry);
    }
  }
  if (process.env.HAND) await (await import('./hand-flow.mjs')).mouseShifts(page, outdir);
  if (process.env.TWIN) await (await import('./twin-flow.mjs')).testSticks(page, outdir);
  if (process.env.SWITCH) await (await import('./touch-flow.mjs')).verifySwitch(page);
  if (process.env.PAPER) await (await import('./paper-flow.mjs')).paperFlow(page, outdir);
  if (process.env.PHONE) await (await import('./touch-flow.mjs')).testTouch(page, outdir);
  if (process.env.AUDIO) await (await import('./audio-flow.mjs')).verifySound(page, outdir);
  if (process.env.ROUTE) await (await import('./campaign-flow.mjs')).verifyCampaign(page, outdir);
  if (process.env.FIELD) await (await import('./field-flow.mjs')).verifyField(page);
  if (process.env.SLICE) await (await import('./slice-flow.mjs')).verifySlice(page, outdir);
  if (process.env.JOURNAL) await (await import('./journal-flow.mjs')).verifyJournal(page, outdir);
  if (process.env.STORIES) await (await import('./section-stories.mjs')).testStories(page, outdir);
  if (process.env.UNCOVER) await (await import('./uncover-flow.mjs')).checkUncover(page, outdir);
  if (process.env.PLATES) await (await import('./plates.mjs')).proof(page, outdir);
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
