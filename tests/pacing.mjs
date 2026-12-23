import assert from 'node:assert/strict';
import { framePacing } from '../src/pacing.js';
function mock(latency) {
  const active = new Map();
  let id = 0,
    now = 0,
    lost = false;
  return {
    SYNC_GPU_COMMANDS_COMPLETE: 5,
    TIMEOUT_EXPIRED: 7,
    WAIT_FAILED: 9,
    isContextLost() {
      return lost;
    },
    lose() {
      lost = true;
      active.clear();
    },
    restore() {
      lost = false;
    },
    fenceSync(value, flags) {
      assert.equal(value, 5);
      assert.equal(flags, 0);
      active.set(++id, now + latency);
      return id;
    },
    clientWaitSync(sync, flags, timeout) {
      assert.equal(flags, 0);
      assert.equal(timeout, 0);
      assert(active.has(sync));
      return active.get(sync) > now ? 7 : 4;
    },
    deleteSync(sync) {
      assert(active.delete(sync), 'released only once');
    },
    time(value) {
      now = value;
    },
    get size() {
      return active.size;
    },
  };
}
for (const speed of [0, 5, 16, 30, 50, 144, 800]) {
  const gl = mock(speed),
    p = framePacing(gl);
  let submitted = 0;
  for (let i = 0; i < 900; i++) {
    const now = (1000 * i) / 60;
    gl.time(now);
    if (p.ready(now)) {
      p.submitted(now);
      submitted++;
    }
    assert.equal(gl.size, p.pending);
    assert(p.pending <= 2);
  }
  if (speed <= 30) assert.equal(submitted, 900);
  if (speed > 40) assert(submitted <= Math.floor(15000 / speed) * 2 + 2);
  if (speed > 100) assert(p.skipped > 660);
  console.log(
    'GPU latency',
    speed,
    'ms.',
    submitted,
    'frames in 900 ticks,',
    p.skipped,
    'skipped,',
    p.pending,
    'outstanding',
  );
  p.submitted(15005);
  assert.equal(gl.size, 2);
  gl.lose();
  assert(!p.ready(15006));
  assert.equal(p.pending, 0);
  gl.restore();
  p.reset();
  assert(p.ready(15008));
  p.submitted(15008);
  assert.equal(gl.size, 1);
  p.reset();
  assert(!gl.size);
  gl.clientWaitSync = () => gl.WAIT_FAILED;
  p.submitted(15010);
  p.submitted(15015);
  assert(p.ready(15020));
  assert.equal(gl.size, 0);
  p.submitted(15025);
  assert.equal(gl.size, 0);
  p.reset();
  p.submitted(15030);
  assert.equal(gl.size, 1);
}
const noGL = framePacing({});
noGL.submitted(1);
assert(noGL.ready(1));
