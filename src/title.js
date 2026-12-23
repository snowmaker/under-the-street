import { wordmark } from './identity.js';
import { LEVELS3, SCENES, CARDS } from './content.js';
import { icon, speaker } from './icons.js';
import { button, panel } from './panels.js';

export function suggestedJob(best) {
  const i = LEVELS3.findIndex((l) => !best[l.id] || l.endless);
  return i < 0 ? 0 : i;
}

function seatCard(mode, selected, pattern) {
  const pro = mode === 'pro';
  const glyph = pro
    ? '<path d="M3 25h20l-2-4H5zm29 0h20l-2-4H34zM13 21 9 10m32 11 5-11"/><circle cx="8" cy="7" r="3.7"/><circle cx="47" cy="7" r="3.7"/><path d="M6 17h14m14 0h14"/>'
    : '<path d="M6 15h8m27 0h8m-21 6v8m0-27v7"/><circle cx="28" cy="15" r="10"/><path d="M24 11l3 5h6l-3 4h-6l-3-5Z"/>';
  return `<button data-action="select-${mode}" aria-pressed="${selected === mode}" class="seatCard">
    <span class="seatStamp"><svg aria-hidden="true" viewBox="0 0 56 31" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">${glyph}</svg><i>${icon('tick', 14)}</i></span>
    <b>${pro ? 'Pro' : 'Junior'}</b>
    <small>${pro ? pattern + ' · Two sticks' : 'Steer the teeth'}</small>
  </button>`;
}
export function title(S, records) {
  const paused = !!(S.started && !S.done);
  const job = paused ? S.base : LEVELS3[suggestedJob(records.best)];
  const place = paused
    ? S.scene.label.split(' · ')[0]
    : job.endless
      ? 'Random street'
      : SCENES[job.scene].label.split(' · ')[0];
  const start = paused
    ? 'Resume'
    : job.id === 'meet'
      ? 'Start first shift'
      : job.endless
        ? 'Start Night Shift'
        : 'Continue';
  const stars = LEVELS3.filter((l) => !l.endless).reduce((sum, l) => sum + records.best[l.id], 0);
  const count = Object.keys(records.cards).length;
  const chip = (key, action, label, ico, stat = '') =>
    button(
      action,
      '<kbd>' + key + '</kbd>' + icon(ico, 18) + ' ' + label + '<small>' + stat + '</small>',
      'frontRow',
    );
  const step =
    '<span><b>' +
    start +
    '</b><small>' +
    place +
    ' · ' +
    job.name +
    '</small></span><kbd>Enter</kbd>' +
    icon('next', 24);
  return `<section class="landing seats" aria-labelledby="openingTitle">
    <div class="frontArt" aria-hidden="true"></div>
    <div class="frontShade" aria-hidden="true"></div>
    <div class="station">
      <div class="locality"><span class="marks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span> San Francisco</div>
      <h1 id="openingTitle">${wordmark()}</h1>
      <nav class="frontMenu" aria-label="Main menu">
        <div class="pickSeat">Choose your controls <span><kbd>←</kbd> <kbd>→</kbd></span></div>
        <div class="choices" role="group" aria-label="Control mode">
          ${seatCard('pro', S.pilot, S.pattern)}
          ${seatCard('junior', S.pilot, S.pattern)}
        </div>
        ${button('dispatch', step, 'takeJob')}
        <div class="frontLinks">
          ${chip('F', 'free', 'Free dig', 'excavator')}
          ${chip('O', 'orders', 'Work orders', 'clipboard', '<span>★</span> ' + stars + ' / 15')}
          ${chip('G', 'yard', 'Excavator Rodeo', records.best.feel ? 'medal' : 'lock', records.best.feel ? Object.keys(records.heats || {}).length + ' / 3' : 'Level 2')}
          ${chip('B', 'journal', 'Field journal', 'book', count + ' / ' + Object.keys(CARDS).length)}
        </div>
      </nav>
    </div>
    ${speaker('frontSound')}
  </section>`;
}

export function unsupported() {
  const dialog = panel(
    `<div class="topPaper legal">Under the Street</div>
    <div class="bodyPaper">
      <h1 id="panelTitle">WebGL 2 unavailable</h1>
      <p>Turn on hardware acceleration or try a browser with WebGL 2. You can still read the field journal.</p>
    </div>
    <div class="footPaper"><div class="actions">
      ${button('retryGraphics', 'Try again', 'primary')}
      ${button('journal', icon('book', 18) + ' Journal', 'flat')}
      ${button('title', 'Title screen', 'flat')}
    </div></div>`,
    'graphicError',
  );
  return `<div class="landing"><div class="frontArt" aria-hidden="true"></div>${dialog}</div>`;
}
