import assert from 'node:assert/strict';
import { simulation, geom, DT } from '../src/simulation.js';
import { field } from '../src/field.js';
import { JOBS } from '../src/content.js';
import { situation, crewCues } from '../src/sound.js';
import { recordBook } from '../src/records.js';
import { player, truckCycle } from './keyboard-player.mjs';

for (const pilot of ['pro', 'junior']) {
  let persisted = '';
  const save = { getItem: () => persisted, setItem: (k, text) => (persisted = text) };
  const book = recordBook(save);
  const cues = [],
    actions = [];
  let time = 0;
  const mix = crewCues((name, pan = 0, gain = 1, pitch = 1) => {
    assert.ok([pan, gain, pitch].every(Number.isFinite), name + ' must have finite audio parameters');
    cues.push({ name, pan, gain, pitch, t: time });
  });
  const g = simulation({
    onJournal: book.remember,
    onEffect: (name, s, ...args) => {
      actions.push(name);
      time = s.t;
      mix.effect(name, s, ...args);
    },
  });
  const s = g.load(
    JOBS.findIndex((l) => l.id === 'free'),
    { pilot, seed: 951 },
  );
  // A loose object just under this pass, and a second one on the
  // opposite side of the block. Only the first belongs in the book.
  const finds = [
    ['rail', 26.58, pilot === 'pro' ? 2.29 : 1.44],
    ['brick', 34, 2.29],
  ].map(([card, x, z], i) => {
    const f = { card, find: 1, id: 'f' + i, x, z, d: 0.21 };
    f.G = geom(f);
    return f;
  });
  s.box = null;
  s.objs = finds;
  s.field = field(null, finds);
  g.start();
  const sound = () => situation(s, g.tool, g.mouse, 'play', 'cab', mix.gravel(s));
  assert.equal(sound().speed, 0);
  const state = player(s, (chord, frames) => {
    g.simulate(frames * DT, chord);
    const input = sound();
    for (const v of Object.values(input)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
    assert.ok(input.cab);
  });
  const down = 'K';
  state.press(down, 12);
  const beginning = sound().speed;
  assert.ok(beginning > 0 && beginning < 1);
  state.press(down, 122);
  state.press('', 24);
  assert.equal(finds[0].found, 1, 'Find should be recovered');
  assert.ok(!finds[1].found);
  assert.equal(book.cards.rail?.how, 'intact');
  assert.deepEqual(Object.keys(recordBook(save).cards), ['rail']);
  const once = (name) => assert.equal(actions.filter((s) => s === name).length, 1, 'one ' + name);
  truckCycle(s, state);
  once('full');
  once('pour');
  once('drop');
  assert.ok(actions.includes('cut'));
  const pour = cues.find((c) => c.name === 'pour'),
    drop = cues.find((c) => c.name === 'drop');
  assert.ok(drop.t > pour.t + 0.1 && drop.t < pour.t + 1);
  assert.ok(drop.pan < 0 && pour.pan < 0);
  assert.ok(s.truckLoad >= s.capacity - 0.0001);
  state.press('I', 125);
  state.press('', 18);
  assert.ok(actions.includes('limit'));
  console.log(
    pilot,
    'first hydraulic load',
    beginning.toFixed(2),
    'pour to landing',
    (drop.t - pour.t).toFixed(3),
    's. One full cue, one saved find, limit clunk.',
  );
}
