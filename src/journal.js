import { CARDS, SCENES } from './content.js';
import { button } from './panels.js';
import { icon } from './icons.js';
import { plate } from './plates.js';

const filing = [
  [
    'Utilities',
    [
      ['electric', 'Electric duct bank', '#ff715d'],
      ['gas', 'Gas main', '#f3c444'],
      ['steam', 'Steam main', '#f3c444'],
      ['water', 'Drinking water', '#5eaeff'],
      ['sewer', 'Combined sewer', '#76cf90'],
      ['fiber', 'Fiber optics', '#ff903f'],
      ['deadduct', 'Abandoned duct', '#afb3b6'],
      ['awss', 'Fire main', '#5eaeff'],
    ],
  ],
  [
    'Under the city',
    [
      ['cistern', 'Fire cistern'],
      ['vault', 'Cable car channel'],
      ['ship', 'Gold Rush ship'],
    ],
  ],
  [
    'Finds',
    [
      ['horseshoe', 'Horseshoe'],
      ['soda', 'Soda bottle'],
      ['brick', 'Fused brick'],
      ['champagne', 'Champagne'],
      ['rail', 'Streetcar rail'],
      ['granite', 'Granite block'],
    ],
  ],
];
export const pages = filing.flatMap(([category, list]) =>
  list.map(([id, name, color]) => ({ id, name, color, category })),
);
const pad = (n) => String(n).padStart(2, '0');
const descriptions = {
  intact: 'Found intact',
  struck: 'Struck',
  daylighted: 'Uncovered',
  revealed: 'Seen in X-ray',
};
function contents(records, page) {
  const count = Object.keys(records.cards).length;
  let i = 0;
  const rows = filing
    .map(
      ([group, entries]) =>
        '<h3 class="legal">' +
        group +
        '</h3>' +
        entries
          .map(([id, name, color]) => {
            const active = page.id === id,
              noted = !!records.cards[id];
            return (
              '<button type="button" class="entry" data-action="card-' +
              id +
              '" aria-current="' +
              active +
              '">' +
              '<span class="plateNo">' +
              pad(++i) +
              '</span><i style="--dot:' +
              (color || 'transparent') +
              '"></i>' +
              '<span>' +
              name +
              '</span>' +
              (noted ? '<b aria-label="Recorded">' + icon('tick', 16) + '</b>' : '') +
              '</button>'
            );
          })
          .join(''),
    )
    .join('');
  return (
    '<div class="noteIndex"><header>' +
    button('index', icon('back', 17) + ' Entry', 'indexBtn') +
    '<h1 id="notesTitle">' +
    icon('book', 24) +
    ' Field journal</h1>' +
    '<div class="recordBar"><span><b>' +
    count +
    '</b> / ' +
    pages.length +
    ' recorded</span><i><b style="width:' +
    (100 * count) / pages.length +
    '%"></b></i></div></header>' +
    '<nav aria-label="Journal entries" class="entries">' +
    rows +
    '</nav></div>'
  );
}
export function journal(records, index) {
  const page = pages[index] ?? pages[0],
    id = page.id,
    c = CARDS[id],
    note = records.cards[id];
  const how = note
    ? descriptions[note.how] + ' · ' + SCENES[note.place].label.split(' · ')[0]
    : 'Field reference';
  const domain = new URL(c.src).hostname.replace(/^www\./, '');
  const correction =
    id === 'electric'
      ? '<p class="gameNote">In this game, a strike adds a fine and a delay. You can finish the shift.</p>'
      : '';
  return (
    '<div class="journalShade"><section class="notebook" role="dialog" aria-modal="true" aria-label="Field journal">' +
    contents(records, page) +
    '<div class="leaf"><div class="wires" aria-hidden="true">' +
    '<i></i>'.repeat(9) +
    '</div>' +
    '<header class="leafTop">' +
    button('index', icon('book', 17) + ' Index', 'indexBtn') +
    '<span class="legal folio">' +
    page.category +
    ' &nbsp; / &nbsp; ' +
    pad(index + 1) +
    '</span>' +
    button('closeBook', '<kbd>B</kbd>' + icon('close', 19), 'closeBook', 'Close journal (B)') +
    '</header>' +
    '<article data-id="' +
    id +
    '" tabindex="0" aria-label="' +
    page.name +
    '">' +
    '<div class="plateWrap">' +
    plate(id) +
    '</div>' +
    '<div class="prose">' +
    '<div class="annotation ' +
    (note ? 'noted' : '') +
    '">' +
    (note ? icon('tick', 14) : '') +
    how +
    '</div>' +
    '<h2>' +
    c.t +
    '</h2><div class="tag">' +
    c.tag +
    '</div>' +
    '<p>' +
    c.b +
    '</p><p class="second">' +
    c.f +
    '</p>' +
    correction +
    '</div>' +
    '</article>' +
    '<footer class="leafBottom">' +
    '<a href="' +
    c.src +
    '" target="_blank" rel="noopener noreferrer" title="Open source in a new tab">Source <span>' +
    domain +
    '</span>' +
    icon('external', 15) +
    '</a>' +
    '<div>' +
    button('previousCard', icon('back', 16), 'flip', 'Previous entry') +
    '<span>' +
    pad(index + 1) +
    ' / ' +
    pages.length +
    '</span>' +
    button('nextCard', icon('next', 16), 'flip', 'Next entry') +
    '</div>' +
    '</footer>' +
    '</div></section></div>'
  );
}
