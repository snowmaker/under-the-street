// A word-for-word pass through the grade coach. The player reads at
// 6.67 Hz and waits 367 ms for a new key, tapping when invited to blend.
import assert from 'node:assert/strict';
import { ticket, summary } from './work-player.mjs';

function byEar(r) {
  const { s, p } = r;
  let held = '',
    repeat = 0;
  const issue = () => (s.hint?.code ? (s.hint.fine ? 'Shift+' : '') + s.hint.code : '');
  while (!s.done && s.t < 192) {
    const k = issue();
    if (k !== held) {
      held = '';
      p.press('', 22);
      if (k !== issue()) continue;
      held = k;
      repeat = 0;
    }
    if (++repeat > 65) break;
    const tap = s.hint?.tap && !(repeat % 3);
    if (tap) p.press(k + '+' + s.hint.tap, 4);
    if (!s.done) p.press(k, 9 - (tap ? 4 : 0));
  }
  r.release();
}
const n = Number(process.env.STREETS || 8);
for (const pilot of ['pro', 'junior']) {
  let t = 0,
    acc = 0;
  for (let i = 0; i < n; i++) {
    const seed = [142, 2, 42, 66, 71, 12, 38, 9][i] ?? i;
    const r = ticket('grade', { seed, pilot, pattern: i % 3 ? 'ISO' : 'SAE' });
    byEar(r);
    const { s } = r;
    assert.ok(
      s.done && s.progress >= 0.85,
      JSON.stringify({ ...summary(r), hint: s.hint, block: s.arm.block }),
    );
    t = Math.max(t, s.finishedAt);
    acc += s.acc;
  }
  console.log(
    pilot,
    n,
    'orders by prompt, average',
    ((acc * 100) / n).toFixed(1),
    '% at grade, slowest',
    t.toFixed(1),
    's',
  );
}
