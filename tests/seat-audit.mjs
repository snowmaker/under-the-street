// Keyboard audit for autopilot.mjs --pro or --junior. The fixed-step pass
// checks every playable tick. The Playwright pass sends the actual key
// edges and reads the laid-out instruction on every distinct transition.
import { strict as assert } from 'node:assert';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { atKeys, ticket, summary } from './work-player.mjs';
import { assertTrace } from './replay-keys.mjs';
import { requireField, verifyFileGeometry } from './no-plane.mjs';
import { instructionHTML } from '../src/seat.js';

// Keep this separate from the game bindings. A swapped boom and stick
// should fail even if both the prompt and the keyboard graphic agree.
const independent = {
  pro: { swing: ['KeyD', 'KeyA'], stick: ['KeyS', 'KeyW'], boom: ['KeyK', 'KeyI'], bucket: ['KeyJ', 'KeyL'] },
  junior: {
    swing: ['KeyD', 'KeyA'],
    stick: ['KeyS', 'KeyW'],
    boom: ['KeyK', 'KeyI'],
    bucket: ['Space', 'KeyE'],
  },
};
const displayName = (seat) => (seat === 'pro' ? 'Pro' : 'Junior');
const caps = (h) => [...(h.fine ? ['Shift'] : []), h.code || h.release, ...(h.tap ? [h.tap] : [])];
const letters = (code) => code.replace(/^(Key|Digit)/, '');

const labels = {
  meet: '01-sunset',
  feel: '02-mission',
  grade: '03-dogpatch',
  pothole: '04-chinatown',
  trust: '05-fidi',
  night: '06-night',
  dunk: '07-dunk',
  tires: '08-tires',
  pins: '09-pins',
};
const untag = (v) =>
  v
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
function tag({ id, seed }) {
  return labels[id] + (id === 'night' ? '-' + seed : '');
}
// Only frames from the actual run are eligible. Prefer a held cue, the
// cab, and a clear sight line to a load or the current sports target.
function collectShot(candidates, s, tool, frame) {
  const {
    hint: h,
    base: { id },
    drive: d,
    tip: p,
  } = s;
  if (!d.active || frame < 8 || s.done) return;
  const matching = !!d.keys[h.code] && (!h.fine || d.fine);
  const pick = (name, score) => {
    if (!Number.isFinite(score)) return;
    const priority = score + (matching ? 6 : 0);
    if (!candidates[name] || candidates[name].score < priority) {
      candidates[name] = {
        frame,
        score: priority,
        tool,
        caption: untag(instructionHTML(h)),
        held: Object.keys(d.keys),
      };
    }
  };
  if (tool === 2 && s.wand.flow === 'soil') pick('jet', -Math.abs(s.progress - 0.55));
  if (tool === 3 && s.cart.passes === 1) pick('scan', -Math.abs(s.cart.x - s.box.x1 - 6.2));
  if (tool !== 1) return;
  if (id === 'meet') {
    if (s.lesson.stage === 6) pick('cab', -Math.abs(p.y - 2.95));
    if (s.lesson.stage === 4 || s.lesson.stage === 5) pick('soil', -Math.abs(s.B.load / s.capacity - 0.91));
  } else if (id === 'feel') pick('cab', -Math.abs(p.y + 1.05));
  else if (id === 'dunk') {
    if (s.rodeo.held)
      pick(
        'cab',
        -Math.abs(s.rodeo.goalpost.yaw - p.yaw) * 4 -
          (h.code === (s.pilot === 'junior' ? 'KeyE' : 'KeyL') ? 0 : 2) -
          Math.abs(p.pitch + 0.08),
      );
  } else if (id === 'pins') pick('cab', -Math.abs(s.rodeo.goalpost.fore - p.fore - 1.1));
  else if (id === 'tires') {
    const q = s.rodeo.tires[s.rodeo.score];
    if (q && q.stage !== 'rack')
      pick(
        'cab',
        -Math.abs(s.rodeo.goalpost.yaw - p.yaw - 0.16) * 4 -
          Math.abs(s.rodeo.score - 1) -
          Math.abs(p.wristY - 7.4) * 0.35,
      );
  } else {
    const pct = s.B.load / s.capacity;
    if (pct > 0.03 && !h.release)
      pick('cut', -Math.abs(p.y - 0.15) - Math.abs(pct - 0.78) - Math.abs(s.progress - 0.38));
    if (h.tap && matching && d.keys[h.tap])
      pick('blend', -Math.abs(pct - 0.65) - Math.abs(s.progress - 0.38));
    if (pct > 0.01 && (d.keys.KeyE || d.keys.KeyL) && s.flight > 0) pick('dump', -Math.abs(pct - 0.25));
    if (s.flight > 0.013 && h.release) pick('release', -Math.abs(s.flight - 0.65));
    if (h.code === 'KeyI' || h.code === 'KeyK' || h.code === 'KeyS' || h.code === 'Space')
      pick('cab', -Math.abs(p.y + 0.32) - Math.abs(pct - 0.6) - Math.abs(s.progress - 0.42));
  }
}
function inspectRun(job, ref, seat) {
  const { id, ...rest } = job;
  const { g } = ticket(id, { ...rest, pilot: seat });
  let ticks = 0,
    releaseTicks = 0,
    fineTicks = 0,
    longest = 0,
    last = '',
    step = 0;
  const events = [],
    shots = {},
    tools = new Set(),
    realKeys = new Set();
  function check(s, tool) {
    if (s.done) return;
    const h = s.hint;
    if (!s.rodeo) requireField(s);
    assert.equal(s.pilot, seat);
    assert.equal(s.drive.mode, seat);
    assert.ok(h && (h.code || h.release), id + ' has no keycap at ' + s.t);
    assert.equal(s.drive.pattern, 'ISO');
    assert.equal(s.drive.device, 'keys');
    if (seat === 'junior') assert.ok(!h.tap, 'A Junior move must not need a Pro blend.');
    if (tool === 1 && h.axis && h.code) {
      const expected = independent[seat][h.axis][h.sign > 0 ? 1 : 0];
      assert.equal(h.code, expected, [seat, id, h.axis, h.sign, h.text].join(' '));
    }
    if (h.tap) {
      assert.equal(tool, 1);
      assert.equal(h.code, 'KeyS');
      assert.equal(h.tap, 'KeyK');
      assert.ok(h.fine);
    }
    if (h.release) assert.ok(Object.values(independent[seat]).flat().includes(h.release), h.release);
    if (h.release) releaseTicks++;
    if (h.fine) fineTicks++;
    if (seat === 'junior' && tool === 1 && ticks > 0) assert.ok(s.arm.assist, 'IK inactive');
    tools.add(tool);
    const unique = [tool, h.axis, h.sign, h.code, h.release, h.fine, h.tap, h.hold, h.prefix, h.text].join(
      '/',
    );
    if (last !== unique) {
      const html = instructionHTML(h),
        plain = untag(html),
        keys = caps(h).map(letters);
      const n = plain.split(' ').length;
      assert.ok(n <= 8, plain + ' (' + n + ')');
      assert.ok(
        keys.every((k) =>
          [
            ...Object.values(independent[seat]).flat().map(letters),
            'Shift',
            'Enter',
            '1',
            '2',
            '3',
            ...(tool !== 1 ? ['F', 'Space'] : []),
          ].includes(k),
        ),
        plain,
      );
      assert.equal((html.match(/<kbd /g) || []).length, keys.length, plain);
      longest = Math.max(n, longest);
      events.push({
        frame: ticks,
        step,
        plain,
        keys,
        codes: caps(h),
        release: !!h.release,
        tool,
        stage: s.lesson?.stage,
        axis: h.axis,
        tap: h.tap,
      });
      last = unique;
    }
    collectShot(shots, s, tool, ticks);
  }
  const run = atKeys(g, (s, tool) => {
    ticks++;
    check(s, tool);
  });
  check(run.s, g.tool);
  for (const { chord, frames } of ref.p.track) {
    for (const key of chord.split('+').filter(Boolean)) realKeys.add(key);
    run.p.press(chord, frames);
    step++;
  }
  run.release();
  assert.deepEqual(summary(run), summary(ref));
  assert.ok(run.s.done?.ok && run.s.stars >= 1);
  assert.deepEqual([...tools].sort(), [...run.s.spec.tools].sort());
  assert.ok(![...realKeys].some((k) => /^(Key)?[MP]$/.test(k)));
  if (seat === 'junior') assert.ok(![...realKeys].some((k) => /^(Key)?[JL]$/.test(k)));
  else assert.ok(![...realKeys].some((k) => /^(Key)?E$/.test(k)));
  const report = {
    ...summary(run),
    order: tag(job),
    ticks,
    changes: events.length,
    handChecks: events.filter((e) => e.tool === 1).length,
    blends: events.filter((e) => e.tap).length,
    instructions: [...new Set(events.map((e) => e.plain))],
    longest,
    fineTicks,
    releaseTicks,
    tools: [...tools].sort(),
    keys: [...realKeys],
    medal: run.s.rodeo?.trophy,
    final: run.s.rodeo?.score,
    landed: run.s.truckLoad,
  };
  return { events, shots, report };
}
export async function auditSeat(driver, seat, env) {
  const { routes, driveTicket, checkTicket } = driver;
  const report = [];
  if (env) {
    await env.open('?qa&batch&menu&seed=142');
    if (seat === 'junior') await env.page.keyboard.press('ArrowRight');
    await env.page.keyboard.press('Enter');
  }
  for (const job of routes) {
    const ref = driveTicket({ ...job, pilot: seat });
    checkTicket(ref);
    const audit = inspectRun(job, ref, seat);
    if (env) {
      if (job.id !== 'meet') {
        // Select a reproducible work order. The seat must persist from the
        // keyboard choice on the title screen without another override.
        await env.advance(0, false);
        await env.page.evaluate(({ id, ...options }) => {
          __level(id, options);
        }, job);
      }
      await visibleRun(env, job, ref, audit);
    }
    if (env) audit.report.viewport = env.page.viewportSize();
    report.push(audit.report);
    const r = audit.report;
    console.log(
      r.order,
      r.seconds + ' s',
      r.medal || r.score + ' stars',
      r.changes + ' prompts',
      r.longest + ' max',
      r.releaseTicks + ' release ticks',
      env ? r.visible + ' DOM checks' : '',
    );
    if (process.env.POSES) console.log(audit.shots);
  }
  assert.equal(report.filter((j) => j.medal).length, 3);
  assert.equal(report.filter((j) => j.id === 'night').length, 3);
  assert.equal(new Set(report.map((j) => j.id)).size, 9);
  assert.ok(report.every((t) => t.longest <= 8));
  if (env) await verifyFileGeometry(env, seat);
  const total = (k) => report.reduce((n, o) => n + (o[k] || 0), 0);
  console.log(
    displayName(seat) + ' complete',
    report.length,
    'runs,',
    total('ticks'),
    'ticks,',
    total('changes'),
    'instructions,',
    total('visible'),
    'DOM checks',
  );
  if (process.env.OUT) {
    mkdirSync(process.env.OUT, { recursive: true });
    writeFileSync(join(process.env.OUT, seat + '.json'), JSON.stringify(report, null, 2) + '\n');
  }
  if (env) assert.deepEqual(env.errors, []);
  return report;
}

// Group checks inside each actual keyboard hold to avoid a network round
// trip per tick. Advance never writes input state and always takes the
// same number of simulation ticks as the live keyboard recording.
async function visibleRun(env, job, ref, audit) {
  const { events, shots, report } = audit;
  const seat = ref.s.pilot;
  const { page } = env;
  const name = tag(job);
  let at = 0,
    cursor = 0,
    verified = 0;
  const advance = async (dt, show = false) => {
    const n = Math.round(dt * 60),
      end = at + n,
      pending = [];
    while (cursor < events.length && events[cursor].frame <= end) {
      const e = events[cursor++];
      pending.push({ ...e, offset: e.frame - at });
    }
    at = end;
    if (!pending.length) return env.advance(dt, show);
    const findings = await page.evaluate(
      ({ n, show, pending, seat, name }) => {
        let now = 0;
        const problems = [];
        const shown = (el) => {
          if (!el || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.right <= innerWidth &&
            r.left >= 0
          );
        };
        for (const e of pending) {
          __advance((e.offset - now) / 60, 'hud');
          now = e.offset;
          const q = (t) => document.querySelector(t);
          const prompt = q('#next-key');
          const out = Array.from(prompt.childNodes, (n) => n.textContent)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          const caps = [...prompt.querySelectorAll('kbd')];
          const actual = caps.map((c) => c.textContent);
          const reason = [];
          if (out !== e.plain || out.split(' ').length > 8) reason.push('wording');
          if (e.keys.join('/') !== actual.join('/') || !caps.length || !caps.every(shown))
            reason.push('keys');
          if (
            !shown(prompt) ||
            prompt.scrollWidth > prompt.clientWidth + 1 ||
            prompt.scrollHeight > prompt.clientHeight + 1
          )
            reason.push('frame');
          if (!shown(q('#pilot-badge strong')) || q('#pilot-badge strong').textContent !== name)
            reason.push('seat');
          if ([...document.querySelectorAll('.touch-surface')].some(shown)) reason.push('touch controls');
          if (prompt.classList.contains('release') !== e.release) reason.push('release');
          if (__state().tool !== e.tool) reason.push('station');
          const state = __state();
          if ('dug' in state || (!state.rodeo && !(state.field.h instanceof Float32Array)))
            reason.push('planar digging');
          if (state.drive.device !== 'keys' || state.pilot !== seat || state.pattern !== 'ISO')
            reason.push('wrong controls');
          const panel = q('#hands');
          if (
            seat === 'pro' &&
            (q('#pilot-badge span').innerText !== 'ISO' || !shown(q('#pilot-badge span')))
          )
            reason.push('ISO badge');
          if (
            e.stage === 0 &&
            (e.keys.length !== 1 || e.keys[0] !== 'I' || panel.querySelectorAll('.invited').length !== 1)
          )
            reason.push('first prompt must single out I');
          {
            if (!shown(panel)) reason.push('panel');
            if (!shown(q('#shortcuts'))) reason.push('hidden shortcuts');
            const panelKeys = [...panel.querySelectorAll('[data-code]')];
            const pattern =
              e.tool === 3 ? 'AD' : e.tool === 2 ? 'WASD' : seat === 'pro' ? 'WASDIJKL' : 'WASDI';
            const controls = Array.from(pattern, (k) => 'Key' + k);
            if (e.tool === 1 && seat === 'junior') controls.push('Space', 'KeyK', 'KeyE');
            if (e.stage == null) controls.push('Shift');
            if (e.tool !== 1) controls.push('Space');
            if (e.tool === 2) controls.push('KeyF');
            const expected = controls.sort().join();
            const codes = panelKeys
              .map((k) => k.dataset.code)
              .sort()
              .join();
            if (codes !== expected) reason.push('wrong set: ' + codes + ' vs ' + expected);
            const words = {
              KeyA: 'Left',
              KeyD: 'Right',
              KeyW: 'Out',
              KeyS: 'In',
              KeyI: 'Up',
              KeyK: 'Down',
              KeyJ: 'Curl',
              KeyL: 'Dump',
              Shift: 'Fine',
              KeyE: 'Dump',
              Space: e.tool === 3 ? 'Scan' : e.tool === 2 ? 'Blast & vacuum' : 'Scoop',
              KeyF: 'Empty',
            };
            const glyph = {
              Left: '←',
              Right: '→',
              Out: '↗',
              In: '↙',
              Up: '↑',
              Down: '↓',
              Curl: '↶',
              Dump: '↷',
              Scoop: '↶',
            };
            for (const control of panelKeys) {
              const code = control.dataset.code;
              const cap = control.querySelector('kbd');
              const word = words[code];
              const key = code.replace(/^Key/, '');
              const label = control.querySelector('span');
              if (cap?.textContent !== key || label?.textContent !== (e.stage == null ? word : glyph[word]))
                reason.push(code + ' meaning');
              if (e.tool === 1 && code !== 'Shift' && control.getAttribute('aria-label') !== key + ' ' + word)
                reason.push(code + ' label');
              if (!shown(cap) || !shown(label)) reason.push(code + ' hidden');
              const required = e.codes.includes(code) && !e.release;
              if (required && (!shown(cap) || !control.classList.contains('invited')))
                reason.push(code + ' cue');
              if (e.tool === 1 && control.classList.contains('held') !== !!state.drive.keys[code])
                reason.push(code + ' active');
            }
            for (const code of e.codes) {
              if (code.startsWith('Digit')) {
                const gear = q('#implement-' + code.at(-1) + ' kbd');
                if (!shown(gear) || gear.innerText !== code.at(-1)) reason.push('station ' + code);
              } else if (code !== 'Enter' && !controls.includes(code)) reason.push('missing ' + code);
            }
          }
          if (reason.length) problems.push({ reason, e, out, actual });
        }
        __advance((n - now) / 60, show);
        return problems;
      },
      { n, show, pending, seat, name: displayName(seat) },
    );
    assert.equal(findings.length, 0, name + ' ' + JSON.stringify(findings.slice(0, 3)));
    verified += pending.length;
  };
  const picks = [];
  if (process.env.CAPTURE && (!process.env.PHOTOS || process.env.PHOTOS.split(',').includes(job.id))) {
    for (const [k, s] of Object.entries(shots)) {
      if (process.env.CAPTURE === 'iso') {
        const target = {
          meet: 'soil',
          feel: 'cab',
          grade: 'blend',
          pothole: 'blend',
          trust: 'cab',
          night: 'dump',
          dunk: 'cab',
          tires: 'cab',
          pins: 'cab',
        };
        if ((job.id === 'night' && job.seed !== 32) || k !== target[job.id]) continue;
      }
      if (process.env.CAPTURE === 'cab' && k !== 'cab') continue;
      if (process.env.CAPTURE === 'proof') {
        const selected = {
          meet: 'soil',
          feel: 'cab',
          grade: 'release',
          pothole: 'cut',
          trust: 'cab scan',
          night: 'dump',
          dunk: 'cab',
          tires: 'cab',
          pins: 'cab',
        };
        if ((job.id === 'night' && job.seed !== 32) || !selected[job.id].split(' ').includes(k)) continue;
      }
      picks.push([s.frame, name + '-' + k]);
    }
  }
  await advance(0, 'hud');
  const result = await assertTrace({ ...env, advance }, ref, { captures: picks });
  assert.equal(verified, events.length);
  assert.equal(result.pilot, seat);
  assert.equal(result.done, true);
  await env.advance(2, 'hud');
  assert.equal(await page.evaluate(() => __state().mode), 'result');
  report.visible = verified;
  report.captures = picks;
}
