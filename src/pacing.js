// Keep the display close to the inputs. A browser can buffer commands for
// many animation frames before applying back pressure. Wait for the older
// of two submissions on a later RAF, without EVER blocking the main thread.
export function framePacing(gl) {
  const pending = [];
  let last = 0,
    enabled = typeof gl.fenceSync === 'function',
    skipped = 0;
  function reset(lost = false) {
    if (!lost) for (const fence of pending) gl.deleteSync(fence);
    pending.length = 0;
    enabled = !lost && typeof gl.fenceSync === 'function';
    last = 0;
  }
  function ready(now) {
    if (!enabled || pending.length < 2) return true;
    if (gl.isContextLost()) {
      reset(true);
      return false;
    }
    const status = gl.clientWaitSync(pending[0], 0, 0);
    if (status === gl.TIMEOUT_EXPIRED) {
      // Allow recovery on a stalled driver, even if it fails to dispatch
      // the context-lost event. No waiting or readback on this tick.
      if (now - last < 8000) {
        skipped++;
        return false;
      }
    }
    if (status === gl.WAIT_FAILED) {
      reset();
      enabled = false;
      return true;
    }
    gl.deleteSync(pending.shift());
    return true;
  }
  function submitted(now) {
    if (!enabled || gl.isContextLost()) return;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      reset();
      enabled = false;
      return;
    }
    // Direct control and camera changes can bypass the display gate.
    // Retain the newest fence and the oldest unresolved one.
    if (pending.length === 2) gl.deleteSync(pending.pop());
    pending.push(sync);
    last = now;
  }
  return {
    ready,
    submitted,
    reset,
    get skipped() {
      return skipped;
    },
    get pending() {
      return pending.length;
    },
  };
}
