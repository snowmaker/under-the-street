// Complete the job loaded by a rendering or journal test. Keep that
// precise game and its event hooks alive. The only input is key edges.
import { atKeys, follow } from './work-player.mjs';
import { gradeBox } from './keyboard-player.mjs';
import { mixed, peel, vac } from './crew-player.mjs';
import assert from 'node:assert/strict';
export function finishTicket(game) {
  const r = atKeys(game);
  const { s, p } = r;
  if (s.lesson || s.target || s.rodeo) follow(r);
  else if (s.spec.tools.includes(3)) mixed(r, { bulk: 0, detail: false });
  else if (s.spec.tools.includes(2)) {
    peel(s, p, { depth: 0.165 });
    vac(s, p);
  } else gradeBox(s, p);
  r.release();
  // A fixed set of parallel strips sometimes misses a paved corner.
  // Stay on this street and finish the return pass on the displayed
  // keys. Both the untouched patch and the extra time still count.
  if (!s.done && s.spec.tools.includes(2) && s.hint?.code === 'Digit1') {
    follow(r, { max: s.t + 450, read: 22 });
    r.release();
  }
  assert.ok(s.done?.ok, JSON.stringify({ job: s.base.id, seed: s.seed, coverage: s.progress, hint: s.hint }));
  return r;
}
