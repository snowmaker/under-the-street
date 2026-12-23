import assert from 'node:assert/strict';
import { gradeTape } from './twin-tape.mjs';

export async function testSticks(page, outdir) {
  const shot = (name) =>
    page.screenshot({ path: outdir + '/pro-' + name + '.jpg', quality: 91, animations: 'disabled' });
  const state = () =>
    page.evaluate(() => {
      const S = __state();
      return {
        on: !!S.sticks,
        cut: S.sticks?.cut,
        tool: S.tool,
        mouse: S.mouse,
        b: S.B,
        mode: S.mode,
        score: S.stars,
        acc: S.acc,
        pct: S.progress,
        caves: S.caves,
        dump: S.truckLoad,
        hit: S.impact,
      };
    });
  const advance = (time, present = false) => page.evaluate(([t, d]) => __advance(t, d), [time, present]);
  const press = (k) => page.keyboard.press(k);
  const down = (k) => page.keyboard.down(k);
  const up = (k) => page.keyboard.up(k);
  const release = async (keys) => {
    for (const k of keys) await up(k === ' ' ? 'Space' : k);
  };
  await page.evaluate(() => __batch(() => __level('grade', { seed: 142, cam: 'cab', rain: true })));
  await advance(0);
  await press('t');
  assert.ok((await state()).on);
  const { events, S } = gradeTape(142, true);
  let held = new Set(),
    seen = false,
    counter = 0;
  for (const { keys, frames } of events) {
    const group = new Set(keys);
    for (const old of held) if (!group.has(old)) await release([old]);
    for (const k of group) if (!held.has(k)) await down(k === ' ' ? 'Space' : k);
    held = group;
    counter += frames;
    const snap = !seen && counter > 849 && keys.includes(' ');
    await advance(frames / 60, snap);
    if (snap) {
      seen = true;
      await shot('pass');
    }
  }
  await release(held);
  await advance(2.01, true);
  const final = await state();
  assert.ok(final.on && final.mode === 'result' && final.score === 3);
  assert.equal(final.pct, S.progress);
  assert.equal(final.acc, S.acc);
  assert.equal(final.caves, S.caves);
  assert.equal(final.dump, S.truckLoad);
  await shot('grade');
  await advance(0);
  await page.evaluate(() => __level('feel', { seed: 142, cam: 'cab' }));
  await press('t');
  await down('Shift');
  await down('Space');
  await down('s');
  await advance(4.126, true);
  await up('Shift');
  await up('Space');
  await up('s');
  const soft = await state();
  assert.ok(soft.hit.type === 'touch' && soft.score === 3);
  await shot('touch');
  await advance(0);
  await page.evaluate(() => __level('pothole', { seed: 779, cam: 'cab' }));
  await press('Escape');
  await press('t');
  assert.ok((await state()).on);
  await press('b');
  assert.equal((await state()).mode, 'journal');
  await press('b');
  assert.equal((await state()).mode, 'pause');
  await press('Escape');
  await down('j');
  await advance(0.46);
  const curl = await state();
  assert.ok(curl.b.pitch < -0.6 && curl.mode === 'play');
  await up('j');
  await down('l');
  await advance(0.46);
  await up('l');
  assert.ok((await state()).b.pitch > -0.2);
  await press('c');
  await advance(0.1);
  await down('Space');
  await down('s');
  await advance(0.12);
  await press('Escape');
  await advance(0.12);
  await up('Space');
  await up('s');
  await press('Escape');
  await advance(0.04);
  assert.equal((await state()).mouse.down, false);
  await press('2');
  assert.equal((await state()).on, false);
  await press('1');
  await press('t');
  await page.mouse.move(600, 312);
  assert.equal((await state()).on, true);
  await page.mouse.down();
  assert.equal((await state()).on, false);
  await page.mouse.up();
  await advance(0.55, true);
  console.log(
    'Twin-stick, true browser key events',
    events.length,
    'groups,',
    final.pct,
    final.acc,
    final.caves,
    final.dump,
    'in truck. Gas touch',
    soft.hit.speed / 20,
    'ft/s. Pause, journal, curl and handoffs passed.',
  );
}
