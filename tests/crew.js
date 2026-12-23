// Chinatown field strategy. Starting with the same saw cut as the wand-only
// driver, work down from paint, then make vertical cuts between live lines.
// The only line property we can see before exposure is its surface mark.
import { BR, PX, TANK, CAP, SURF } from '../src/simulation.js';
import { drive } from './pilot.js';
export function potholeThenDig(game, stopAtPotholes = false, { clearance = 0.125, settle = 0 } = {}) {
  const S = game.state;
  const d = drive(game);
  const { x1, x2, grade } = S.box;
  const marks = S.objs.filter((o) => o.mark && o.mark.x >= x1 && o.mark.x <= x2);
  for (const o of marks) {
    for (const off of [0, -1, 1]) {
      if (o.exposed || S.done) break;
      const ft = Math.min(x2 - 0.12, Math.max(x1 + 0.12, o.mark.x + off));
      game.simulate(
        2.18,
        (t) => ({ ft, tool: 2, depth: Math.min(3.3, 0.66 + t * 1.5), down: true, dump: S.tank >= TANK }),
        () => !o.exposed && !S.done,
      );
    }
  }
  const found = marks.filter((o) => o.exposed).length;
  const located = { found, marks: marks.length, clock: S.clock, progress: S.progress, tank: S.tank };
  if (stopAtPotholes) return located;
  // Aim the edge of the bucket 1½ inches from exposed pipes by default.
  // On the wet run we can try extra clearance or wait for the swing to stop.
  // If a probe missed, stay well back from the paint.
  let channels = [[x1 + 0.4, x2 - 0.4]];
  for (const o of marks) {
    const x = o.exposed ? o.x : o.mark.x;
    const half = (o.exposed ? o.r : 2) + BR / PX + clearance;
    channels = channels
      .flatMap(([l, r]) => [
        [l, Math.min(r, x - half)],
        [Math.max(l, x + half), r],
      ])
      .filter(([l, r]) => l <= r);
  }
  for (const [l, r] of channels.reverse()) {
    const n = Math.ceil((r - l) / 1.17);
    for (let j = 0; j <= n && !S.done; j++) {
      const ft = n ? r - (j * (r - l)) / n : l;
      for (let k = 0; k < 2 && !S.done; k++) {
        if (S.B.load >= CAP) d.empty();
        // Allow the spring time to settle after each return from the truck.
        const gap = Math.abs(S.B.x / PX - ft);
        d.send((gap > 7 ? 1.52 : gap > 1.8 ? 1.23 : 0.74) + settle, {
          ft,
          tool: 1,
          depth: -0.92,
          down: false,
        });
        game.simulate(0.88, { depth: grade - 0.74, down: true }, () => S.B.load < CAP && !S.done);
        if (S.done) break;
        if (S.B.load >= CAP) {
          if ((S.B.y - SURF) / PX < grade - 1) continue;
          d.empty();
        } else d.send(0.35, { depth: -1.81, down: false });
        break;
      }
    }
  }
  // Use the same exposed-face algorithm as the suction-only crew if
  // there's a little more soil needed to reach 85%.
  const finishWithBucket = !!S.done;
  if (!S.done) d.vacuum();
  return { ...located, finishWithBucket };
}
