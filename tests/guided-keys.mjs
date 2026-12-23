// A fresh player from the title through the actual menus and randomly
// issued streets. After choosing a seat, read only the visible command,
// the highlighted keycaps, and the end-of-job report. No seed overrides,
// level jumps, model reads or scripted arm poses assist this driver.
import { browserTest } from './seat-browser.mjs';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pilot = process.argv.includes('--pro') ? 'pro' : 'junior';
const label = pilot === 'pro' ? 'Pro' : 'Junior';
const allowed =
  pilot === 'pro'
    ? /^(ShiftLeft|[WASDIJKL]|Space|Enter|[123F])$/
    : /^(ShiftLeft|[WASDIKE]|Space|Enter|[123F])$/;
async function follow(page) {
  const history = [];
  let held = [],
    ticks = 0,
    commands = 0,
    reads = 0,
    release = 0,
    taps = 0,
    repeat = 0,
    longest = 0;
  const read = async (dt, cycles = 1, previous = '') => {
    const r = await page.evaluate(
      ({ dt, cycles, previous, label }) => {
        let hint,
          i = 0;
        const visible = (el) => el?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
        for (; i < cycles; i++) {
          __advance(dt / 60, 'hud');
          if (document.querySelector('#overlay.result')?.innerText.trim()) return { done: true, i: i + 1 };
          const q = document.getElementById('next-key');
          if (!visible(q)) throw Error('Missing instruction');
          const text = Array.from(q.childNodes, (n) => n.textContent)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          const caps = [...q.querySelectorAll('kbd')];
          const names = caps.map((k) => k.innerText.trim());
          const lifting = q.classList.contains('release');
          const tap = text.includes('and tap') ? names.pop() : null;
          const keys = lifting ? [] : names;
          if (tap && (label !== 'Pro' || tap !== 'K' || keys.join('+') !== 'Shift+S'))
            throw Error('Unexpected grade prompt ' + text);
          if (caps.some((c) => !visible(c))) throw Error('Invisible key ' + text);
          if (text.split(' ').length > 8) throw Error('Long cue ' + text);
          if (document.querySelector('#pilot-badge strong').innerText !== label) throw Error('Changed modes');
          if (label === 'Pro' && document.querySelector('#pilot-badge span').innerText !== 'ISO')
            throw Error('Left ISO');
          hint = { keys, text, lifting, tap, i: i + 1 };
          if (tap || previous !== keys.join('+')) break;
        }
        return hint;
      },
      { dt, cycles, previous, label },
    );
    ticks += dt * r.i;
    reads += r.i;
    if (!r.done) longest = Math.max(longest, r.text.split(' ').length);
    return r;
  };
  const clear = async () => {
    for (const k of held.reverse()) await page.keyboard.up(k === 'Shift' ? 'ShiftLeft' : k);
    held = [];
  };
  let hint = await read(0),
    lastChange = 0;
  const limit = 60 * 1800;
  while (!hint.done && ticks < limit) {
    const chord = hint.keys.join('+');
    if (chord !== held.join('+')) {
      await clear();
      if (hint.lifting) release++;
      lastChange = ticks;
      repeat = 0;
      if (chord) {
        const confirm = await read(22);
        if (confirm.done || confirm.keys.join('+') !== chord) {
          hint = confirm;
          continue;
        }
        hint = confirm;
        for (const code of hint.keys) {
          const k = code === 'Shift' ? 'ShiftLeft' : code;
          assert.match(k, allowed);
          await page.keyboard.down(k);
          held.push(code);
        }
        commands++;
        history.push([+(ticks / 60).toFixed(2), hint.text]);
      }
    }
    if (hint.tap && ++repeat % 3 === 0) {
      const cap = hint.tap;
      await page.keyboard.down(cap);
      taps++;
      hint = await read(4);
      await page.keyboard.up(cap);
      if (!hint.done) hint = await read(5);
    } else hint = await read(9, 12, chord);
    if (ticks - lastChange > 60 * 90) break;
  }
  await clear();
  const result = await page.evaluate(() => {
    const s = __state();
    return {
      job: s.base.id,
      seed: s.seed,
      shift: s.shift,
      mode: s.mode,
      pilot: s.pilot,
      ok: !!s.done?.ok,
      stars: s.stars,
      medal: s.rodeo?.trophy,
      seconds: +(s.finishedAt || s.t).toFixed(3),
      accuracy: +(100 * s.acc).toFixed(1),
      cracks: s.cracks,
      scrapes: s.scrapes,
      caves: s.caves,
      delivered: +s.truckLoad.toFixed(3),
      rain: !!s.scene.rain,
    };
  });
  if (!hint.done || !result.ok) console.error(result, history.slice(-12), hint);
  assert.ok(hint.done && result.ok);
  assert.equal(result.mode, 'result');
  assert.equal(result.pilot, pilot);
  if (result.job === 'meet') assert.ok(result.seconds < 240 && result.delivered > 3.87);
  return { ...result, commands, reads, release, taps, longest };
}

export async function guided({ page, open, advance, errors }) {
  const key = (k) => page.keyboard.press(k);
  const rows = [];
  const check = async (name) => {
    const r = await follow(page);
    assert.equal(r.job, name);
    rows.push(r);
    console.log(JSON.stringify(r));
  };
  await open('?qa&batch&menu');
  if (pilot === 'junior') await key('ArrowRight');
  await key('Enter');
  await check('meet');
  for (const job of ['feel', 'grade', 'pothole', 'trust', 'night']) {
    await key('Enter');
    assert.ok(await page.locator('#overlay.intro').count());
    await key('Enter');
    await check(job);
  }
  await key('g');
  assert.equal(await page.locator('button.heat:enabled').count(), 3);
  await key('1');
  for (const job of ['dunk', 'tires', 'pins']) {
    if (job !== 'dunk') await key('Enter');
    await check(job);
  }
  assert.deepEqual(errors, []);
  console.log(
    label + ' guided campaign plus three heats, keyboard menus and visible keys only.',
    rows.reduce((n, r) => n + r.commands, 0),
    'commands',
  );
  if (process.env.OUT)
    writeFileSync(join(process.env.OUT, 'guided.json'), JSON.stringify(rows, null, 2) + '\n');
}
await browserTest(guided, { local: true });
