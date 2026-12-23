import { LABEL } from './geology.js';
import { CARDS } from './content.js';
import { icon } from './icons.js';

// A tall phone has ample room below the cut. Use it for a field index,
// leaving a single readable leader, with a link to that line's own story.
const card = (p) => p.o?.card || p.id;
const name = (p) => (p.id === 'find' ? CARDS[card(p)]?.t : LABEL[p.id]);
const ink = (p) => '#' + p.color.toString(16).padStart(6, '0');
const xOf = (p) => p.o?.x ?? p.anchor ?? p.x;
const order = (p) => (p.real ? 0 : p.o?.find ? 1 : 2);
export const tallScreen = (w, h) => w < 760 && w / h <= 0.776 && h > 514;
// Portrait projection keeps the lip below the menu and, where a wreck
// exists, the bottom of the hull above two lines of strata. Both offsets
// are measured fractions of screen width from the fixed survey lenses.
export function sectionLift(w, h, name, downtown) {
  if (!tallScreen(w, h)) return 0;
  const lift = Math.min(0.199, 0.128 + 0.18 * (w / h - 0.46));
  if (!downtown) return lift;
  const deep = name === 'deep',
    lower = h * 0.5 + w * (deep ? 0.306 : 0.433);
  const key = h - Math.min(h * 0.32, 321) - 18 - 2 * (Math.min(13, Math.max(11, Math.round(w / 36))) + 8);
  const ceiling = h * 0.5 - w * (deep ? 0.104 : 0.084) - 157;
  return Math.max(lift, (Math.min(ceiling, lower - key + 5) * 2) / h);
}
export function facts(p) {
  const { o } = p;
  const depth = p.d.toFixed(1) + ' ft';
  if (p.real) {
    const miss = o.mark ? Math.round(Math.abs(o.mark.off) * 12) : null;
    return (
      depth +
      ' deep · ' +
      (miss == null ? 'Unmarked' : miss ? 'Paint off by ' + miss + ' in' : 'Paint on line')
    );
  }
  if (o?.find) return depth + ' deep · ' + (o.found ? 'Recovered' : 'Still buried');
  return p.id === 'vault'
    ? 'Steel rope · 9.5 mph'
    : p.id === 'cistern'
      ? 'Firefighting water'
      : p.hull
        ? 'Beneath the old shoreline'
        : p.id === 'sewer'
          ? 'Rain and wastewater'
          : 'Outside the work area';
}

// Native buttons follow the final, measured caption boxes. The survey
// drawing is cached. Only the chosen pointer has a foreground copy, so
// it can be followed through the crowded center of a narrow trench.
export function pressRoom(tag, items, height, header = 0) {
  const { lx, ly, ww, hh } = tag;
  const add = Math.max(2, (40 - hh) * 0.5);
  let top = Math.min(add, ly - header),
    bottom = Math.min(add, height - ly - hh);
  for (const other of items) {
    if (tag === other || other.lx >= lx + ww + 4 || other.lx + other.ww + 4 <= lx) continue;
    if (other.ly < ly) top = Math.min(top, (ly - other.ly - other.hh) * 0.5);
    else bottom = Math.min(bottom, (other.ly - ly - hh) * 0.5);
  }
  // A nominal four-pixel gutter may land a few ulps below four after
  // projection. Keep each side's two pixels of touch space in that case.
  const room = (n) => Math.floor(Math.max(0, n) + 1e-7);
  return { top: room(top), bottom: room(bottom) };
}
export function storyLinks() {
  let layer, hint, caption, refocus;
  function setup() {
    layer = document.getElementById('mapStories');
    hint = document.getElementById('storyHint');
    caption = hint.querySelector('span');
    refocus = null;
  }
  function conceal() {
    layer.hidden = hint.hidden = true;
  }
  function refresh(tags) {
    if (!tags?.length) {
      conceal();
      return;
    }
    let current = null;
    layer.replaceChildren();
    layer.hidden = hint.hidden = false;
    const idle = (matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Select') + ' a label';
    caption.textContent = idle;
    hint.style.removeProperty('--dye');
    function emphasize(button) {
      if (current === button) return;
      current?.classList.remove('trace');
      current = button;
      current?.classList.add('trace');
      hint.style.setProperty('--dye', current?.style.getPropertyValue('--dye') || 'var(--amber)');
      caption.textContent = current?.dataset.detail || idle;
    }
    const restore = () =>
      emphasize(layer.querySelector(':focus-visible') || layer.querySelector('button:hover'));
    // Traverse from left to right on each tier. The geometry generator's
    // ordering changes with the seed and is the reverse of the camera.
    const items = tags.slice().sort((a, b) => order(a.p) - order(b.p) || a.lx - b.lx || a.ly - b.ly);
    const fragment = document.createDocumentFragment();
    const header = layer.parentNode.querySelector('.sectools').getBoundingClientRect().bottom + 1;
    for (const item of items) {
      const { lx, ly, ww, hh, c, p, pins, text } = item;
      const id = card(p);
      if (!CARDS[id]) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.action = 'story-' + id;
      const detail = pins.length > 1 ? text : facts(p);
      btn.dataset.detail = p.real
        ? name(p) + ' · ' + detail.split(' · ')[p.o.mark ? 1 : 0]
        : p.o?.find && pins.length === 1
          ? name(p) + ' · ' + (p.o.found ? 'Recovered' : 'Still buried')
          : detail;
      btn.setAttribute(
        'aria-label',
        (pins.length > 1 ? detail : name(p) + '. ' + detail) + '. Open field journal.',
      );
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.style.cssText =
        'left:' + lx + 'px;top:' + ly + 'px;width:' + ww + 'px;height:' + hh + 'px;--dye:' + c;
      const room = pressRoom(item, items, innerHeight, header);
      btn.style.setProperty('--above', -room.top + 'px');
      btn.style.setProperty('--below', -room.bottom + 'px');
      btn.addEventListener('pointerenter', () => emphasize(btn));
      btn.addEventListener('pointerleave', restore);
      btn.addEventListener('focus', () => emphasize(btn));
      btn.addEventListener('blur', restore);
      for (const { x, y, tx, ty } of pins) {
        const pointer = document.createElement('i');
        pointer.setAttribute('aria-hidden', 'true');
        pointer.style.cssText =
          'left:' +
          (x - lx) +
          'px;top:' +
          (y - ly) +
          'px;width:' +
          Math.hypot(tx - x, ty - y) +
          'px;transform:rotate(' +
          Math.atan2(ty - y, tx - x) +
          'rad)';
        btn.append(pointer);
      }
      fragment.append(btn);
    }
    layer.append(fragment);
    if (refocus !== null) {
      layer.children[refocus]?.focus({ preventScroll: true });
      refocus = null;
    }
  }
  function save() {
    const a = document.activeElement;
    refocus =
      a?.parentElement === layer && a.matches(':focus-visible') ? [...layer.children].indexOf(a) : null;
  }
  function move(step) {
    if (layer.hidden || !layer.childElementCount) return false;
    const buttons = [...layer.children],
      n = buttons.length;
    const i = buttons.indexOf(document.activeElement);
    const next = i === -1 ? (step > 0 ? 0 : n - 1) : (i + step + n) % n;
    buttons[next].focus({ preventScroll: true });
    return true;
  }
  return { setup, conceal, refresh, save, move };
}

export function inspector(game, world) {
  let source,
    options,
    chosen,
    previous = -1,
    box,
    size = '';
  function setup() {
    source = null;
    chosen = null;
    options = [];
    box = document.getElementById('fieldIndex');
  }
  function more() {
    const list = box?.querySelector('.fieldItems');
    if (!list) return;
    box.classList.toggle('moreBelow', list.scrollHeight - list.scrollTop - list.clientHeight > 3);
  }
  function label(p) {
    const same = options.filter((q) => name(q) === name(p));
    return (same.length > 1 ? String(same.indexOf(p) + 1) + ' · ' : '') + name(p);
  }
  function pick(i) {
    if (!options?.[i]) return;
    chosen = options[i];
    if (chosen.hull) world.setCam('deep');
  }
  function nearest(x, y) {
    if (!box || box.hidden || !chosen) return false;
    let distance = 32,
      selection = -1;
    for (const [i, p] of options.entries()) {
      const pos = world.screen(xOf(p), -p.d, -2.38);
      const d = Math.hypot(x - pos.x, y - pos.y);
      if (d < distance) {
        selection = i;
        distance = d;
      }
    }
    if (selection < 0) return false;
    pick(selection);
    return true;
  }
  function refresh(w, h) {
    const data = world.section;
    box.hidden = !tallScreen(w, h) || !!game.state.hideLabels || !data;
    if (box.hidden) return;
    if (source !== data) {
      source = data;
      options = data.pockets.slice().sort((a, b) => order(a) - order(b) || xOf(b) - xOf(a));
      chosen =
        options.find((p) => p.o && p.o === game.state.target) ||
        options.find((p) => p.real && !p.o.mark) ||
        options.find((p) => p.real) ||
        options.find((p) => p.id === 'sewer') ||
        options[0];
      previous = -1;
      box.innerHTML =
        '<div class="readItem"><div><strong></strong><small></small></div><button data-action="readItem">' +
        icon('book', 18) +
        ' Story</button></div>' +
        '<div class="fieldItems" aria-label="Underground features">' +
        options
          .map(
            (p, i) =>
              '<button type="button" style="--dye:' +
              ink(p) +
              '" data-action="inspect-' +
              i +
              '"><i></i><span>' +
              label(p) +
              '</span></button>',
          )
          .join('') +
        '</div>';
      box.querySelector('.fieldItems').addEventListener('scroll', more, { passive: true });
    }
    if (chosen?.hull && world.preset.name !== 'deep') chosen = options.find((p) => p.real) || options[0];
    const i = options.indexOf(chosen);
    if (i !== previous || size !== w + 'x' + h) {
      size = w + 'x' + h;
      const head = box.querySelector('.readItem');
      head.style.setProperty('--dye', ink(chosen));
      head.querySelector('strong').textContent = label(chosen);
      head.querySelector('small').textContent = facts(chosen);
      const buttons = box.querySelectorAll('.fieldItems button');
      buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(i === k)));
      buttons[i].scrollIntoView({ block: 'nearest' });
      previous = i;
      more();
    }
    return chosen;
  }
  return {
    setup,
    pick,
    nearest,
    refresh,
    get story() {
      return chosen && card(chosen);
    },
  };
}
