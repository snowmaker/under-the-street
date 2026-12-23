// Negative cases deliberately use surveyed coordinates. Dig a narrow hole
// over one particular crossing and make the last stroke at full throttle.
// Return the complete list of keys for replay in WebGL.
import assert from 'node:assert/strict';
import { ticket } from './work-player.mjs';
import { truckCycle } from './keyboard-player.mjs';
import { polar } from '../src/machine.js';
import { inverse } from '../src/junior.js';

export function breakLine(id, hooks = {}, before) {
  const seed = { water: 782, awss: 780 }[id] ?? 779;
  const r = ticket('night', { seed, shift: 6, rain: false, scene: 'fidi' }, hooks);
  const { s, p } = r;
  const o = s.objs.find((o) => o.id === id);
  assert.ok(o && !o.exposed && !o.hit);
  before?.(r);
  const { yaw, fore } = polar(s.arm.base, o.x, (s.box.z1 + s.box.z2) * 0.5);
  const { stick, bucket, boom } = inverse(fore, 0.89, -1.55, yaw);
  for (let i = 0; i < 6 && !s.impact; i++) {
    p.go({ swing: yaw });
    p.go({ stick, bucket, boom });
    for (let j = 0; j < 150 && !s.impact && s.B.load < s.capacity - 0.001; j++) p.press('K', 1);
    if (s.impact) break;
    p.press('', 30);
    p.press('I', 46);
    p.press('', 39);
    truckCycle(s, p);
  }
  r.release();
  assert.equal(s.impact?.id, id);
  assert.equal(s.impact.type, 'crack');
  return { ...r, o };
}
