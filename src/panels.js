import { EVENTS, watch } from './rodeo-events.js';
import { keyName, mapOf } from './controls.js';
import { LEVELS3, CARDS, TOOLNAMES, SCENES } from './content.js';
import { icon, speaker } from './icons.js';
import { clock, money, gradePct, toolIcons } from './instruments.js';

export function button(action, label, cls = '', title = '') {
  return (
    '<button type="button" class="' +
    cls +
    '" data-action="' +
    action +
    '"' +
    (title ? ' title="' + title + '"' : '') +
    '>' +
    label +
    '</button>'
  );
}
export function stars(n) {
  return (
    '<span class="stars" aria-label="' +
    n +
    ' stars out of three">' +
    '★'.repeat(n) +
    '<span>' +
    '★'.repeat(3 - n) +
    '</span></span>'
  );
}
const touching = () => globalThis.matchMedia?.('(pointer: coarse)').matches;
const notes = (key = 'B') =>
  button(
    'journal',
    icon('book', 16) + ' Journal <kbd>' + key + '</kbd>',
    'flat',
    'Field journal (' + key + ')',
  );
const pad = (n) => String(n).padStart(2, '0');
const jobName = (S) =>
  S.rodeo
    ? 'Heat ' + S.base.heat
    : S.base.id === 'free'
      ? 'Free dig'
      : S.base.endless
        ? 'Shift ' + pad(S.shift)
        : 'Level ' + pad(S.i + 1);

function showTools(S) {
  const previous = LEVELS3[S.i - 1]?.tools ?? [];
  return (
    '<div class="issued">' +
    [1, 2, 3]
      .map((n) => {
        const locked = !S.spec.tools.includes(n);
        const why = 'Unlocks in level ' + (LEVELS3.findIndex((l) => l.tools.includes(n)) + 1);
        const badge = locked
          ? why
          : touching()
            ? previous.includes(n)
              ? 'Available'
              : '<b>New</b>'
            : previous.includes(n)
              ? 'Key ' + n
              : '<b>New</b> · Key ' + n;
        return (
          '<div class="' +
          (locked ? 'dim' : '') +
          '">' +
          (locked ? '<span aria-label="🔒 Locked">' + icon('lock', 17) + '</span>' : icon(toolIcons[n], 18)) +
          '<strong>' +
          TOOLNAMES[n] +
          '</strong><small>' +
          badge +
          '</small></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
export function masthead(S, kind) {
  return (
    '<div class="topPaper legal">' +
    button('orders', icon('back', 16) + ' Work orders <kbd>O</kbd>', 'legal') +
    '<span>' +
    kind +
    ' &nbsp; / &nbsp; ' +
    jobName(S) +
    speaker() +
    '</span></div>'
  );
}
function locationTag(S) {
  const glyph = S.scene.rain ? 'rain' : S.scene.fogLook ? 'fog' : S.scene.light === 'night' ? 'moon' : 'sun';
  return '<div class="location legal">' + icon(glyph, 16) + ' ' + S.scene.label + '</div>';
}
export function panel(html, cls = '') {
  return (
    '<div class="shade"><section class="paper ' +
    cls +
    '" role="dialog" aria-modal="true" aria-labelledby="panelTitle">' +
    html +
    '<div class="paperRail" aria-hidden="true" hidden><i></i></div></section></div>'
  );
}

// Mobile browsers hide the native scrollbar as soon as the hand lifts.
// The ledger keeps its own place marker, even before the first swipe.
export function paperGuide(overlay) {
  const page = overlay.querySelector('.paper .bodyPaper');
  if (!page) return;
  const rail = page.parentElement.querySelector('.paperRail');
  const range = page.scrollHeight - page.clientHeight;
  const y = page.scrollTop;
  const more = range > 2 && range - y > 2;
  page.classList.toggle('moreAbove', range > 2 && y > 2);
  page.classList.toggle('moreBelow', more);
  rail.hidden = range <= 2 || page.offsetWidth > page.clientWidth;
  if (rail.hidden) return;
  const height = Math.max(0, page.clientHeight - 29);
  const thumb = Math.min(height, Math.max(22, Math.round((height * page.clientHeight) / page.scrollHeight)));
  rail.classList.toggle('onLast', !more);
  rail.style.top = page.offsetTop + 10 + 'px';
  rail.style.left = page.offsetLeft + page.offsetWidth - 8 + 'px';
  rail.style.height = height + 'px';
  rail.firstElementChild.style.height = thumb + 'px';
  rail.firstElementChild.style.transform =
    'translateY(' + Math.round((height - thumb) * Math.max(0, Math.min(1, y / range))) + 'px)';
}

// Weather and controller switches can change the length of a briefing.
// Keep the switch at the same height and keyboard focus on the same action.
export function holdPaper(overlay, action, render) {
  const old = overlay.querySelector('.paper .bodyPaper');
  if (!old) return render();
  const selector = '[data-action="' + action + '"]';
  const control = old.querySelector(selector);
  const focused = control === document.activeElement;
  const scroll = old.scrollTop;
  const atEnd = scroll > 0 && old.scrollHeight - scroll - old.clientHeight < 2;
  const top = control?.getBoundingClientRect().top;
  const value = render();
  const page = overlay.querySelector('.paper .bodyPaper');
  if (!page) return value;
  const next = page.querySelector(selector);
  if (scroll > 0)
    page.scrollTop = atEnd
      ? page.scrollHeight
      : next && top != null
        ? next.getBoundingClientRect().top - top
        : scroll;
  if (focused && next) next.focus({ preventScroll: true });
  paperGuide(overlay);
  return value;
}
function weather(S) {
  const current = S.scene.rain ? 'rain' : S.scene.fogLook ? 'fog' : 'clear';
  const fields = [
    ['clear', S.scene.light === 'night' ? 'moon' : 'sun', 'Clear', 'Standard conditions'],
    ['fog', 'fog', 'Fog', 'Atmosphere only'],
    ['rain', 'rain', 'Rain · Hard', 'Wet spoil, more slide, flooding and cave-ins'],
  ];
  return (
    '<div class="weather" role="group" aria-label="Weather"><strong class="legal">Weather <kbd>← →</kbd></strong><div>' +
    fields
      .map(
        ([k, g, t, help]) =>
          '<button type="button" data-action="weather-' +
          k +
          '" aria-pressed="' +
          (k === current) +
          '" title="' +
          help +
          '">' +
          icon(g, 15) +
          t +
          '</button>',
      )
      .join('') +
    '</div></div>'
  );
}
function routeLine(S, records) {
  if (!S.base.endless) return '';
  return (
    '<div class="cleanRun"><span>' +
    icon('streak', 17) +
    ' Crack-free streak <b>' +
    S.streak +
    '</b></span><span>Best <b>' +
    records.best.night +
    '</b></span></div>'
  );
}
export function intro(S, records) {
  const [job, ...body] = S.base.order.split('.');
  const task = S.base.endless
    ? 'Dig between the stakes to <b>' + S.box.grade.toFixed(1) + ' ft.</b>'
    : '<b>' + job + '.</b>';
  const hint = S.target
    ? 'Hold <kbd>Shift</kbd> to stay below ' +
      (S.pilot === 'junior' ? '2.4' : '1.6') +
      ' ft/s near the yellow GAS mark.'
    : S.base.id === 'grade'
      ? 'Cut a flat floor. Hold <kbd>V</kbd> to check the grade.'
      : '';
  const tips = [...S.spec.intro];
  if (S.base.endless) {
    tips[0] =
      'Dump truck on the <b>' + S.truck.side + '</b>. Hydrovac on the <b>' + S.vacTruck.side + '</b>.';
    tips[1] = 'Check the marks with <kbd>3</kbd> and scan with <kbd>Space</kbd>.';
  }
  if (S.base.id === 'grade') {
    const { boom, stick } = mapOf(S.drive);
    tips[0] =
      S.pilot === 'junior'
        ? 'Lower with <kbd>K</kbd>. Pull in with <kbd>S</kbd> to skim the floor. Junior keeps the teeth level.'
        : 'As you pull the stick in with <kbd>' +
          keyName(stick[0]) +
          '</kbd>, tap <kbd>' +
          keyName(boom[0]) +
          '</kbd> to lower the boom. Blend them to keep a level cut.';
  }
  return panel(
    masthead(S, 'Briefing') +
      `
    <div class="bodyPaper">
      ${locationTag(S)}
      <h1 id="panelTitle">${S.spec.name}</h1>
      <p class="order">${task} ${body.join('.').trim()}</p>
      ${hint ? '<div class="how">' + hint + '</div>' : ''}
      <ul class="tips">${tips.map((t) => '<li>' + t + '</li>').join('')}</ul>
      ${routeLine(S, records)}
      ${showTools(S)}
      ${weather(S)}
    </div>
    <div class="footPaper">
      <div class="actions">${button('start', 'Start shift <kbd>Enter</kbd>' + icon('next'), 'primary')}
      <span class="notice">${icon('time', 16)} Par ${clock(S.scene.start + S.spec.par)}</span></div>
    </div>`,
    'intro',
  );
}

function operatorNotes(S) {
  const d = S.drive,
    jr = d.mode === 'junior';
  const keys = mapOf(d);
  const boom = [keyName(keys.boom[1]), keyName(keys.boom[0]), jr ? 'Teeth' : 'Boom', 'up', 'down'];
  const stick = [keyName(keys.stick[1]), keyName(keys.stick[0]), jr ? 'Reach' : 'Stick', 'out', 'in'];
  const lines = [
    ['A', 'D', 'Swing', 'left', 'right'],
    ...(!jr && d.pattern === 'SAE' ? [boom, stick] : [stick, boom]),
    jr ? ['Space', 'E', 'Bucket', 'scoop', 'dump'] : ['J', 'L', 'Bucket', 'curl', 'dump'],
  ];
  const header = jr ? 'Junior' : 'Pro · ' + d.pattern;
  return `<div class="operatorProfile"><strong>${header}</strong>
   <button data-action="pilot"><kbd>M</kbd> Switch mode</button>
   ${jr ? '' : '<button data-action="pattern"><kbd>P</kbd> ISO / SAE</button>'}</div>
   <div class="moveGrid">${lines
     .map(
       ([a, b, label, one, two]) =>
         '<strong>' +
         label +
         '</strong><span><kbd>' +
         a +
         '</kbd> ' +
         one +
         '</span><span><kbd>' +
         b +
         '</kbd> ' +
         two +
         '</span>',
     )
     .join('')}</div>
   <p class="altKeys">${jr ? '← / → swing. ↑ / ↓ control height.' : 'Arrows mirror IJKL.'} Tap for a nudge. Hold <kbd>Shift</kbd> to go slowly.</p>
   <p class="altKeys secondary-help${S.drive.device === 'pad' ? ' pad' : ''}">Drag the two sticks or hold a keycap. On a controller use <kbd>LB</kbd> for fine control and <kbd>RB</kbd> to peek.</p>`;
}
export function pause(S, records) {
  const jr = S.pilot === 'junior';
  const routine = jr
    ? 'Steer the teeth. Hold <kbd>Space</kbd> to scoop.'
    : 'Lower the boom and pull in the stick together. Curl to keep your load.';
  const task = S.rodeo ? S.base.intro[0] : routine + ' Lift above the rails, swing over the truck and tip.';
  return panel(
    masthead(S, 'On hold') +
      `
      <div class="bodyPaper">${locationTag(S)}
        <h1 id="panelTitle">Operator controls</h1>
        ${operatorNotes(S)}
        <ul class="tips">
          <li>${task}</li>
          <li><kbd>V</kbd> Look down. <kbd>C</kbd> Change camera. <kbd>Tab</kbd> X-ray afterward.</li>
          ${S.rodeo ? '<li>Gold ' + S.base.gold + ' s · Silver ' + S.base.silver + ' s · Bronze for finishing.' + (S.rodeo.tires ? ' A missed tire adds three seconds.' : '') + '</li>' : ''}
          ${S.box ? '<li>Reach 85% coverage to submit. For three stars, finish at least 95% of the floor on grade.</li>' : ''}
          ${S.scene.rain ? '<li>Wet soil is heavier. Flooding hides the grade. A cave-in costs one star.</li>' : ''}
          ${S.spec.tools.includes(2) ? '<li><kbd>2</kbd> Move the hydrovac with WASD. Hold <kbd>Space</kbd> to blast and vacuum the soil. Press <kbd>F</kbd> to empty the tank. Break asphalt with the excavator first.</li>' : ''}
          ${S.spec.tools.includes(3) ? '<li><kbd>3</kbd> Move the radar with A and D. <kbd>Space</kbd> scans the ground. The apex of an echo shows its depth.</li>' : ''}
        </ul>
        ${S.rodeo ? button('yard', icon('medal') + ' All events <kbd>G</kbd>', 'flat') : showTools(S)}
        <p class="altKeys"><kbd>O</kbd> Work orders · <kbd>N</kbd> Sound · <kbd>H</kbd> Help</p>
      </div>
      <div class="footPaper">
        <div class="actions">${button('resume', 'Resume <kbd>Esc</kbd>', 'primary')}${notes()}${button('restart', (S.rodeo ? 'Retry ' : 'New street ') + '<kbd>R</kbd>', 'secondary')}</div>
      </div>`,
    'paused',
  );
}
function firstResult(S) {
  const seconds = Math.floor(S.finishedAt);
  const elapsed = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return panel(
    masthead(S, 'Report') +
      `
   <div class="bodyPaper">
     ${locationTag(S)}
     <div class="reportTitle"><h1 id="panelTitle">First load in</h1>${stars(S.stars)}</div>
     <div class="first-load">${icon('truck', 49)}<div><strong>One full bucket</strong><small>${S.truckLoad.toFixed(2)} ft³ · ${elapsed} · ${S.pilot === 'junior' ? 'Junior' : 'Pro ' + S.pattern}</small></div></div>
     <p class="order">Next stop, the Mission. Find the gas line by touch.</p>
   </div>
   <div class="footPaper">
     <div class="actions">${button('next', 'Level 2 <kbd>Enter</kbd>' + icon('next', 17), 'primary')}${button('xray', icon('layers') + ' X-ray <kbd>Tab</kbd>', 'secondary')}</div>
     <div class="actions smallActions">${button('free', 'Free dig <kbd>F</kbd>', 'flat')}${notes()}${button('restart', 'Again <kbd>R</kbd>', 'flat')}</div>
   </div>`,
    'report',
  );
}

// These are the jobs to improve next time. Several missed standards can
// share one penalty in the prototype, so this is not a list of deductions.
export function nextAttempt(S) {
  const goals = [];
  if (S.caves) goals.push('prevent cave-ins');
  if (S.cracks) goals.push('avoid cracks');
  if (S.scrapes >= 2) goals.push('keep to one scrape or fewer');
  if (S.acc < 0.95) goals.push('reach 95% grade accuracy');
  if (S.late) goals.push('finish by ' + clock(S.scene.start + S.spec.par));
  if (!goals.length)
    return S.box
      ? 'Three stars take a shift under par with no cracks or cave-ins, at most one scrape and at least 95% grade accuracy.'
      : 'Three stars take a shift under par with no cracks and at most one scrape.';
  const last = goals.pop();
  return (
    'For three stars, ' +
    (goals.length ? goals.join(', ') + (goals.length > 1 ? ', and ' : ' and ') : '') +
    last +
    '.'
  );
}
export function result(S, records) {
  if (S.rodeo) {
    const r = S.rodeo,
      event = S.base,
      next = EVENTS[event.heat % 3];
    const best = records.heats[event.id];
    return panel(
      masthead(S, 'Rodeo') +
        `
      <div class="bodyPaper">${locationTag(S)}
        <div class="reportTitle"><h1 id="panelTitle">${r.result}</h1></div>
        <div class="first-load heat-medal medal-${r.medal}">
          <b aria-hidden="true">${r.medal ? '★' : '×'}</b><div><strong>${r.trophy} · ${watch(r.time)}</strong>
          <small>${r.personal ? 'Personal best' : best ? 'Best ' + watch(best) : event.name}${r.misses ? ' · +' + 3 * r.misses + ' s in misses' : ''}</small></div>
        </div>
        <p class="order">${S.done.ok ? event.name + ' · Gold ' + event.gold + ' s · Silver ' + event.silver + ' s' : event.order}</p>
      </div>
      <div class="footPaper">
        <div class="actions">${button('next', (S.done.ok ? next.name : 'Retry') + ' <kbd>Enter</kbd>' + icon('next', 17), 'primary')}${button('restart', 'Again <kbd>R</kbd>', 'secondary')}</div>
        <div class="actions smallActions">${button('surface', 'Street <kbd>Esc</kbd>', 'flat')}${button('xray', 'X-ray <kbd>Tab</kbd>', 'flat')}${button('yard', icon('medal', 16) + ' Events <kbd>G</kbd>', 'flat')}</div>
      </div>`,
      'report',
    );
  }
  if (S.lesson) return firstResult(S);
  const finds = S.objs.filter((o) => o.find),
    found = finds.filter((o) => o.found).length;
  const minutes = Math.max(S.late ? S.spec.par + 0.1 : 0, Math.round(S.clock * 10) / 10);
  const data = [
    [S.late ? 'Over par' : 'Time', minutes + ' / ' + S.spec.par + ' min', S.late],
    ['Fines', money(S.fines)],
    ['Cracks', S.cracks, !!S.cracks],
    ['Scrapes', S.scrapes, S.scrapes >= 2],
    ['Gentle touches', S.touches],
    ['Finds', found + ' / ' + finds.length],
  ];
  if (S.target?.mark)
    data.push(
      ['Paint error', Math.abs(S.target.mark.off).toFixed(1) + ' ft'],
      ['Line depth', S.target.d.toFixed(1) + ' ft'],
    );
  if (S.box)
    data.push(
      ['Box cleared', (100 * S.progress).toFixed(1) + '%'],
      ['Grade accuracy', gradePct(S.acc), S.acc < 0.95],
      [
        S.scene.rain ? 'Cave-ins' : 'Target depth',
        S.scene.rain ? S.caves || 0 : S.box.grade.toFixed(1) + ' ft',
      ],
      ['Overdig', S.overdig.toFixed(2) + ' ft³'],
    );
  const next = S.base.endless
    ? 'Shift ' + (S.shift + 1)
    : LEVELS3[S.i + 1]?.endless
      ? 'Night Shift'
      : 'Level ' + (S.i + 2);
  const newTool = LEVELS3[S.i + 1]?.tools.find((t) => !S.spec.tools.includes(t));
  const progress = newTool
    ? '<div class="unlocked">' +
      icon(toolIcons[newTool], 17) +
      ' Next level unlocks the ' +
      TOOLNAMES[newTool].toLowerCase() +
      '.</div>'
    : '';
  const verdict = S.impact ? (S.impact.type === 'touch' ? 'Gentle touch' : S.impact.type) : '';
  return panel(
    masthead(S, 'Report') +
      `
    <div class="bodyPaper">${locationTag(S)}
      <div class="reportTitle"><h1 id="panelTitle">Shift complete</h1>${stars(S.stars)}</div>
      ${S.impact ? `<p class="contact ${S.impact.type}"><b>${verdict}</b> · ${S.impact.speed.toFixed(1)} ft/s at the ${CARDS[S.impact.id].t}.</p>` : ''}
      ${routeLine(S, records)}
      <div class="finalNumbers">${data.map(([k, a, miss]) => '<div' + (miss ? ' class="miss"' : '') + '><span>' + k + '</span><b>' + a + '</b></div>').join('')}</div>
      <p class="rules">${nextAttempt(S)}</p>
      ${progress}
      ${S.base.id === 'feel' ? button('yard', icon('medal', 18) + ' Excavator Rodeo unlocked <kbd>G</kbd>' + icon('next', 16), 'open-yard') : ''}
    </div>
    <div class="footPaper">
      <div class="actions">${button('xray', icon('layers') + ' Reveal X-ray <kbd>Tab</kbd>', 'primary')}${button('next', next + ' <kbd>Enter</kbd>' + icon('next', 17), 'secondary')}</div>
      <div class="actions smallActions">${button('surface', 'Street <kbd>Esc</kbd>', 'flat')}${notes()}${button('restart', 'New street <kbd>R</kbd>', 'flat')}</div>
    </div>`,
    'report',
  );
}

export function orders(S, records, from = 'intro') {
  const list = LEVELS3.map((l, i) => {
    const location = l.endless ? 'Endless · Random street' : SCENES[l.scene].label.split(' · ')[0];
    const rating = records.best[l.id];
    const score = l.endless
      ? '<span class="scoreText">' + icon('streak', 16) + ' Best ' + rating + '</span>'
      : rating
        ? stars(rating)
        : '<span class="ticketHint">' + ['Pilot', 'Touch', 'Grade', 'Hydrovac', 'Radar'][i] + '</span>';
    const number = '<span class="stub">' + (l.endless ? '∞' : pad(i + 1)) + '</span>';
    const text =
      '<span class="ticketTitle"><strong>' + l.name + '</strong><small>' + location + '</small></span>';
    return button(
      'order-' + i,
      number + text + score + icon('forward', 16),
      'ticket' + (l.endless ? ' endless' : '') + (i === S.i ? ' current' : ''),
    );
  }).join('');
  const returnTo =
    from === 'pause'
      ? 'Back to pause'
      : from === 'result'
        ? 'Back to report'
        : from === 'title'
          ? 'Title screen'
          : 'Back to briefing';
  return panel(
    `
    <div class="topPaper legal">${button('title', icon('back', 16) + ' Title screen <kbd>T</kbd>', 'legal', 'Return to title screen')}<span>San Francisco${speaker()}</span></div>
    <div class="bodyPaper">
      <h1 id="panelTitle">Work orders</h1>
      <p class="order">Choose <kbd>1–6</kbd> for a new street.</p>
      <nav aria-label="Work orders" class="tickets">${list}</nav>
    </div>
    <div class="footPaper">
      <div class="actions smallActions">${button('back', icon('back', 16) + returnTo, 'flat')}${button('yard', icon(records.best.feel ? 'medal' : 'lock', 16) + ' Rodeo <kbd>G</kbd>', 'flat')}${notes()}</div>
    </div>`,
    'orders',
  );
}
