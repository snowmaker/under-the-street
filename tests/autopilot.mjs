// Run with node for the fixed-step suite. For a comparison with the actual
// shipped HTML, use scripts/one-browser.sh node tests/autopilot.mjs --browser.
// The reference driver produces keydown/up timings. Neither driver sets
// the teeth, soil, utility locations, truck counters or completion flags.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { runOrder, ticket, summary } from './work-player.mjs';
import { peel, vac, mixed } from './crew-player.mjs';
import { nightJobs, nightOrder } from './night-jobs.mjs';
import { playHeat } from './rodeo.mjs';
import { gradeBox, gradingPass, truckCycle } from './keyboard-player.mjs';
import { distance } from '../src/machine.js';
import { CELL, soilVolume } from '../src/field.js';
import { LEVELS3 } from '../src/content.js';
import { actionKey } from '../src/controls.js';
import { EVENTS } from '../src/rodeo-events.js';

export const routes = [
  { id: 'meet', seed: 142 },
  { id: 'feel', seed: 142 },
  { id: 'grade', seed: 142 },
  { id: 'pothole', seed: 142 },
  { id: 'trust', seed: 142 },
  ...nightJobs.map((job) => ({ id: 'night', ...job })),
  ...EVENTS.map(({ id }) => ({ id, seed: 91 })),
];
const expectFull = (s) => {
  assert.ok(s.truckLoad >= s.capacity - 1e-5, 'The load has to reach the bed');
  assert.ok(s.spill < 1e-5, 'No rounding away the last clods');
};
export function driveTicket({ id, ...opts }) {
  if (id === 'night') return nightOrder(opts);
  if (EVENTS.some((e) => e.id === id)) return playHeat(id, opts);
  if (['meet', 'feel', 'grade'].includes(id)) return runOrder(id, opts);
  const r = ticket(id, opts);
  const { s, p } = r;
  if (id === 'trust') {
    mixed(r);
    return r;
  }
  assert.equal(id, 'pothole');
  p.press('2', 4);
  p.press('Space', 106);
  assert.equal(s.field.revision, 0);
  assert.equal(s.tank, 0);
  assert.equal(s.wand.flow, 'paved');
  p.press('1', 4);
  p.press('', 5);
  peel(s, p, { depth: opts.pilot === 'pro' ? 0.165 : 0.126 });
  const cuts = Uint8Array.from(s.field.cut);
  const contacts = [s.touches, s.scrapes, s.cracks];
  vac(s, p);
  assert.deepEqual(Uint8Array.from(s.field.cut), cuts, 'Water cannot break asphalt');
  assert.deepEqual([s.touches, s.scrapes, s.cracks], contacts, 'Hydrovac cannot damage buried lines');
  assert.equal(s.objs.filter((o) => o.method === 'wand').length, 2);
  r.release();
  return r;
}
export function checkTicket(r) {
  const { s, p } = r,
    id = s.base.id;
  const label = JSON.stringify(summary(r));
  assert.ok(s.done?.ok, label);
  assert.ok(s.progress >= 0.85, label);
  assert.ok(!s.cracks && !s.scrapes, label);
  assert.ok(p.track.length > 0, label);
  if (s.rodeo) {
    assert.ok(s.stars >= 1 && s.stars <= 3, label);
    assert.equal(s.rodeo.score, s.rodeo.goal);
    return;
  }
  assert.ok(s.acc >= 0.95 && s.stars === 3, label);
  if (id === 'meet') {
    assert.ok(s.finishedAt < 240, label);
    assert.ok(Math.abs(s.truckLoad - s.capacity) < 0.0001, label);
    expectFull(s);
  } else if (id === 'feel') {
    assert.equal(s.touches, 1);
    assert.ok(s.impact.type === 'touch' && s.impact.id === 'gas');
  } else {
    expectFull(s);
    assert.ok(
      Math.abs(soilVolume(s.field) + s.B.load + s.truckLoad + s.flight + (s.wand.removed || 0)) < 0.0015,
      'Volume at delivery ' + label,
    );
    assert.equal(s.caves, 0);
    if (s.spec.tools.includes(2)) {
      assert.ok(s.wand.removed > 25 && s.wand.dumps >= 2, label);
      assert.equal(s.wand.water > 0, !!s.scene.rain);
    }
    if (s.spec.tools.includes(3)) {
      assert.equal(s.cart.passes, 2);
      assert.ok(s.cart.targets.length > 1, label);
    }
    if (id === 'trust') {
      assert.ok(s.scene.rain);
      assert.ok(s.objs.some((o) => o.id === 'deadduct' && !o.mark && o.exposed));
    }
  }
}
function impact(turn) {
  const r = ticket('feel', { seed: 86, pilot: 'pro' });
  const { p, s } = r;
  p.press('K', 50);
  p.press('', 90);
  for (let tick = 0; tick < 215 && !s.done; tick++) p.press(turn, 1);
  r.release();
  assert.equal(s.impact?.part, 'teeth');
  assert.equal(s.impact.speed, s.peak);
  return r;
}
function low(pilot) {
  const r = ticket('grade', { seed: 142, pilot });
  const { s, p } = r;
  assert.equal(s.acc, 0);
  p.press('Enter', 3);
  assert.ok(!s.done, 'Uncut area is not on grade');
  for (let i = 0; i < 9 && !s.ready; i++) {
    if (s.B.load > 0.0001) truckCycle(s, p);
    gradingPass(s, p, (s.box.x1 + s.box.x2) * 0.5, { altitude: -s.box.grade - 0.61 });
  }
  assert.ok(s.ready && s.overdig > 0 && s.acc < 0.8, 'Overdig lowers accuracy');
  p.press('Enter', 3);
  if (s.finalLoad) truckCycle(s, p);
  r.release();
  assert.ok(s.done && s.stars < 3, 'No gold for gouging the floor');
  return r;
}
function slump() {
  const r = ticket('grade', { seed: 142, rain: true, pilot: 'pro' });
  const { s, p } = r;
  const x = (s.box.x1 + s.box.x2) * 0.5;
  gradingPass(s, p, x);
  truckCycle(s, p);
  gradingPass(s, p, x);
  for (let i = 0; !s.caves && i < 195; i++) p.press('', 60);
  assert.equal(s.caves, 1);
  gradeBox(s, p, 18);
  r.release();
  assert.ok(s.done && s.acc >= 0.95 && !s.cracks && !s.scrapes && !s.late);
  assert.equal(s.stars, 2, 'A cave-in costs one star, even after a perfect recovery');
  return r;
}
export function* counterexamples() {
  const fast = impact('D'),
    slow = impact('Shift+D');
  assert.ok(fast.s.peak >= 3.6 && fast.s.cracks === 1 && fast.s.fines === 50000);
  assert.ok(slow.s.peak < 1.6 && slow.s.touches === 1 && !slow.s.fines);
  assert.ok(distance(fast.s.tip, slow.s.tip) < 0.025, 'Touch and crack must be against the same line');
  console.log('Swing', fast.s.peak.toFixed(2), 'ft/s crack,', slow.s.peak.toFixed(2), 'ft/s touch');
  yield fast;
  yield slow;
  for (const pilot of ['pro', 'junior']) yield low(pilot);
  yield slump();
}
function freeCheck(pilot) {
  const { p, s } = ticket('free', { seed: 509, pilot });
  const key = actionKey(s.drive, 'swing', 1);
  const start = s.arm.pose.yaw;
  p.press(key, 3);
  const nudge = s.arm.pose.yaw - start;
  assert.ok(nudge > 0 && nudge < 0.01);
  p.press(key, 36);
  const letGo = s.tip.yaw;
  p.press('', 27);
  assert.ok(letGo > start + 0.1 && s.tip.yaw > letGo + 0.01);
  assert.ok(!s.done);
}
const describe = (r) => {
  const { s, p } = r;
  console.log(
    s.pilot === 'junior' ? 'Junior' : s.pattern,
    s.base.id,
    s.seed,
    s.scKey,
    s.scene.rain ? 'rain' : 'dry',
    s.finishedAt.toFixed(2) + 's',
    p.track.length + ' holds',
    s.rodeo
      ? s.rodeo.trophy
      : [
          (s.acc * 100).toFixed(1) + '% grade',
          s.truckLoad.toFixed(2) + ' ft³ delivered',
          '★'.repeat(s.stars),
        ].join(', '),
  );
};
export function campaign(pilots, extra) {
  assert.ok(CELL * 30.48 <= 10);
  for (const pilot of pilots) {
    const seen = new Set(),
      rain = new Set(),
      nights = new Set(),
      sides = new Set();
    freeCheck(pilot);
    for (const job of routes) {
      const r = driveTicket({ pilot, ...job });
      checkTicket(r);
      seen.add(job.id);
      if (r.s.scene.rain) rain.add(job.id);
      if (job.id === 'night') {
        nights.add(job.seed);
        sides.add(r.s.truck.side);
      }
      describe(r);
    }
    for (const l of LEVELS3) assert.ok(seen.has(l.id), 'Skipped ' + l.id);
    assert.ok(nights.size >= 3 && rain.has('trust') && rain.has('night'));
    assert.equal(sides.size, 2);
    if (extra) {
      for (const seed of [7, 68])
        for (const id of ['meet', 'feel', 'grade', 'pothole', 'trust']) {
          const r = driveTicket({ id, seed, pilot, pattern: 'SAE' });
          checkTicket(r);
          describe(r);
        }
    }
  }
  for (const r of counterexamples()) describe(r);
  console.log('Both sides of the truck, soft strikes, hydrovac, rain, slump recovery and overdig passed.');
}
export async function campaignBrowser(env, pilots) {
  const { lessonTest } = await import('./first-load.mjs');
  const { assertTrace } = await import('./replay-keys.mjs');
  const { page, open, advance } = env;
  const choose = async (opts) => {
    await advance(0, false);
    await page.evaluate(({ id, ...opts }) => {
      __level(id, { ...opts, pattern: 'ISO' });
    }, opts);
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => __state().mode === 'play' && !__state().xray), 'Early X-ray');
  };
  const replay = async (r) => {
    const s = r.s;
    const res = await assertTrace(env, r);
    const actual = await page.evaluate(() => {
      const s = __state();
      return {
        flight: s.flight,
        tank: s.wand.removed,
        scans: s.cart?.passes,
        impact: s.impact?.speed,
        medal: s.rodeo?.trophy,
        rain: !!s.scene.rain,
        miss: s.overdig,
      };
    });
    for (const [key, value] of Object.entries({
      tank: s.wand.removed,
      scans: s.cart?.passes,
      medal: s.rodeo?.trophy,
      rain: !!s.scene.rain,
    })) {
      if (typeof value === 'number') assert.ok(Math.abs(actual[key] - value) < 0.0001, key);
      else assert.equal(actual[key], value, key);
    }
    if (s.impact) assert.ok(Math.abs(s.impact.speed - actual.impact) < 0.00001);
    if (s.overdig) assert.ok(Math.abs(s.overdig - actual.miss) < 0.001);
    assert.ok(Math.abs(res.spill - s.spill) < 0.001);
    await advance(2);
    assert.equal(await page.evaluate(() => __state().mode), 'result');
    // FiDi starts in the deeper view. The trailer preset uses its own
    // stage and must leave the completed job and its survey intact.
    if (s.base.id === 'trust' && s.pilot === 'pro') {
      await page.keyboard.press('Tab');
      await advance(2.2, true);
      const snapshot = () =>
        page.evaluate(() => {
          const current = __state();
          return {
            camera: current.cam,
            visible: current.xray && __tris > 0 && __calls > 0,
            site: [current.seed, current.field.revision, current.truckLoad, current.acc, current.objs.length],
          };
        });
      const cutaway = await snapshot();
      assert.equal(cutaway.camera, 'deep');
      assert.ok(cutaway.visible);
      if (process.env.CAPTURE) await env.snap('fidi-after');
      await page.keyboard.press('d');
      await advance(0.1, true);
      assert.deepEqual(await snapshot(), { ...cutaway, camera: 'xray' });
      if (process.env.CAPTURE) await env.snap('fidi-shallow');
      await page.evaluate(() => __setCam('split-hero'));
      await advance(0, true);
      const hero = await snapshot();
      assert.equal(hero.camera, 'split-hero');
      assert.ok(hero.visible);
      assert.deepEqual(hero.site, cutaway.site);
      if (process.env.CAPTURE) await env.snap('fidi-split');
      await advance(0);
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => __state().mode), 'post');
    }
    describe(r);
  };
  await lessonTest(env);
  await open('?qa&batch&level=feel&seed=142');
  for (const pilot of pilots)
    for (const job of routes.filter((j) => j.id !== 'meet')) {
      await choose({ pilot, ...job });
      const r = driveTicket({ pilot, ...job });
      checkTicket(r);
      await replay(r);
    }
  for (const r of counterexamples()) {
    const { s } = r;
    await choose({ pilot: s.pilot, id: s.base.id, seed: s.seed, rain: !!s.scene.rain });
    await replay(r);
  }
  await page.keyboard.press('Tab');
  await advance(2.2, true);
  assert.ok(await page.evaluate(() => __state().mode === 'xray' && __state().xray));
  if (process.env.CAPTURE) await env.snap('rain-after');
  await advance(0, false);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => __state().mode), 'post');
  assert.deepEqual(env.errors, []);
  console.log(
    'Standalone HTML, visible-key first loads, keyboard replays, X-ray lock and post-shift reveal passed.',
  );
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pilots = process.env.PILOT ? [process.env.PILOT] : ['pro', 'junior'];
  if (process.argv.includes('--junior') || process.argv.includes('--pro')) {
    const seat = process.argv.includes('--pro') ? 'pro' : 'junior';
    const { auditSeat } = await import('./seat-audit.mjs');
    const driver = { routes, driveTicket, checkTicket };
    if (process.argv.includes('--browser')) {
      const { browserTest } = await import('./seat-browser.mjs');
      await browserTest((env) => auditSeat(driver, seat, env));
    } else await auditSeat(driver, seat);
  } else if (process.argv.includes('--browser')) {
    const { browserTest } = await import('./seat-browser.mjs');
    await browserTest((env) => campaignBrowser(env, pilots));
  } else campaign(pilots, process.argv.includes('--stress'));
}
