// Store only personal records, encountered cards and the player's own
// preferences. Street seeds and underground layouts are never saved.
import { EVENTS } from './rodeo-events.js';
import { LEVELS3, CARDS, SCENES } from './content.js';

const storageKey = 'under-the-street.story.1';
const safeInt = (n, max = 1e7) => (Number.isSafeInteger(n) && n > 0 ? Math.min(n, max) : 0);
const rank = { revealed: 1, struck: 2, daylighted: 3, intact: 4 };
export function recordBook(storage) {
  let past = {};
  if (storage === undefined)
    try {
      storage = globalThis.localStorage;
    } catch {}
  try {
    past = JSON.parse(storage?.getItem(storageKey)) || {};
  } catch {}
  const saved = { best: {}, cards: {}, heats: {}, muted: past.muted === true };
  for (let l of LEVELS3) saved.best[l.id] = safeInt(past.best?.[l.id], l.endless ? 1e7 : 3);
  const heats = saved.heats;
  for (const event of EVENTS) {
    const time = past.heats?.[event.id];
    if (Number.isFinite(time) && time > 0) heats[event.id] = time;
  }
  const cards = saved.cards;
  for (const [id, note] of Object.entries(past.cards || {})) {
    if (
      !Object.hasOwn(CARDS, id) ||
      !note ||
      !Object.hasOwn(rank, note.how) ||
      !Object.hasOwn(SCENES, note.place)
    )
      continue;
    cards[id] = { how: note.how, place: note.place };
  }
  let recent = Object.keys(cards).at(-1);
  const recorded = new WeakSet();
  function store() {
    try {
      storage?.setItem(storageKey, JSON.stringify(saved));
    } catch {}
  }
  function remember(S, item, write = true) {
    const { card: id, how } = item;
    if (!Object.hasOwn(CARDS, id) || !rank[how]) return;
    const current = cards[id];
    if (current && rank[current.how] >= rank[how]) return;
    if (current) delete cards[id];
    cards[id] = { how, place: S.scKey };
    if (how !== 'revealed' || !recent) recent = id;
    if (write) store();
  }
  function revealed(S, section, deep = true) {
    if (!S.done || !section) return;
    if (S.seenXray && (!deep || S.seenDeep)) return;
    S.seenXray = true;
    if (deep) S.seenDeep = true;
    for (const p of section.pockets) {
      if (!p.context || (p.hull && !deep)) continue;
      remember(S, { card: p.id, how: 'revealed' }, false);
      // These bottles are in the wreck, well beneath the reach of a job.
      if (p.hull) remember(S, { card: 'champagne', how: 'revealed' }, false);
    }
    store();
  }
  const best = saved.best;
  function complete(S) {
    if (!S.done || recorded.has(S)) return;
    recorded.add(S);
    const id = S.base.id;
    if (S.rodeo) {
      if (!S.done.ok) return;
      S.rodeo.personal = !heats[id] || S.rodeo.time < heats[id];
      if (S.rodeo.personal) heats[id] = S.rodeo.time;
    } else if (S.base.endless) {
      S.streak = S.cracks ? 0 : (S.streak || 0) + 1;
      best.night = Math.max(S.streak, best.night);
    } else best[id] = Math.max(best[id], S.stars);
    store();
  }
  function mute(silent) {
    saved.muted = !!silent;
    store();
  }
  return {
    best,
    heats,
    cards,
    get recent() {
      return recent;
    },
    remember,
    revealed,
    complete,
    mute,
    get muted() {
      return saved.muted;
    },
  };
}

// Keep weather selection separate from the layout seed. Selecting another
// forecast on the ticket should show the same job, before the first cut.
export function forecastOptions(name) {
  if (name === 'rain') return { rain: true };
  if (name === 'clear') return { rain: false, fog: false };
  if (name === 'fog') return { rain: false, fog: true };
  return {};
}
export function nextJob(S) {
  if (S.rodeo) return { id: S.done?.ok ? EVENTS[S.base.heat % 3].id : S.base.id };
  return S.base.endless
    ? { id: 'night', shift: S.shift + 1, streak: S.streak || 0 }
    : { id: LEVELS3[S.i + 1].id, shift: 1, streak: 0 };
}
