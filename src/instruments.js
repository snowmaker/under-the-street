import { consoleMarkup, updateSeat, by } from './seat.js';
import { inspector, storyLinks } from './inspect.js';
import { geologicalLabels } from './labels.js';
import { icon } from './icons.js';
import { clamp } from './geometry.js';
export { toolIcons, clock, money, gradePct, pct, measured, rate } from './readouts.js';

function put(id, t) {
  const node = by(id);
  if (node.textContent !== t) node.textContent = t;
}
export function instruments(game, world, display) {
  const ui = by('ui'),
    ctx = display.getContext('2d');
  const screen = world.screen,
    index = inspector(game, world),
    stories = storyLinks();
  let w = 0,
    h = 0,
    scale = 1,
    mode = '',
    legendKey = '';
  function resize(width, height) {
    w = width;
    h = height;
    const dpr = Math.min(2, devicePixelRatio || 1);
    display.width = w * dpr;
    display.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = clamp(Math.min(w / 1180, h / 690), 0.72, 1.33);
    legendKey = '';
  }
  function setup() {
    const S = game.state,
      scene = S.scene.label.split(' · ')[0];
    ui.innerHTML = `
      <div class="xmenu">
        <div class="dark" id="fieldIndex" hidden></div>
        <canvas id="legend" aria-hidden="true" hidden></canvas>
        <div id="mapStories" role="group" aria-label="Field stories. Use left and right arrows to choose a label." hidden></div>
        <div class="sectitle dark">${icon('layers')} <b>X-ray</b><span>${scene}</span>
          <div id="storyHint" hidden>${icon('book', 16)}<span></span><kbd aria-hidden="true">← →</kbd></div></div>
        <div class="sectools dark">
          <button data-action="labels" id="layerLabels" title="Toggle labels (L)"><span id="tag-state">Hide labels</span> <kbd>L</kbd></button>
          <button data-action="depth" id="layerDepth" title="Deep cut (D)"><span id="cut-state">Deep cut</span> <kbd>D</kbd></button>
          <button data-action="journal" title="Field journal (B)"><span>Journal <kbd>B</kbd></span>${icon('book', 16)}</button>
          <button data-action="surface">Street <kbd>Tab</kbd></button>
          <button data-action="result">Report <kbd>Esc</kbd></button>
        </div>
      </div>
      ${consoleMarkup(S)}
`;
    mode = '';
    index.setup();
    stories.setup();
  }
  function update(kind = 'play') {
    const S = game.state;
    ctx.clearRect(0, 0, w, h);
    if (kind !== mode) {
      mode = kind;
      ui.className = kind;
      ui.hidden = !['play', 'post', 'xray'].includes(kind);
      display.hidden = !['play', 'post'].includes(kind);
      by('legend').hidden = true;
      stories.conceal();
      legendKey = '';
    }
    if (ui.hidden) return;
    if (kind === 'xray' && S.xray) {
      put('cut-state', world.preset.name === 'deep' ? 'Zoom in' : 'Deep cut');
      const compact = w < 372;
      put(
        'tag-state',
        S.hideLabels ? (compact ? 'Show tags' : 'Show labels') : compact ? 'Hide tags' : 'Hide labels',
      );
      const toggle = by('layerLabels'),
        name = S.hideLabels ? 'Show labels' : 'Hide labels';
      if (toggle.getAttribute('aria-label') !== name) toggle.setAttribute('aria-label', name);
      if (world.revealing) {
        by('legend').hidden = by('fieldIndex').hidden = true;
        stories.conceal();
        legendKey = '';
        return;
      }
      // A fresh legend belongs to this shift and is never composited
      // with the working canvas. The section camera is fixed between clicks.
      const selected = index.refresh(w, h);
      const canvas = by('legend'),
        key = world.preset.name + '-' + S.hideLabels + '-' + world.section?.pockets.indexOf(selected);
      canvas.hidden = !!S.hideLabels;
      if (!canvas.hidden && key !== legendKey) {
        canvas.width = display.width;
        canvas.height = display.height;
        const legend = canvas.getContext('2d');
        legend.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
        const tags = geologicalLabels(
          legend,
          screen,
          world.section,
          w,
          h,
          scale,
          true,
          selected,
          selected ? by('fieldIndex').getBoundingClientRect().top : undefined,
        );
        stories.refresh(selected ? null : tags);
      } else if (canvas.hidden && key !== legendKey) stories.conceal();
      legendKey = key;
      return;
    }

    updateSeat(game, kind, ctx, screen, w, h, scale);
  }
  return { setup, resize, update, index, stories };
}
