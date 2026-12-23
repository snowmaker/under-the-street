import { footKeys, footHeld, groundPanel } from './ground-panel.js';
import { gradePanel, gradeWindow, updateGrade } from './grade-panel.js';
import { keyName, actionFor, displayKey, proBoomAxis } from './controls.js';
import { trainingGuide, linkGuide, held } from './guide.js';
import { dials, instrumentsFor } from './readouts.js';
import { icon } from './icons.js';

export const by = (id) => document.getElementById(id);
const set = (e, t) => {
  if (e.textContent !== t) e.textContent = t;
};
const functions = {
  swing: ['Right', 'Left'],
  stick: ['In', 'Out'],
  boom: ['Down', 'Up'],
  bucket: ['Curl', 'Dump'],
};
const chevrons = {
  swing: ['→', '←'],
  stick: ['↙', '↗'],
  boom: ['↓', '↑'],
  bucket: ['↶', '↷'],
};
export function nameOf(d, code) {
  const a = actionFor(d, code);
  if (!a) return '';
  if (d.mode === 'junior' && a.axis === 'bucket') return a.sign > 0 ? 'Dump' : 'Scoop';
  return functions[a.axis][a.sign > 0 ? 1 : 0];
}
const cap = (code) => '<kbd data-cap="' + code + '">' + keyName(code) + '</kbd>';
function group(d, i, lesson) {
  const junior = d.mode === 'junior';
  const codes =
    i === 0
      ? ['KeyW', 'KeyA', 'KeyS', 'KeyD']
      : junior
        ? ['KeyI', 'Space', 'KeyK', 'KeyE']
        : ['KeyI', 'KeyJ', 'KeyK', 'KeyL'];
  return (
    '<div class="keygroup">' +
    codes
      .map((key) => {
        const code = displayKey(d, key);
        const a = actionFor(d, code);
        const label = nameOf(d, code);
        const glyph = chevrons[a.axis][a.sign > 0 ? 1 : 0];
        return (
          '<div data-code="' +
          code +
          '" class="motion" aria-label="' +
          keyName(code) +
          ' ' +
          label +
          '">' +
          cap(code) +
          '<span>' +
          (lesson ? glyph : label) +
          '</span></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
const stick = (j) => '<div class="throttle" data-side="' + j + '"><span></span></div>';
function thumb(j) {
  return `<div class="throttle thumb touch-surface" data-side="${j}" data-joystick="${j}" aria-label="${j ? 'Right' : 'Left'} stick"><span></span><i></i><i></i><i></i><i></i></div>`;
}
export function consoleMarkup(s) {
  return `<section id="deck">
    <div id="pilot-badge" class="pilot-panel"><i></i><strong></strong><span></span></div>
    <div id="next-key" class="pilot-panel" role="status" aria-live="polite" hidden></div>
    <div id="hands" class="pilot-panel" hidden></div>
    <div id="task-lamps" class="pilot-panel" hidden>${Array(9).fill('<i></i>').join('')}</div>
    ${thumb(0)}${thumb(1)}
    ${dials(s)}
    ${gradePanel(s)}
  </section>`;
}
// Keep the key up during a landing. A release cap is a reminder, not
// another hold for the touch or assisted controls.
export function instructionHTML(hint) {
  const { code, text, hold, fine, tap, release, prefix } = hint;
  const status = prefix ? '<b class="key-status">' + prefix + '</b>' : '';
  const lead = hold ? '<span>Hold</span>' : prefix && !fine ? '<span>Press</span>' : '';
  if (release || fine || tap) {
    const chord = release
      ? '<span>Release</span>' + cap(release)
      : tap
        ? cap('Shift') + ' + ' + cap(code) + '<span>and tap</span>' + cap(tap)
        : lead + cap('Shift') + ' + ' + cap(code);
    return status + chord + '<b class="key-goal">' + text[0].toUpperCase() + text.slice(1) + '</b>';
  }
  const chord = code ? lead + cap(code) : '';
  return status + chord + '<b>' + (code && hold ? 'to ' : '') + text + '</b>';
}
function prompt(s, tool) {
  const hint = s.done ? null : s.hint;
  const next = by('next-key');
  next.hidden = !hint && !s.done;
  if (next.hidden) return;
  const code = hint?.code;

  const hit = s.target?.touched && s.impact;
  const text =
    hint?.text ??
    (s.rodeo?.result || undefined) ??
    (hit
      ? { touch: 'Gentle touch', scrape: 'Scraped the line', crack: 'Cracked the line' }[hit.type] +
        ' · ' +
        hit.speed.toFixed(1) +
        ' ft/s'
      : s.lesson
        ? 'First load delivered'
        : 'Shift complete');
  next.dataset.hit = hit?.type ?? (s.done && !s.done.ok ? 'crack' : '');
  const id = [s.pilot, code, hint?.prefix, text, hint?.hold, hint?.fine, hint?.tap, hint?.release].join();
  if (next.dataset.key !== id) {
    next.dataset.key = id;
    next.innerHTML =
      (s.done?.ok && (!hit || hit.type === 'touch') ? icon('tick') : '') +
      (hint ? instructionHTML(hint) : '<b>' + text + '</b>') +
      '<i></i>';
    next.classList.toggle('release', !!hint?.release);
  }
  for (const key of next.querySelectorAll('kbd')) {
    const k = key.dataset.cap;
    key.classList.toggle(
      'held',
      tool !== 1 ? footHeld(s.drive, k) : k === 'Shift' ? s.drive.fine : held(s.drive, k),
    );
  }
  const bar = next.lastChild;
  bar.style.transform = 'scaleX(' + (s.lesson?.progress ?? 0) + ')';
}
function hands(s, tool) {
  const L = s.lesson,
    d = s.drive;
  const panel = by('hands');
  panel.hidden = !!s.done;
  if (panel.hidden) return;
  const token = [d.mode, d.pattern, d.arrows, tool].join('/');
  if (token !== panel.dataset.pattern) {
    panel.dataset.pattern = token;
    panel.classList.toggle('ground', tool !== 1);
    panel.innerHTML =
      tool !== 1
        ? stick(0) + footKeys(d, tool)
        : stick(0) +
          group(d, 0, L) +
          (L
            ? '<div class="hand-seam"></div>'
            : '<div class="precision" data-code="Shift"><kbd>Shift</kbd><span>Fine</span></div>') +
          group(d, 1, L) +
          stick(1);
  }
  for (const e of panel.querySelectorAll('[data-code]')) {
    const code = e.dataset.code;
    if (tool !== 1) {
      e.classList.toggle('invited', s.hint?.code === code || (code === 'Shift' && !!s.hint?.fine));
      e.classList.toggle('held', footHeld(d, code) || (code === 'KeyF' && s.t - d.emptyAt < 0.21));
      continue;
    }
    const a = actionFor(d, code);
    const b = actionFor(d, s.hint?.code);
    const selected =
      code === s.hint?.tap ||
      (code === 'Shift' && s.hint?.fine) ||
      (a ? b && a.axis === b.axis && a.sign === b.sign : s.hint?.code === code);
    const future = L && !selected && !L.seen?.[a?.axis + a?.sign];
    e.classList.toggle('future', !!future);
    e.classList.toggle('invited', !!selected);
    e.classList.toggle('held', held(d, code));
  }
  moveSticks(d, panel.querySelectorAll('.throttle'), tool === 1 ? proBoomAxis(d) : -1);
}
function moveSticks(d, sticks, keyboardBoom = -1) {
  for (const e of sticks) {
    const q = Number(e.dataset.side) * 2;
    const x = d.levers[q],
      y = d.levers[q + 1] * (q + 1 === keyboardBoom ? -1 : 1);
    const f = 1 / Math.max(1, Math.hypot(x, y));
    e.firstChild.style.transform =
      'translate(' + (91 * x * f).toFixed(1) + '%,' + (91 * y * f).toFixed(1) + '%)';
    e.classList.toggle('flow', Math.abs(x) + Math.abs(y) > 0.09);
  }
}
export function updateSeat(game, mode, c, project, w, h, scale) {
  const s = game.state;
  const L = s.lesson,
    d = s.drive,
    junior = d.mode === 'junior';
  const deck = by('deck');
  deck.classList.toggle('training', !!L);
  const chip = by('pilot-badge');
  set(chip.children[1], junior ? 'Junior' : 'Pro');
  chip.children[2].hidden = junior;
  set(chip.children[2], d.pattern);
  chip.classList.toggle('jr', junior);
  const lights = by('task-lamps');
  lights.hidden = !L || !L.stage || !!s.done;
  if (!lights.hidden) {
    for (let i = 0; i < lights.children.length; i++) {
      const n = lights.children[i];
      n.classList.toggle('passed', i < L.stage);
      n.classList.toggle('working', i === L.stage);
    }
  }
  instrumentsFor(game, mode);
  updateGrade(game);
  gradeWindow(game, c, project, w, h, scale);
  groundPanel(game, c, project, w, h, scale);
  prompt(s, game.tool);
  hands(s, game.tool);
  if (document.body.hasAttribute('data-touched')) {
    const sticks = deck.querySelectorAll('.thumb');
    for (const e of sticks) {
      const side = +e.dataset.side;
      const keys = side
        ? game.tool !== 1
          ? ['Space', '', '', '']
          : junior
            ? ['Space', 'KeyE', 'KeyI', 'KeyK']
            : ['KeyJ', 'KeyL', 'KeyI', 'KeyK']
        : ['KeyA', 'KeyD', 'KeyW', 'KeyS'];
      // The thumb stick follows the physical lever, even when the lesson
      // labels its directions with the equivalent keyboard shortcuts.
      if (game.tool === 1 && side * 2 + 1 === proBoomAxis(d)) [keys[2], keys[3]] = [keys[3], keys[2]];
      const goal = actionFor(d, s.hint?.code)?.code;
      e.hidden = !!s.done || !!(L && L.stage === 0 && !keys.includes(goal));
      if (e.hidden) continue;
      const labels = e.querySelectorAll('i');
      keys.forEach((code, i) => {
        const a = actionFor(d, code);
        const visible = !L || goal === code || L.seen?.[a.axis + a.sign];
        if (game.tool !== 1 && side) {
          set(labels[i], i === 0 ? (game.tool === 2 ? 'Jet + vac' : 'Scan') : '');
          labels[i].classList.toggle('cue', s.hint?.code === 'Space' && i === 0);
          return;
        }
        if (game.tool !== 1) {
          const names = game.tool === 2 ? ['Left', 'Right', 'Out', 'In'] : ['Left', 'Right', '', ''];
          set(labels[i], names[i]);
          labels[i].classList.toggle('cue', s.hint?.code === code);
          return;
        }
        set(labels[i], visible ? (L ? keyName(code) : nameOf(d, code)) : '');
        labels[i].classList.toggle('cue', goal === code);
      });
    }
    moveSticks(d, sticks);
  }
  if (game.tool === 1) linkGuide(s, c, project, w, h, scale);
  if (L && !s.done) trainingGuide(s, c, project, w, h, scale, by('hands').getBoundingClientRect());
}
