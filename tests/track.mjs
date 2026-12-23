// Records actual public game inputs and their timestamps for browser QA.
// The recorder never writes the player's grid, impact state or water level.
import { simulation } from '../src/simulation.js';
import { drive } from './pilot.js';
import { potholeThenDig } from './crew.js';
export function track(id, seed, opts = {}, stopAt = 1, mode = '') {
  const sim = simulation(),
    S = sim.load(id, { seed, ...opts }),
    commands = [];
  sim.start();
  const send = (cmd) => {
    if (!cmd) return;
    const prev = commands.at(-1);
    if (!prev || Object.keys(cmd).some((k) => prev[k] !== cmd[k]) || cmd.dump || cmd.scan) {
      commands.push({ at: S.t, ...cmd });
    }
    sim.input(cmd);
  };
  const recorder = {
    state: S,
    input: send,
    tick: () => sim.tick(),
    setTool: (tool) => send({ tool }),
    simulate: (seconds, c, cb) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        if (typeof c === 'function') send(c(i / 60, S, i));
        else if (i === 0) send(c);
        recorder.tick();
        if (cb?.(S, (i + 1) / 60, i) === false) break;
      }
    },
  };
  const pilot = drive(recorder);
  const work = () => {
    if (['locate', 'mixed', 'spaced'].includes(mode)) {
      pilot.breakStreet();
      potholeThenDig(recorder, mode === 'locate', mode === 'spaced' ? { clearance: 0.375 } : undefined);
    } else pilot.complete();
  };
  if (stopAt >= 1) work();
  else {
    const stop = {};
    const tick = recorder.tick;
    recorder.tick = () => {
      tick();
      if (typeof stopAt === 'function' ? stopAt(S) : S.progress >= stopAt) throw stop;
    };
    try {
      work();
    } catch (e) {
      if (e !== stop) throw e;
    }
  }
  return {
    duration: S.t,
    commands,
    progress: S.progress,
    acc: S.acc,
    rain: S.scene.rain,
    clock: S.clock,
    water: S.water,
    tank: S.tank,
    caves: S.caves || 0,
  };
}
