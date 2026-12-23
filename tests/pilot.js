// Drives only public controls. No mutation of the digging grid, speed, time, or results.
import { PX, CS, SURF, GX, R0, CAP, TANK } from '../src/simulation.js';

export function drive(game) {
  const S = game.state;
  const send = (sec, cmd) => {
    game.simulate(sec, cmd, (s) => !s.done);
  };
  function lift() {
    send(0.69, { tool: 1, ft: S.B.x / PX, depth: -3, down: false });
  }
  function empty() {
    lift();
    send(1.93, { ft: 5, depth: -3.5, down: false });
  }
  // Use the paint as the guide. Even the largest offset in level 2 is within
  // a bucket radius plus the gas main radius.
  function feel(rate = 1.5, paint = true) {
    const pos = paint ? S.target.mark.x : S.target.x;
    send(1.1, { ft: pos, depth: -1.2, down: false });
    send(6, (t) => ({ depth: Math.min(6, t * rate - 1.2), down: true }));
  }
  // First shift: make a single row of vertical cuts. Stop whenever the bucket fills.
  // No knowledge of hidden utilities, no hydrovac, no grid reads or state writes.
  function first() {
    const { x1, x2, grade } = S.box;
    const count = Math.ceil((x2 - x1) / 1.2);
    for (let pass = 0; pass < 2 && !S.done; pass++) {
      for (let i = 0; i < count && !S.done; i++) {
        const ft = x1 + ((i + 0.5) * (x2 - x1)) / count;
        if (S.B.load >= CAP) empty();
        send(1.27, { ft, depth: -2, down: false });
        send(1, { ft, depth: grade - 0.7, down: true });
        if (S.B.load >= CAP && !S.done) {
          empty();
          send(1.5, { ft, depth: -2, down: false });
          send(1, { depth: grade - 0.7, down: true });
        }
        if (!S.done) lift();
      }
    }
  }
  function breakStreet() {
    const { x1, x2 } = S.box;
    let x = x1 + 0.27;
    for (let segment = 0; segment < 5 && !S.done && x < x2; segment++) {
      send(1.7, { ft: x, depth: -2, tool: 1, down: false });
      send(0.66, { ft: x, depth: -0.065, down: true });
      game.simulate(
        6,
        (t) => ({ ft: Math.min(x2 - 0.15, x + t * 5), down: true }),
        () => S.B.load < CAP && S.B.x / PX < x2 - 0.3,
      );
      x = S.B.x / PX;
      if (x >= x2 - 0.48) {
        lift();
        break;
      }
      empty();
    }
  }
  // Pothole with the wand in short passes. Aim at the shallowest bit of
  // remaining dirt, which is also the next exposed face, and pump the water.
  function vacuum() {
    game.setTool(2);
    let prev = -1,
      stall = 0;
    let frames = 0;
    while (!S.done && frames < 60 * 170) {
      const i = S.boxCells.find(
        (n) =>
          !S.dug[n] && (n < (R0 + 1) * GX || S.dug[n - GX] || S.dug[n + GX] || S.dug[n - 1] || S.dug[n + 1]),
      );
      if (i == null) {
        send(0.3, { down: false });
        break;
      }
      if (i === prev) stall++;
      else stall = 0;
      if (stall > 75)
        throw Error('wand stalled at ' + (i % GX) * CS + ', ' + (Math.floor(i / GX) * CS - SURF));
      prev = i;
      game.input({
        x: ((i % GX) + 0.5) * CS,
        y: (Math.floor(i / GX) + 0.5) * CS,
        down: true,
        dump: S.tank >= TANK,
      });
      game.tick();
      frames++;
    }
  }
  function complete() {
    if (S.i === 0) return first();
    if (S.i === 1) return feel();
    if (S.spec.tools.includes(3)) {
      game.input({ tool: 3, ft: S.box.x1 + 3, scan: true });
      game.input({ tool: 3, ft: S.box.x2 - 4, scan: true });
    }
    breakStreet();
    vacuum();
  }
  return { send, lift, empty, feel, first, breakStreet, vacuum, complete };
}
