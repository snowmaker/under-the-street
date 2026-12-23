// Find a sequence of keyboard commands using the visible target and two
// survey stakes. A browser test plays the resulting keys to completion.
import { simulation, DT, SURF, PX, BR, CAP } from '../src/simulation.js';
import { twinSticks, stroke } from '../src/twin.js';

export function gradeTape(seed = 142, rain = false) {
  const events = [],
    g = simulation(),
    S = g.load(0, { seed, rain }),
    t = twinSticks(g);
  const { x1, x2 } = S.box;
  g.start();
  t.enable();
  let n = 0,
    held = new Set();
  const next = (keys, frames = 1) => {
    const want = new Set(keys);
    for (const old of held) if (!want.has(old)) t.key(old, false);
    for (const k of want) if (!held.has(k)) t.key(k, true);
    held = want;
    const message = [...held].join('');
    const e = events.at(-1);
    if (e?.keys === message) e.frames += frames;
    else events.push({ keys: message, frames });
    for (let i = 0; i < frames; i++) {
      t.step();
      g.tick();
      n++;
    }
  };
  function move(x, d, cut = false, settle = 22) {
    const tx = PX * x,
      ty = SURF + PX * d - BR;
    const delta = ({ x, y }) => Math.hypot(x - tx, y - ty);
    for (let i = 0; i < 230 && !S.done; i++) {
      if (cut && S.B.load >= CAP) return;
      const before = delta(g.mouse);
      if (before < 1.12) break;
      let distance = Infinity,
        chosen = '';
      for (const boom of [0, 1, -1])
        for (const stick of [0, 1, -1]) {
          const c = stroke(g.mouse.x, g.mouse.y, S.B.pitch, { boom, stick, curl: 0 });
          const m = delta(c);
          if (m < distance) {
            distance = m;
            chosen = (boom > 0 ? 'w' : boom < 0 ? 's' : '') + (stick > 0 ? 'i' : stick < 0 ? 'k' : '');
          }
        }
      if (!chosen || distance >= before) break;
      next(chosen + (cut ? ' ' : ''));
    }
    next(cut ? ' ' : '', settle);
  }
  function dump() {
    next('f');
    let elapsed = 0;
    do {
      next('');
      if (++elapsed > 550) throw Error('Return stalled');
    } while (S.sticks.action && !S.done);
    next('', 14);
  }
  const count = Math.ceil((x2 - x1) / 0.66);
  for (let pass = 0; pass < 6 && !S.done; pass++) {
    const y = [1.31, 2.49, 3.03, 1.56, 2.56, 3.04][pass];
    const x = (j) => x1 + (((pass % 2 === 0 ? j : count - j - 1) + 0.52) * (x2 - x1)) / count;
    move(x(0), -1.679, false, 31);
    for (let j = 0; j < count && !S.done; j++) {
      if (S.B.load >= CAP) dump();
      move(x(j), y, true, j === 0 ? 26 : 4);
      if (!S.done && S.B.load >= CAP) {
        dump();
        move(x(j), y, true, 27);
      }
    }
    if (!S.done) dump();
  }
  return { n, events, S };
}
