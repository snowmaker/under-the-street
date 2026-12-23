// Twelve continuous seconds of the actual Chinatown control replay.
// The cab mixer follows the pilot and every triggered effect. The live
// mix also schedules unrelated passing cars and occasional market bells.
import { simulation, mkrng } from '../src/simulation.js';
import { situation, crewCues } from '../src/sound.js';
import { track } from './track.mjs';
import assert from 'node:assert/strict';
export function wetAudio() {
  const start = 37.8,
    duration = 12,
    states = [],
    events = [];
  const tape = track(2, 79, { rain: true }, 1, 'mixed');
  const variation = mkrng(19871);
  const work = crewCues((name, pan = 0, level = 1, pitch = 1) => {
    const rate = pitch * (0.979 + variation() * 0.041);
    if (s.t >= start) events.push([s.t - start, name, pan, level, rate]);
  });
  const g = simulation({ onEffect: work.effect, onContact: work.contact });
  const s = g.load(2, { seed: 79, rain: true });
  g.start();
  g.simulate(start + duration, tape.commands, (S, t, i) => {
    if (t >= start && i % 2 === 1)
      states.push([t - start, situation(S, g.tool, g.mouse, 'play', 'cab', work.gravel(S))]);
  });
  assert.ok(states.length > 350 && states.every(([, s]) => s.rain === 1 && s.cab && s.market === 1));
  const hit = events.find(([t, n]) => n === 'crack');
  const plunge = events.filter(([t, n]) => n === 'plunge' && t < hit[0]).at(-1);
  const release = events.find(([t, n]) => n === 'runoff' && t > hit[0]);
  const pour = events.find(([t, n]) => n === 'pour');
  const drop = events.find(([t, n]) => n === 'drop');
  assert.ok(plunge[0] < hit[0] && hit[0] - plunge[0] < 0.31 && hit[0] - plunge[0] > 0.24);
  assert.ok(release[0] - hit[0] > 0.75 && release[0] - hit[0] < 0.82);
  assert.ok(pour[2] < 0 && drop[2] < 0 && drop[0] > pour[0]);
  assert.ok(plunge[2] > 0 && hit[2] > 0);
  assert.equal(s.fines, 85000);
  assert.ok(!events.some(([, name]) => name === 'plate'), 'played asphalt on a pass through an open cut');
  return { states, events, duration };
}
