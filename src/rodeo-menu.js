// The thumbnails are camera shots of keyboard runs in this build.
// See tests/rodeo-cards.mjs for the exact lens and release frame.
import { icon, speaker } from './icons.js';
import { button } from './panels.js';
import { EVENTS, podium, medalName, watch } from './rodeo-events.js';

export function rodeo(s, records) {
  const unlocked = !!records.best.feel;
  const seat = s.pilot === 'junior' ? 'Junior' : 'Pro · ' + s.pattern;
  const cards = EVENTS.map((e) => {
    const best = records.heats[e.id];
    const level = best ? podium(e, best) : 0;
    const saved = best
      ? '<span class="prize medal-' +
        level +
        '">' +
        icon('medal', 17) +
        ' ' +
        medalName[level] +
        ' · ' +
        watch(best) +
        '</span>'
      : '';
    return `<button type="button" data-action="heat-${e.heat}" class="heat" ${unlocked ? '' : 'disabled'}>
     <div class="course ${e.id}"><kbd>${unlocked ? e.heat : icon('lock', 18)}</kbd></div>
     <div class="eventText"><div><strong>${e.name}</strong>${unlocked ? icon('forward', 18) : ''}</div>
     <p>${e.order}</p>
     <div class="eventBest">${saved || '<small>Gold ' + e.gold + ' s · Silver ' + e.silver + ' s</small>'}</div></div>
   </button>`;
  }).join('');
  return `<section class="yard" aria-labelledby="yardHeading">
   <div class="frontArt"></div>
   <div class="yardInner">
    <div class="yardNav">${button('leave-yard', icon('back', 17) + ' Back <kbd>Esc</kbd>')}
    ${button('pilot', '<kbd>M</kbd> ' + seat, 'yardMode')}${speaker()}</div>
    <header><span class="legal">${icon(unlocked ? 'medal' : 'lock', 17)} ${unlocked ? 'Three timed events' : 'Complete Level 2 to enter'}</span>
      <h1 id="yardHeading">Excavator Rodeo</h1>
    </header>
    <div class="courseList">${cards}</div>
    <div class="yardFooter">${unlocked ? '<p>Choose <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> · The clock starts on your first move.</p>' : button('to-feel', 'Play Level 2 <kbd>Enter</kbd>', 'primary')}
     ${button('title', 'Title screen <kbd>T</kbd>')}</div>
   </div>
 </section>`;
}
