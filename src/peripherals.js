// Keyboard is always available. The two pressure sources use the same valve
// coordinates as keys. Each captured finger owns just one stick until lift.
import { deadZone, press, release } from './controls.js';

function connectedController() {
  // The browser may disallow the Gamepad API in embedded players.
  try {
    const pads = navigator.getGamepads?.();
    if (pads) {
      for (const p of pads) if (p?.connected && p.axes.length >= 4) return p;
    }
  } catch {}
}

export function peripherals(ui, active, action) {
  // A trackpad, emulated mouse, coarse pointer flag or synthetic DOM
  // event cannot put thumb controls over the keyboard instruments.
  function touched(e) {
    if (!e.isTrusted || (e.type === 'pointerdown' && e.pointerType !== 'touch')) return;
    document.body.setAttribute('data-touched', '');
  }
  window.addEventListener('pointerdown', touched, { capture: true, passive: true });
  window.addEventListener('touchstart', touched, { capture: true, passive: true });
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.isTrusted && document.body.hasAttribute('data-touched'))
        document.body.removeAttribute('data-touched');
    },
    true,
  );
  const fingers = new Map();
  const pressure = [0, 0, 0, 0];
  let controller;
  let blocked = false;
  const move = (e) => {
    const contact = fingers.get(e.pointerId);
    if (contact?.index == null) return;
    const { index, x, y, radius } = contact;
    pressure[index] = deadZone((e.clientX - x) / radius, 0.075);
    pressure[index + 1] = deadZone((e.clientY - y) / radius, 0.075);
  };
  const up = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.index != null) {
      pressure[f.index] = pressure[f.index + 1] = 0;
    } else {
      for (const key of f.keys) release(f.drive, key);
    }
  };
  function cancel() {
    for (const pointerId of fingers.keys()) up({ pointerId });
    pressure.fill(0);
    // A stick held during a pause needs to center before it moves steel.
    if (controller?.axes.some((x) => deadZone(x) !== 0)) blocked = true;
  }
  function down(e) {
    const s = active();
    if (!s || e.button !== 0) return;
    const hit = e.target.closest('[data-joystick],[data-code],#next-key,[data-action=peek]');
    if (!hit || hit.classList.contains('future')) return;
    const id = e.pointerId,
      d = s.drive;
    if (hit.dataset.joystick != null) {
      const index = Number(hit.dataset.joystick) * 2;
      for (const f of fingers.values()) if (f.index === index) return;
      const b = hit.getBoundingClientRect();
      fingers.set(id, { index, x: b.left + b.width / 2, y: b.top + b.height / 2, radius: b.width / 2 });
      move(e);
    } else {
      const hint = hit.id === 'next-key' ? s.hint : null;
      const key = hint ? hint.code : hit.dataset.code || (hit.dataset.action === 'peek' ? 'KeyV' : '');
      if (!key) return;
      const command = { Enter: 'submit', Digit1: 'tool1', Digit2: 'tool2', Digit3: 'tool3', KeyF: 'tank' }[
        key
      ];
      if (command) return action(command);
      const keys = hint?.fine ? ['Shift', key] : [key];
      for (const k of keys) press(d, k);
      fingers.set(id, { keys, drive: d });
    }
    d.device = 'touch';
    // Use a stable element. The child key label may change during a hold.
    ui.setPointerCapture(id);
    e.preventDefault();
  }
  ui.addEventListener('pointerdown', down);
  ui.addEventListener('pointermove', move);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) ui.addEventListener(name, up);

  function poll(d) {
    controller = connectedController();
    let analog = false;
    for (let j = 0; j < 4; j++) {
      const a = deadZone(controller?.axes[j]);
      if (a) analog = true;
      d.analog[j] = pressure[j] || (blocked ? 0 : a);
    }
    if (!analog) blocked = false;
    const button = (i) => !!controller?.buttons[i]?.pressed;
    d.padFine = button(4);
    d.padPeek = button(5);
    d.padAction = button(0);
    if (button(3) && !d.padEmpty) action('tank');
    d.padEmpty = button(3);
    if (fingers.size) d.device = 'touch';
    else if (analog || d.padFine || d.padPeek) d.device = 'pad';
  }
  return { cancel, poll };
}
