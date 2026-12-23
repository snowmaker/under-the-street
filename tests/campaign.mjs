import assert from 'node:assert/strict';
import { simulation } from '../src/simulation.js';
import { recordBook, nextJob, forecastOptions } from '../src/records.js';
import { CARDS, LEVELS3, SCENES } from '../src/content.js';
import { sectionData } from '../src/geology.js';
import { intro, result, orders } from '../src/panels.js';
import { drive } from './pilot.js';

const backing = new Map();
const storage = { getItem: (k) => backing.get(k) || null, setItem: (k, v) => backing.set(k, v) };
const book = recordBook(storage);
const game = simulation({ onJournal: book.remember, onEnd: book.complete });
let start = { id: 'grade', shift: 1, streak: 0 };
const tries = [1, 142, 779, 784, 144, 1104, 983, 117, 825];
for (const [i, seed] of tries.entries()) {
  const n = Math.min(i, 4);
  assert.equal(start.id, LEVELS3[n].id);
  const S = game.load(n, { seed, shift: start.shift });
  S.streak = start.streak;
  assert.ok(intro(S, book).includes('Start shift'));
  assert.equal((intro(S, book).match(/Unlocks in level/g) || []).length, 3 - S.spec.tools.length);
  assert.equal((orders(S, book).match(/data-action="order-/g) || []).length, 5);
  assert.equal(S.done, null);
  const k = Object.keys(book.cards).length;
  book.revealed(S, sectionData(S));
  assert.equal(S.seenXray, undefined);
  assert.equal(Object.keys(book.cards).length, k);
  game.start();
  drive(game).complete();
  assert.ok(S.done && S.stars > 0);
  assert.equal(S.cracks, 0);
  assert.ok(result(S, book).includes('data-action="next"'));
  book.revealed(S, sectionData(S));
  assert.ok(S.seenXray);
  const score = S.streak;
  book.complete(S);
  assert.equal(S.streak, score, 'duplicate report awarded a shift twice');
  if (n === 4) assert.equal(S.streak, i - 3);
  else assert.equal(book.best[S.base.id], S.stars);
  start = nextJob(S);
  const after = recordBook(storage);
  assert.deepEqual(book.best, after.best);
  assert.deepEqual(book.cards, after.cards);
}
assert.ok(book.cards.gas && book.cards.ship && book.cards.sewer);
assert.equal(book.best.night, 5);
const strike = game.load(1, { seed: 321 });
game.start();
drive(game).feel(17, false);
assert.equal(strike.cracks, 1);
assert.equal(strike.stars, 1);
assert.equal(book.best.feel, 3);
assert.equal(book.cards.gas.how, 'daylighted');
const S = { base: LEVELS3[4], streak: 5, shift: 6, cracks: 1, done: { ok: true } };
book.complete(S);
assert.equal(S.streak, 0);
assert.equal(nextJob(S).shift, 7);
assert.equal(nextJob(S).streak, 0);
assert.equal(book.best.night, 5);
book.mute(true);
assert.equal(recordBook(storage).muted, true);
assert.equal(backing.size, 1);
for (const value of backing.values()) {
  const data = JSON.parse(value);
  assert.deepEqual(Object.keys(data).sort(), ['best', 'cards', 'muted']);
  assert.ok(!value.includes('seed'));
}
const blocked = recordBook({
  getItem: () => {
    throw Error('disabled');
  },
  setItem: () => {
    throw Error('disabled');
  },
});
blocked.mute(true);
assert.equal(blocked.muted, true);
const malformed = recordBook({ getItem: () => '{bad data' });
assert.equal(malformed.best.trust, 0);
const edited = recordBook({
  getItem: () =>
    JSON.stringify({
      best: { trust: 7, night: 'abc' },
      cards: { gas: { how: '<em>bad</em>', place: 'fidi' } },
    }),
});
assert.equal(edited.best.trust, 3);
assert.equal(edited.best.night, 0);
assert.ok(!edited.cards.gas);
for (const i of [0, 1, 2, 3, 4]) {
  for (const scene of Object.keys(SCENES)) {
    const seed = 2736;
    const opts = { scene, seed, shift: 7 };
    const a = game.load(i, opts);
    for (const name of ['clear', 'fog', 'rain']) {
      const b = game.load(i, { ...opts, ...forecastOptions(name) });
      assert.equal(!!b.scene.rain, name === 'rain');
      assert.equal(!!b.scene.fogLook, name === 'fog');
      assert.equal(b.seed, a.seed);
      assert.deepEqual(a.objs, b.objs);
    }
  }
}
console.log(
  'Four courses, five consecutive Night Shifts, crack reset, best results after reload, journal retention, storage fallback and 105 weather comparisons passed.',
);

// Each omitted star condition needs an accurate hint. The three schedule,
// accuracy and scraping checks share the second star in the original game.
for (let bits = 0; bits < 16; bits++) {
  const jobs = game.load(3, { seed: 397, rain: true });
  const crack = !!(bits & 1),
    late = !!(bits & 2),
    low = !!(bits & 4),
    scrape = !!(bits & 8);
  Object.assign(jobs, {
    cracks: +crack,
    scrapes: scrape ? 2 : 1,
    acc: low ? 0.91999 : 0.92,
    late,
    clock: jobs.spec.par + (late ? 0.033333 : 0),
    stars: 3 - +crack - Number(low || late || scrape),
  });
  const html = result(jobs, book);
  assert.equal((html.match(/class="miss"/g) || []).length, [crack, late, low, scrape].filter(Boolean).length);
  if (bits) {
    assert.equal(html.includes('avoid cracks'), crack);
    assert.equal(html.includes('finish by'), late);
    assert.equal(html.includes('reach 92%'), low);
    assert.equal(html.includes('one scrape or fewer'), scrape);
  }
  if (late) assert.ok(html.includes('300.1 / 300 min'));
  assert.equal(html.includes('91.9%'), low);
}
console.log('16 combinations of scoring hints and boundary values matched.');
