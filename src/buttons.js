// A touch following a captured drag need not synthesize a click. Resolve
// a button tap at lift, without stealing vertical swipes from a notebook
// or a scrollable briefing. Keyboard activation still uses native clicks.
export function buttons(parent, action) {
  let tap;
  const button = (e) => e.target.closest?.('button[data-action]');
  parent.addEventListener(
    'touchstart',
    (e) => {
      const el = button(e);
      if (!el || e.touches.length !== 1) {
        tap = null;
        return;
      }
      const { clientX: x, clientY: y, identifier: id } = e.changedTouches[0];
      tap = { el, x, y, id };
    },
    { passive: true },
  );
  function same(e) {
    const p = e.changedTouches[0];
    return tap && tap.id === p.identifier && Math.hypot(p.clientX - tap.x, p.clientY - tap.y) < 13;
  }
  parent.addEventListener(
    'touchmove',
    (e) => {
      if (!same(e)) tap = null;
    },
    { passive: true },
  );
  parent.addEventListener(
    'touchcancel',
    () => {
      tap = null;
    },
    { passive: true },
  );
  parent.addEventListener(
    'touchend',
    (e) => {
      const el = same(e) ? tap.el : null;
      tap = null;
      if (!el || !e.cancelable || el !== button(e) || !el.isConnected || el.disabled) return;
      const p = e.changedTouches[0];
      if (!el.contains(document.elementFromPoint(p.clientX, p.clientY))) return;
      e.preventDefault();
      action(el.dataset.action);
    },
    { passive: false },
  );
  parent.addEventListener('click', (e) => {
    const el = button(e);
    if (el && !el.disabled) {
      e.stopPropagation();
      action(el.dataset.action);
    }
  });
}
