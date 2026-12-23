import assert from 'node:assert/strict';
import * as T from 'three';
import { speedBands } from '../src/machine.js';
import { breakLine } from './strike-player.mjs';
import { crewCues } from '../src/sound.js';
import { impacts, faceOf, recoil } from '../src/impact.js';
import { disposeTree } from '../src/geometry.js';
import { ticket, runOrder } from './work-player.mjs';
const m = new T.MeshBasicMaterial();
const M = { vehicle: m, metal: m, site: m, earth: { map: new T.Texture() } };
const keep = new Set([m, M.earth.map]);
const stats = { events: 0, samples: 0, successfulRestores: 0, submerged: 0 };
function checkShot(g, damage, dt, active = true) {
  const S = g.state;
  g.simulate(dt, '');
  damage.update();
  for (const [o, value] of damage.formed) {
    assert.ok(o.scar && o.exposed);
    if (!o.hit) {
      assert.equal(value.fx, null);
      continue;
    }
    const { fx } = value;
    assert.equal(fx.g.visible, active);
    if (!active) continue;
    for (const obj of [fx.cloud, fx.spray].filter(Boolean)) {
      for (const u of Object.values(obj.material.uniforms)) {
        if (typeof u.value === 'number') assert.ok(Number.isFinite(u.value));
      }
      if (o.strike.flood && obj.material.uniforms.emergence.value > 0) stats.submerged++;
    }
    stats.samples++;
  }
}
for (const id of ['gas', 'water', 'fiber', 'electric', 'steam', 'awss', 'deadduct']) {
  let damage;
  const sounds = [];
  const {
    g: game,
    s,
    o,
  } = breakLine(
    id,
    {
      onContact: crewCues((sound, panning, gain, pitch) => sounds.push({ sound, panning, gain, pitch }))
        .contact,
    },
    (r) => {
      damage = impacts(new T.Group(), r.g, M);
      damage.update();
      assert.equal(damage.formed.size, 0);
    },
  );
  assert.equal(sounds.length, 1);
  assert.equal(sounds[0].sound, o.strike.flood ? 'burst' : 'crack');
  assert.ok(sounds[0].gain > 0 && Math.abs(sounds[0].panning) <= 1 && sounds[0].pitch > 0);
  const [, V_CRACK] = speedBands(s.drive);
  damage.update();
  assert.equal(s.impact.id, id);
  assert.equal(s.impact.type, 'crack');
  assert.equal(s.cracks, 1);
  assert.ok(s.msg.includes(s.impact.speed.toFixed(1) + ' ft/s'), s.msg);
  assert.ok(s.msg.includes('+' + o.strike.delay + '\u00a0min'), s.msg);
  assert.equal(s.msg.includes('−$'), o.strike.fine > 0, s.msg);
  if (o.strike.fine) assert.ok(s.msg.includes('−$' + o.strike.fine.toLocaleString('en-US')));
  assert.equal(o.scar.speed, s.impact.speed);
  assert.ok(o.scar.speed > V_CRACK);
  const delayed = s.nextFind;
  if (id === 'steam') assert.match(delayed, /abandoned/i);
  const { fx } = damage.formed.get(o);
  const { center, normal, radius } = faceOf(o);
  assert.ok(Math.abs(normal.length() - 1) < 1e-8);
  assert.ok(Math.abs(Math.hypot(center.x - o.x, center.y + o.d) - radius) < 1e-8);
  assert.ok(Math.abs(center.x - fx.g.position.x) < 1e-8);
  const point = fx.g.getWorldPosition(new T.Vector3());
  assert.ok(Math.abs(point.z - s.impact.z) < 1e-6, 'The release follows the recorded hit down the trench');
  assert.equal(!!fx.spray, !!o.strike.flood || id === 'electric');
  const c = new T.PerspectiveCamera(62, 1.77, 0.1, 489);
  c.position.set(27, 10, 18);
  c.lookAt(28, -1.17, 0.2);
  c.updateMatrixWorld();
  const rest = c.matrixWorld.clone();
  assert.equal(recoil(c, s, true), undefined);
  assert.ok(c.matrixWorld.equals(rest));
  const reset = recoil(c, s, false);
  assert.ok(!c.matrixWorld.equals(rest));
  reset();
  assert.ok(c.matrixWorld.equals(rest));
  stats.successfulRestores++;
  checkShot(game, damage, 0.12);
  checkShot(game, damage, 0.63);
  if (delayed) {
    assert.ok(s.msg.includes('ft/s'));
    game.simulate(5.4, '');
    assert.equal(s.msg, delayed);
    assert.equal(s.nextFind, '');
  }
  if (id !== 'gas') {
    if (o.strike.flood) checkShot(game, damage, 7.11);
    checkShot(game, damage, 13.2, false);
  }
  disposeTree(damage.g, keep);
  stats.events++;
}
assert.ok(stats.submerged > 0);
for (const [pilot, key, expected] of [
  ['pro', 'Shift+K', 'touch'],
  ['junior', 'K', 'scrape'],
  ['pro', 'K', 'crack'],
]) {
  const sounds = [];
  const { s, g, p } = ticket(
    'feel',
    { seed: 2, pilot },
    { onContact: crewCues((sound) => sounds.push(sound)).contact },
  );
  const damage = impacts(null, g, M);
  p.press(key, 500);
  damage.update();
  assert.deepEqual(sounds, [expected]);
  assert.equal(s.impact.type, expected);
  assert.equal(!!s.target.scar, expected !== 'touch');
  assert.equal(damage.formed.size, Number(expected !== 'touch'));
  if (expected === 'scrape') {
    const [touch, crack] = speedBands(s.drive);
    assert.equal(s.fines, 1000);
    assert.ok(s.impact.speed >= touch && s.impact.speed < crack);
    assert.equal(damage.formed.get(s.target).fx, null);
  }
  disposeTree(damage.g, keep);
}
const { g, s } = runOrder('grade', { seed: 779 });
const d = impacts(null, g, M);
d.update();
assert.ok(s.done.ok);
assert.equal(d.formed.size, 0);
assert.equal(s.cracks, 0);
disposeTree(d.g, keep);
console.log('Visible breaks, contact sounds and exact camera restoration', stats);
