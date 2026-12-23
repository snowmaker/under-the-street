import assert from 'node:assert/strict';
import { recordBook } from '../src/records.js';
import { CARDS } from '../src/content.js';
import { journal, pages } from '../src/journal.js';
import { plate } from '../src/plates.js';
import { sectionData } from '../src/geology.js';
import { simulation } from '../src/simulation.js';
import { finishTicket } from './finish-ticket.mjs';
import { facts } from '../src/inspect.js';

const book = recordBook(null);
assert.equal(pages.length, 17);
assert.deepEqual(pages.map((p) => p.id).sort(), Object.keys(CARDS).sort());
const images = new Set(),
  sourceList = new Set();
for (const [i, p] of pages.entries()) {
  const id = p.id,
    c = CARDS[id],
    text = journal(book, i),
    image = plate(id);
  assert.ok(
    [c.t, c.b, c.f, c.tag].every((value) => text.includes(value)),
    id,
  );
  assert.ok(text.includes('href="' + c.src + '" target="_blank" rel="noopener noreferrer"'));
  assert.ok(c.src.startsWith('https:'));
  assert.ok(!images.has(image));
  assert.ok(!/undefined|NaN|Infinity|https?:|xlink:|<image|<use|<script|onload/.test(image));
  assert.ok(text.includes(image) && text.includes('Field reference'));
  assert.equal((text.match(/class="entry"/g) || []).length, pages.length);
  images.add(image);
  sourceList.add(c.src);
}
const g = simulation({ onJournal: book.remember, onEnd: book.complete });
let labels = 0,
  wide = 0;
const reachable = new Set();
// Unlock the ship and its cargo only with a deep post-shift view.
// Use a continuous route with no district overrides. Every find comes
// from a real bucket or wand contact, every contextual card from a cutaway.
for (let n = 0; n < 12; n++) {
  // Spread the seven shifts across the hill and both sides of the bay fill.
  const seed = n < 5 ? 12837162 + n * 84928325 : [4, 8, 32, 8, 68, 2, 56][n - 5];
  const s = g.load(Math.min(n, 5), { seed, shift: Math.max(1, n - 4) });
  const section = sectionData(s);
  const before = Object.keys(book.cards).length;
  book.revealed(s, section, true);
  assert.equal(Object.keys(book.cards).length, before);
  g.start();
  finishTicket(g);
  assert.ok(s.done && !s.cracks);
  const saved = JSON.stringify(book.cards);
  for (const p of sectionData(s).pockets) {
    const id = p.o?.card || p.id,
      info = facts(p);
    const index = pages.findIndex((card) => card.id === id);
    assert.ok(index >= 0 && !/undefined|NaN/.test(info));
    assert.ok(journal(book, index).includes('data-id="' + id + '"'));
    if (p.real) {
      assert.ok(info.startsWith(p.d.toFixed(1) + ' ft deep'));
      if (!p.o.mark) assert.ok(info.endsWith('Unmarked'));
      else {
        const inches = Math.round(Math.abs(p.o.x - p.o.mark.x) * 12);
        assert.ok(info.endsWith(inches ? 'Paint off by ' + inches + ' in' : 'Paint on line'));
        if (inches > 24) wide++;
      }
    }
    if (p.id === 'find') assert.ok(info.endsWith(p.o.found ? 'Recovered' : 'Still buried'));
    reachable.add(id);
    labels++;
  }
  assert.equal(saved, JSON.stringify(book.cards), 'Reading a reference counted as a discovery');
  book.revealed(s, section, false);
  if (n === 3) {
    assert.ok(!book.cards.champagne && !book.cards.ship);
  }
  book.revealed(s, section, true);
  if (n === 3) {
    assert.ok(book.cards.champagne && book.cards.ship);
  }
}
for (const id of ['ship', 'champagne', 'sewer', 'cistern', 'vault'])
  assert.equal(book.cards[id]?.how, 'revealed', id);
for (const id of ['soda', 'granite', 'rail', 'horseshoe', 'brick'])
  assert.equal(book.cards[id]?.how, 'intact', id);
assert.deepEqual(Object.keys(book.cards).sort(), Object.keys(CARDS).sort());
// Champagne belongs to the ship's cargo, below the reach of the crew.
assert.deepEqual(
  Object.keys(CARDS).filter((id) => !reachable.has(id)),
  ['champagne'],
);
assert(wide > 0);
console.log(
  pages.length,
  'unique pen drawings with all original paragraphs and',
  sourceList.size,
  'distinct source URLs. All 17 recorded in 12 crack-free jobs with their actual reveals.',
);
console.log(
  labels,
  'captions and survey readings,',
  reachable.size,
  'different entries including',
  wide,
  'paint offsets over 24 inches. No credits from reading ahead.',
);
