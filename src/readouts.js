import { watch } from './rodeo-events.js';
import { tankMeter } from './ground-panel.js';
import { TOOLNAMES, LEVELS3 } from './content.js';
import { icon } from './icons.js';
import { clip } from './controls.js';
import { contactClass, speedBands } from './machine.js';

export const toolIcons = ['', 'excavator', 'water', 'radar'];
export const money = (n) => '$' + n.toLocaleString('en-US');
export function clock(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  return (
    ((h + 11) % 12) +
    1 +
    ':' +
    String(Math.floor(minutes % 60)).padStart(2, '0') +
    ' ' +
    (h < 12 ? 'AM' : 'PM')
  );
}
export const pct = (a, bound = 1) =>
  Math.min(Math.round(a * 100), a < bound ? Math.round(bound * 100) - 1 : 100) + '%';
export const gradePct = (a) =>
  a >= 1 ? '100%' : (Math.min(a < 0.95 ? 949 : 999, Math.round(a * 1000)) / 10).toFixed(1) + '%';
const put = (id, t) => {
  const el = document.getElementById(id);
  if (el.textContent !== t) el.textContent = t;
};
const lock = icon('lock', 13);
const globalKeys = [
  ['C', 'Camera', 'cam', 'view', 'Change camera'],
  ['V', 'Peek', 'peek', 'eye', 'Hold to look into the trench'],
  ['M', 'Mode', 'pilot', 'mode', 'Switch between Pro and Junior'],
  ['P', 'Pattern', 'pattern', 'pattern', 'Swap ISO and SAE in Pro'],
  ['H', 'Help', 'help', 'help', 'Controls'],
  ['Tab', 'X-ray', 'xray', 'layers', 'X-ray after the shift'],
  ['R', 'New', 'restart', 'retry', 'New street'],
  ['B', 'Journal', 'journal', 'book', 'Field journal'],
  ['N', 'Sound', 'sound', 'speaker', 'Toggle sound'],
  ['Esc', 'Pause', 'pause', 'pause', 'Pause the shift'],
];
function shortcuts(rodeo) {
  return globalKeys
    .map(
      ([code, title, action, glyph, label]) =>
        `<button data-action="${action}" title="${label} (${code})" aria-label="${label}"><kbd>${code}</kbd>${icon(glyph, 14)}<span>${rodeo && code === 'R' ? 'Retry' : title}</span></button>`,
    )
    .join('');
}
export function dials(s) {
  const tools = [1, 2, 3]
    .map((n) => {
      const locked = !s.spec.tools.includes(n);
      const name = TOOLNAMES[n];
      const level = LEVELS3.findIndex((l) => l.tools.includes(n)) + 1;
      return `<button data-action="tool${n}" id="implement-${n}" ${locked ? 'class="unissued"' : ''} title="${name} ${locked ? '🔒 Unlocks in level ' + level : '(' + n + ')'}">
      ${icon(toolIcons[n], 21)}<kbd>${n}</kbd><span>${locked ? '<span aria-label="🔒 Locked">' + lock + '</span> ' + (n === 2 ? 'Hydrovac' : 'Radar') : name}</span></button>`;
    })
    .join('');
  const lesson = !!s.lesson;
  const place = s.scene.label.split(' · ')[0];
  const name = s.base.name;
  const position = s.rodeo
    ? 'R' + s.base.heat
    : s.base.endless
      ? 'N' + s.shift
      : s.base.id === 'free'
        ? icon('excavator', 22)
        : String(s.i + 1).padStart(2, '0');
  return `
    <nav id="shortcuts" class="pilot-panel" aria-label="Keyboard shortcuts">${shortcuts(s.rodeo)}</nav>
    <div id="dispatch" class="pilot-panel" ${lesson ? 'hidden' : ''}>
      <div class="shift-line"><div class="jobno">${position}</div>
      <div><small>${s.rodeo ? 'Rodeo · ' : ''}${place}${s.scene.rain ? ' · Rain' : ''}</small><b id="objective">${name}</b></div></div>
      <div id="work-status">${s.rodeo ? '<time id="race-clock"></time><span id="course-state"></span>' : ''}</div>
    </div>
    <div id="instruments" class="pilot-panel">
      ${tankMeter()}
      <div id="teeth-speed">
        <div><span>Teeth</span><strong id="live-speed"></strong><small>ft/s</small></div>
        <div id="dial"><i id="high-water"></i><em id="dial-needle"></em></div>
        <div class="bands"><span>Touch</span><span>Scrape</span><span>Crack</span></div>
      </div>
      <div id="payload"><div>${icon('bucket', 16)} <b id="bucket-value"></b><div class="hopper"><i></i></div></div><div>${icon('truck', 16)} <b id="bed-value"></b></div></div>
    </div>
    <div id="issued-tools" class="pilot-panel">${
      s.rodeo
        ? '<div class="medal-dial"><span>Gold <b>' +
          s.base.gold +
          ' s</b></span><span>Silver <b>' +
          s.base.silver +
          ' s</b></span><span>Bronze <b>Finish</b></span></div>'
        : tools
    }</div>
    <div id="site-message" class="pilot-panel" role="status" hidden></div>
    <button id="resultButton" class="primary" data-action="result" hidden>Report <kbd>Enter</kbd></button>`;
}
export function measured(s) {
  return s.impact && (s.finishedAt ?? s.t) - s.hitTime < 1.28 ? s.impact.speed : (s.speed ?? 0);
}
export function rate(speed, d = { mode: 'pro' }) {
  return { touch: '#76e7a4', scrape: '#ffd050', crack: '#ff7760' }[contactClass(d, speed)];
}
export function instrumentsFor(game, mode) {
  const s = game.state,
    L = s.lesson,
    d = s.drive,
    el = (id) => document.getElementById(id);
  const riding = mode === 'play' && !s.done;
  const lessonActive = !!L && riding;
  const strip = el('shortcuts');
  strip.classList.toggle('after', !riding);
  strip.querySelector('[data-action=peek]').classList.toggle('active', d.peek);
  const tools = el('issued-tools');
  tools.hidden = !!L || !riding;
  if (!tools.hidden && !s.rodeo)
    for (let i = 1; i <= 3; i++) {
      const key = el('implement-' + i);
      key.classList.toggle('selected-tool', game.tool === i);
      key.classList.toggle('invited', s.hint?.code === 'Digit' + i);
    }
  const panel = el('instruments');
  panel.hidden = !!(L && L.stage < 3);
  if (!panel.hidden) {
    el('teeth-speed').hidden = !!L || game.tool !== 1;
    el('payload').hidden = game.tool !== 1 || !!s.rodeo;
    panel.hidden = game.tool === 3;
    const speed = measured(s);
    if (!L) {
      put('live-speed', speed.toFixed(1));
      el('live-speed').style.color = rate(speed, d);
      const [touch, scrape] = speedBands(d);
      const end = touch * 4;
      // Exact threshold positions, one shared scale and a peak tick
      // that holds through the stop before the impact report opens.
      const pos = (q) => (100 * clip(q / end, 0, 1)).toFixed(2) + '%';
      el('dial-needle').style.left = pos(speed);
      el('high-water').style.left = pos(s.peak || 0);
      el('high-water').style.background = rate(s.peak || 0, d);
      el('dial').title =
        'Touch below ' + touch + ' ft/s · Scrape below ' + scrape + ' ft/s · Crack from ' + scrape + ' ft/s';
    }
    const load = s.B.load / s.capacity;
    put('bucket-value', s.capacity - s.B.load < 0.000001 ? '100%' : pct(load));
    put('bed-value', pct(s.truckLoad / s.capacity, Math.ceil(s.truckLoad / s.capacity) || 1));
    if (s.truckLoad >= s.capacity - 0.00008) put('bed-value', '×' + (s.truckLoad / s.capacity).toFixed(1));
    el('payload').querySelector('i').style.transform = 'scaleX(' + clip(load, 0, 1) + ')';
    el('payload').classList.toggle('full', load > 0.999);
  }
  el('resultButton').hidden = mode !== 'post';
  if (s.rodeo) {
    const r = s.rodeo;
    const desc =
      r.id === 'tires'
        ? r.score + ' / 3 on post'
        : r.id === 'pins'
          ? 'Red only'
          : r.held
            ? 'Ball in bucket'
            : 'Shot away';
    put('race-clock', watch(r.time));
    put('course-state', s.done ? r.trophy : desc);
  } else if (!L) {
    const places = [clock(s.clock + s.scene.start)];
    if (Number.isFinite(s.spec.par)) places.push('Par ' + clock(s.scene.start + s.spec.par));
    if (s.base.endless && s.streak > 0) places.push(s.streak + ' clean');
    if (s.fines) places.push('−\u2060' + money(s.fines));
    if (s.caves) places.push(s.caves === 1 ? '1 cave-in' : s.caves + ' cave-ins');
    put('work-status', places.join(' · '));
    if (s.box) put('objective', s.box.grade.toFixed(1) + ' ft · ' + gradePct(s.acc) + ' on grade');
  }
  const toast = el('site-message');
  toast.hidden = !s.msgT || !s.msg || (lessonActive && !s.msg.startsWith('🔒')) || !!s.done;
  if (!toast.hidden) {
    const text = s.msg.replace(/^🔒 /, '');
    if (toast.dataset.plain !== text) {
      toast.dataset.plain = text;
      toast.textContent = text;
      if (s.msg.startsWith('🔒')) toast.insertAdjacentHTML('afterbegin', lock + ' ');
    }
  }
}
