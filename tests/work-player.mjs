// The reference run produces only key edges. Browser replays read this
// trace and dispatch real keyboard events against the same ticket.
import { player, gradeBox } from './keyboard-player.mjs';
import { codeOf, press, release, sampleDone } from '../src/controls.js';
import { JOBS } from '../src/content.js';
import { simulation } from '../src/simulation.js';

export function ticket(job, opts = {}, hooks = {}) {
  const game = simulation(hooks);
  const i = JOBS.findIndex((l) => l.id === job);
  if (i < 0) throw Error('No such job ' + job);
  game.load(i, opts);
  game.start();
  return atKeys(game);
}

export function atKeys(game, onTick) {
  const s = game.state;
  const d = s.drive;
  let held = [];
  const edge = (k) => {
    if (/^Digit[123]$/.test(k)) {
      game.setTool(+k.at(-1));
    } else if (k === 'KeyF') game.dumpTank();
    else if (k === 'Enter') game.submit();
    else press(d, k);
  };
  function change(chord) {
    const now = chord ? chord.split('+').map(codeOf) : [];
    for (const key of held) if (!now.includes(key)) release(d, key);
    for (const key of now) if (!held.includes(key)) edge(key);
    held = now;
  }
  const p = player(s, (chord, frames) => {
    change(chord);
    for (let t = 0; t < frames; t++) {
      game.tick();
      sampleDone(d);
      onTick?.(s, game.tool);
      if (s.done) return false;
    }
  });
  return { g: game, s, p, release: () => change('') };
}

export function follow({ s, p }, { max = 90, sample = 9, read = 23 } = {}) {
  let key = '';
  const issue = () => (s.hint?.code ? (s.hint.fine ? 'Shift+' : '') + s.hint.code : '');
  while (!s.done && s.t < max) {
    const cue = issue();
    if (cue !== key) {
      if (cue && read) p.press('', read);
      if (cue !== issue()) {
        key = '';
        continue;
      }
      key = cue;
    }
    p.press(key, sample);
  }
}

export function runOrder(job, opts = {}) {
  const r = ticket(job, opts);
  const { s, p } = r;
  if (job === 'grade') gradeBox(s, p);
  else if (job === 'meet' || job === 'feel') follow(r);
  else throw Error('No route for ' + job);
  r.release();
  return r;
}

export const summary = (r) => {
  const { s, p } = r;
  return {
    id: s.base.id,
    seed: s.seed,
    seat: s.pilot === 'junior' ? 'Junior' : s.pattern,
    seconds: +s.t.toFixed(2),
    score: s.stars,
    moves: p.track.length,
    delivered: +(s.truckLoad / s.capacity).toFixed(2),
    coverage: +s.progress.toFixed(3),
    grade: +s.acc.toFixed(3),
    contact: s.impact?.type || '-',
    fines: s.fines,
    cave: s.caves || 0,
  };
};
