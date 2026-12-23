// Reproduce public input from the same tester in a real WebGL session.
// The captured data contains only targets, held buttons and tool changes.
import { simulation, DT } from '../src/simulation.js';
import { drive } from './pilot.js';

export function tape(job) {
  const g = simulation();
  const S = g.load(job.i, {
    seed: job.seed,
    shift: job.shift,
    scene: job.scene,
    rain: job.rain,
    fog: job.fog,
  });
  g.start();
  const entries = [];
  let n = 0;
  function input(command) {
    if (command) entries.push({ ...command, at: n * DT - 1e-7 });
    g.input(command);
  }
  function tick() {
    g.tick();
    n++;
  }
  function simulate(duration, cmd, cb) {
    for (let frame = 0; frame < Math.round(duration / DT); frame++) {
      if (typeof cmd === 'function') input(cmd(frame * DT, S, frame));
      else if (!frame && cmd) input(cmd);
      tick();
      if (cb?.(S, (frame + 1) * DT, frame) === false) break;
    }
  }
  drive({ state: S, tick, input, setTool: (tool) => input({ tool }), simulate }).complete();
  if (!S.done) throw Error('Tester did not complete this request for ' + JSON.stringify(job));
  return { sec: n * DT, entries, stars: S.stars, cracks: S.cracks, clock: S.clock };
}
