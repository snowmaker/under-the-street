import { districtTour } from './districts.js';
import { framePacing } from './pacing.js';
import { rodeo } from './rodeo-menu.js';
import { EVENTS } from './rodeo-events.js';
import { title, unsupported, suggestedJob } from './title.js';
import { codeOf, neutral, actionFor, press, release, sampleDone } from './controls.js';
import { peripherals } from './peripherals.js';
import { buttons } from './buttons.js';
import { simulation, DT, PX, SURF, CAP, BR } from './simulation.js';
import { instruments } from './instruments.js';
import { JOBS, LEVELS3 } from './content.js';
import { createScene, CAMS } from './scene.js';
import { intro, pause, result, orders, paperGuide, holdPaper } from './panels.js';
import { journal, pages } from './journal.js';
import { gameAudio, renderAudio } from './sound.js';
import { recordBook, nextJob, forecastOptions } from './records.js';

const el = document.getElementById('view'),
  display = document.getElementById('display');
const overlay = document.getElementById('overlay');
const params = new URLSearchParams(location.search);
const qa = params.has('qa'),
  clean = params.has('clean');
const records = recordBook(qa ? null : undefined);
const forecasts = new Map();
const tour = districtTour();
const audio = gameAudio(records, qa && !params.has('audio'));
const game = simulation({
  onJournal(S, j) {
    records.remember(S, j);
    if (j.how === 'intact') audio.cue('find', 0, 0.89, 1, 0.16);
  },
  onEnd(S) {
    tour.visit(S.scKey);
    records.complete(S);
    if (!S.done.ok) {
      audio.cue('limit', 0, 0.67, 0.81, 0.35);
      return;
    }
    audio.cue('clear', 0, 0.87, S.stars === 3 ? 1 : 0.889, 0.81);
  },
  onEffect: audio.effect,
  onContact(type, o, speed) {
    if (type === 'crack') game.state.streak = 0;
    audio.contact(type, o, speed);
  },
});

let world,
  HUD,
  pacing,
  loaded,
  graphicsLost = false,
  preparing = 0;
let mode = 'intro',
  ordersFrom = 'intro',
  yardFrom = 'title',
  previousView = 'cab',
  lastOptions = {},
  activePointer = null;
let fromBook = 'intro',
  pageIndex = 1;
let last = performance.now(),
  acc = 0,
  fpsT = last,
  n = 0,
  dirty = true;
let pilot = params.get('mode') === 'junior' ? 'junior' : 'pro',
  pattern = params.get('pattern') === 'SAE' ? 'SAE' : 'ISO';
// A single QA still may need many simulation steps and camera changes.
// Draw only its final pose while other jobs share the software renderer.
let holdDraw = qa && params.has('batch');
const secondary = peripherals(
  document.getElementById('ui'),
  () => (mode === 'play' && !game.state?.done ? game.state : null),
  action,
);
const released = () => {
  secondary.cancel();
  if (game.state) neutral(game.state.drive);
  game.mouse.down = false;
  game.mouse.inside = false;
  activePointer = null;
};
function frameOrder() {
  world?.setPanel(overlay.querySelector('.paper')?.getBoundingClientRect().right ?? 0);
  paperGuide(overlay);
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  world?.resize(w, h);
  HUD?.resize(w, h);
  frameOrder();
  indexScroll();
  dirty = true;
}
function indexScroll() {
  const page = overlay.querySelector('.leaf article');
  if (page) page.classList.toggle('moreText', page.scrollHeight - page.clientHeight - page.scrollTop > 2);
  const list = overlay.querySelector('.entries');
  if (!list || !list.clientHeight) return;
  const isLong = list.scrollHeight - (list.classList.contains('scrolls') ? 25 : 0) > list.clientHeight + 1;
  list.classList.toggle('scrolls', isLong);
  list.classList.toggle('bottom', list.scrollTop + list.clientHeight >= list.scrollHeight - 12);
}
function showPage(n, focus = false) {
  const scroll = overlay.querySelector('.entries')?.scrollTop || 0;
  pageIndex = (n + pages.length) % pages.length;
  overlay.innerHTML = journal(records, pageIndex);
  const list = overlay.querySelector('.entries');
  list.scrollTop = scroll;
  list.addEventListener('scroll', indexScroll, { passive: true });
  indexScroll();
  overlay.querySelector('.leaf article').addEventListener('scroll', indexScroll, { passive: true });
  overlay.querySelector('[aria-current="true"]').scrollIntoView({ block: 'nearest' });
  if (focus) overlay.querySelector('article').focus({ preventScroll: true });
}
// Give the menu its first paint before building any 3D geometry.
function prepareStreet() {
  if (!world) {
    world = createScene(el, game);
    if (!world) return false;
    pacing = framePacing(world.renderer.getContext());
    HUD = instruments(game, world, display);
    world.resize(innerWidth, innerHeight);
    HUD.resize(innerWidth, innerHeight);
  }
  if (loaded !== game.state) {
    world.load();
    world.setCam(previousView);
    HUD.setup();
    HUD.update('hide');
    loaded = game.state;
  }
  return true;
}
// Show the work order before the first WebGL driver call. A new action
// supersedes a queued load, so a fast return to title does not start a shift.
function switchMode(next) {
  if (preparing) cancelAnimationFrame(preparing);
  preparing = 0;
  const wait = !qa && !world && (next === 'intro' || next === 'orders');
  if (!wait && !['title', 'journal', 'rodeo', 'unsupported'].includes(next) && !prepareStreet())
    next = 'unsupported';
  if (mode === 'xray' && next !== mode && world?.revealing) world.setCam();
  if (mode !== next) released();
  mode = next;
  const render = { intro, pause, result, orders, title, rodeo, unsupported }[next];
  overlay.innerHTML = render ? render(game.state, records, ordersFrom) : '';
  overlay.className = next;
  overlay
    .querySelector('.paper .bodyPaper')
    ?.addEventListener('scroll', () => paperGuide(overlay), { passive: true });
  if (wait) {
    overlay.classList.add('preparing');
    preparing = requestAnimationFrame(() => {
      preparing = requestAnimationFrame(() => {
        preparing = 0;
        if (!prepareStreet()) {
          switchMode('unsupported');
          return;
        }
        frameOrder();
        draw();
        overlay.classList.remove('preparing');
        last = performance.now();
        acc = 0;
      });
    });
  }
  if (next === 'journal') {
    if (!world || ['title', 'rodeo', 'unsupported'].includes(fromBook)) overlay.classList.add('journalTitle');
    showPage(pageIndex);
  }
  document.body.dataset.mode = mode;
  audio.updateButtons();
  frameOrder();
  dirty = true;
}
function level(id = 'feel', opts = {}) {
  released();
  const k = typeof id === 'number' ? id : JOBS.findIndex((l) => l.id === id);
  const index = JOBS[k] ? k : 0;
  pilot = opts.pilot ?? opts.mode ?? pilot;
  pattern = opts.pattern ?? pattern;
  opts = { ...opts, pilot, pattern };
  // A weather change reuses the ticket's own seed. A new attempt
  // gets a new plate of marks and a different block.
  const fresh = JOBS[index].endless && opts.seed == null && !opts.scene;
  const S = game.load(index, fresh ? { ...opts, seed: tour.draw(opts.shift || 1, game.state?.scKey) } : opts);
  S.streak = S.base.endless ? Math.max(0, Math.min(S.shift - 1, Math.floor(opts.streak || 0))) : 0;
  lastOptions = { ...opts };
  delete lastOptions.seed;
  delete lastOptions.title;
  const dir = opts.cam?.name ?? opts.cam;
  previousView = ['xray', 'deep', 'split-hero'].includes(dir) ? 'cab' : (opts.cam ?? 'cab');
  if (opts.title) switchMode('title');
  else if (opts.start === false) switchMode('intro');
  else {
    game.start();
    switchMode('play');
  }
  acc = 0;
  last = performance.now();
  dirty = true;
  draw();
  return S;
}
function draw() {
  if (holdDraw || graphicsLost) {
    dirty = false;
    return;
  }
  audio.update(game.state, game.tool, game.mouse, mode, world?.preset.name);
  if (
    !world ||
    preparing ||
    mode === 'title' ||
    mode === 'rodeo' ||
    mode === 'unsupported' ||
    (mode === 'journal' && ['title', 'rodeo', 'unsupported'].includes(fromBook))
  ) {
    window.__tris = window.__calls = window.__mirrorTris = 0;
    HUD?.update('hide');
    dirty = false;
    return;
  }
  world.draw();
  const film = world.preset.name === 'split-hero';
  if (!film && mode === 'xray') records.revealed(game.state, world.section, world.preset.name === 'deep');
  HUD.update(clean || film ? 'hide' : mode);
  dirty = false;
}
function cam() {
  if (!['play', 'post'].includes(mode)) return;
  const names = ['cab', 'chase'];
  previousView = names[(names.indexOf(world.preset.name) + 1) % names.length];
  world.setCam(previousView);
  dirty = true;
}
function reveal() {
  const S = game.state;
  if (!S.done) {
    game.xray();
    return;
  }
  if (mode === 'xray') {
    S.xray = false;
    world.setCam(previousView);
    switchMode('post');
  } else {
    S.xray = true;
    world.setCam(S.scKey === 'fidi' ? 'deep' : 'xray');
    switchMode('xray');
    if (!qa || params.has('uncover')) world.uncover(!qa);
  }
}
function action(key) {
  if (graphicsLost) return;
  const S = game.state;
  if (mode === 'unsupported' && key !== 'journal' && key !== 'sound') {
    if (key === 'retryGraphics') switchMode('intro');
    else if (key === 'title') switchMode('title');
    return;
  }
  if (key === 'yard' && ['orders', 'title', 'pause', 'result'].includes(mode)) {
    yardFrom = mode;
    switchMode('rodeo');
    audio.cue('selector');
    if (qa) draw();
    return;
  }
  if (mode === 'rodeo') {
    if (key === 'leave-yard' || key === 'yard') {
      switchMode(yardFrom);
      if (qa) draw();
      return;
    }
    if (key === 'to-feel' && !records.best.feel) return level('feel', { start: false });
    if (key?.startsWith('heat-') && records.best.feel) {
      const heat = EVENTS[Number(key.slice(5)) - 1];
      if (heat) {
        audio.cue('selector');
        return level(heat.id, { start: true });
      }
    }
  }
  if (key === 'free' && ['title', 'orders', 'pause', 'result'].includes(mode))
    return level('free', { start: true, ...forecastOptions(forecasts.get('free')) });
  if (key === 'help' && ['play', 'pause'].includes(mode)) key = mode === 'play' ? 'pause' : 'resume';
  if (key === 'peek') return;
  if (
    (key === 'pilot' || key === 'pattern' || key?.startsWith('select-')) &&
    ['title', 'play', 'pause', 'intro', 'orders', 'result', 'post', 'xray', 'rodeo'].includes(mode)
  ) {
    if (key === 'pilot') pilot = pilot === 'pro' ? 'junior' : 'pro';
    else if (key?.startsWith('select-')) pilot = key.slice(7);
    else if (pilot === 'pro') pattern = pattern === 'ISO' ? 'SAE' : 'ISO';
    else {
      game.say('ISO and SAE apply in Pro mode.', 2.3);
      return;
    }
    secondary.cancel();
    game.input({ pilot, pattern });
    lastOptions.pilot = pilot;
    lastOptions.pattern = pattern;
    if (mode === 'title') {
      for (const btn of overlay.querySelectorAll('.seatCard'))
        btn.setAttribute('aria-pressed', String(btn.dataset.action === 'select-' + pilot));
      overlay.querySelector('[data-action=select-pro] small').textContent = pattern + ' · Two sticks';
    }
    if (['pause', 'intro', 'rodeo'].includes(mode)) switchMode(mode);
    if (mode === 'play' && qa && !holdDraw) HUD?.update(clean ? 'hide' : mode);
    audio.cue('selector');
    dirty = true;
    return;
  }
  if (mode === 'xray' && key === 'labels' && world.revealing) world.setCam();
  if (key === 'sound') {
    audio.change();
    dirty = true;
    return;
  }
  if (key === 'dispatch' || key === 'start' || key === 'resume' || key?.startsWith('tool'))
    audio.cue('selector');
  if (mode === 'journal') {
    if (key === 'journal' || key === 'closeBook') {
      switchMode(fromBook);
      last = performance.now();
      acc = 0;
      if (qa) draw();
    } else if (key === 'index') {
      overlay.querySelector('.notebook').classList.toggle('showIndex');
      overlay.querySelector('[aria-current="true"]').scrollIntoView({ block: 'nearest' });
      indexScroll();
    } else if (key === 'previousCard' || key === 'nextCard') {
      showPage(pageIndex + (key === 'previousCard' ? -1 : 1), true);
    } else if (key?.startsWith('card-')) {
      const i = pages.findIndex((p) => p.id === key.slice(5));
      if (i >= 0) showPage(i, true);
    }
    return;
  }
  if (key === 'title' && ['orders', 'intro', 'pause', 'result', 'rodeo'].includes(mode)) switchMode('title');
  else if (key === 'dispatch' && mode === 'title') {
    if (S.started && !S.done) switchMode('play');
    else {
      const i = suggestedJob(records.best),
        id = LEVELS3[i].id;
      if (i === S.i && !S.started) {
        if (id === 'meet') game.start();
        switchMode(id === 'meet' ? 'play' : 'intro');
      } else return level(id, { ...forecastOptions(forecasts.get(id)), start: id === 'meet' });
    }
    last = performance.now();
    acc = 0;
  } else if (mode === 'xray' && key?.startsWith('inspect-')) HUD.index.pick(Number(key.slice(8)));
  else if (mode === 'xray' && (key === 'readItem' || key?.startsWith('story-'))) {
    const id = key === 'readItem' ? HUD.index.story : key.slice(6);
    const match = pages.findIndex((p) => p.id === id);
    if (match < 0) return;
    HUD.stories.save();
    fromBook = mode;
    pageIndex = match;
    switchMode('journal');
  } else if (key === 'journal') {
    fromBook = mode;
    const deep = mode === 'xray' && world.preset.name === 'deep' && world.section?.downtown;
    const latest = deep ? 'ship' : (S.journal.at(-1)?.card ?? records.recent);
    if (latest) pageIndex = pages.findIndex((p) => p.id === latest);
    switchMode('journal');
  } else if (key === 'start' && mode === 'intro') {
    game.start();
    switchMode('play');
  } else if (key === 'depth' && mode === 'xray') world.setCam(world.preset.name === 'deep' ? 'xray' : 'deep');
  else if (key === 'labels' && mode === 'xray') S.hideLabels = !S.hideLabels;
  else if (key === 'restart' && !['orders', 'title', 'rodeo'].includes(mode)) {
    const streak = S.base.endless && !S.cracks ? lastOptions.streak : 0;
    return level(S.base.id, { ...lastOptions, streak, start: mode !== 'intro', cam: 'cab' });
  } else if (key === 'orders' && ['pause', 'result', 'intro', 'title'].includes(mode)) {
    ordersFrom = mode;
    switchMode('orders');
  } else if (key === 'back' && mode === 'orders') switchMode(ordersFrom);
  else if (key?.startsWith('order-') && mode === 'orders') {
    const id = LEVELS3[Number(key.slice(6))]?.id;
    if (id) return level(id, { ...forecastOptions(forecasts.get(id)), start: false });
  } else if (key?.startsWith('weather-') && mode === 'intro') {
    const weather = key.slice(8);
    const { rain, fog, hard, ...fixed } = lastOptions;
    forecasts.set(S.base.id, weather);
    return holdPaper(overlay, key, () =>
      level(S.base.id, { ...fixed, ...forecastOptions(weather), start: false, seed: S.seed }),
    );
  } else if (key === 'next' && S.done && mode === 'result') {
    const { id, shift, streak } = nextJob(S);
    return level(id, { ...forecastOptions(forecasts.get(id)), shift, streak, start: !!S.rodeo });
  } else if (key === 'cam') cam();
  else if (key === 'xray' && ['play', 'post', 'result', 'xray'].includes(mode)) reveal();
  else if (key === 'pause' && mode === 'play') switchMode('pause');
  else if (key === 'resume' && mode === 'pause') switchMode('play');
  else if (key === 'surface' && S.done) {
    S.xray = false;
    world.setCam(previousView);
    switchMode('post');
  } else if (key === 'result' && S.done) switchMode('result');
  else if (key === 'submit' && mode === 'play') game.submit();
  else if (key === 'tank' && mode === 'play') game.dumpTank();
  else if (key?.startsWith('tool') && mode === 'play' && !S.done) {
    const station = +key.slice(-1);
    if (station !== game.tool && S.spec.tools.includes(station)) secondary.cancel();
    game.setTool(station);
  }
  if (qa) draw();
  else dirty = true;
}
buttons(document.getElementById('game'), action);
el.addEventListener('pointerdown', (e) => {
  if (mode === 'xray' && HUD.index.nearest(e.clientX, e.clientY)) dirty = true;
});
window.addEventListener('blur', released);
el.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  graphicsLost = true;
  pacing?.reset(true);
  if (mode === 'play' && !game.state.done) switchMode('pause');
  released();
  HUD?.update('hide');
  audio.update(game.state, game.tool, game.mouse, 'pause', world?.preset.name);
  document.getElementById('restore').hidden = false;
});
el.addEventListener('webglcontextrestored', () => {
  graphicsLost = false;
  pacing?.reset();
  document.getElementById('restore').hidden = true;
  world?.refresh();
  last = performance.now();
  acc = 0;
  resize();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play' && !game.state.done && !qa) action('pause');
  last = performance.now();
  acc = 0;
});
window.addEventListener('keyup', (e) => {
  release(game.state.drive, e.code || e.key);
});
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  // Keep the number row usable while feathering a valve with Shift.
  const key = /^Digit[123]$/.test(e.code) ? e.code.at(-1) : e.key.toLowerCase();
  if (mode !== 'play' && ['arrowup', 'arrowdown', 'pageup', 'pagedown', 'home', 'end'].includes(key)) {
    // Opening a book with B leaves no DOM focus on its reading pane.
    // Up/down scroll that pane immediately, even on keyboards without Page Down.
    const page =
      mode === 'journal'
        ? overlay.querySelector('.showIndex .entries') || overlay.querySelector('.leaf article')
        : overlay.querySelector('.paper .bodyPaper');
    if (page && page.clientHeight < page.scrollHeight) {
      e.preventDefault();
      const step = key.startsWith('arrow') ? 42 : Math.max(32, page.clientHeight - 37);
      if (key === 'home') page.scrollTop = 0;
      else if (key === 'end') page.scrollTop = page.scrollHeight;
      else page.scrollTop += key.endsWith('down') ? step : -step;
      return;
    }
  }
  if (mode === 'play' && !game.state.done) {
    const d = game.state.drive;
    const code = codeOf(e.code || e.key);
    if (actionFor(d, code) || ['Shift', 'KeyV', 'Space'].includes(code)) {
      e.preventDefault();
      if (!e.repeat) {
        press(d, e.code || e.key);
      }
      return;
    }
  }
  if (e.repeat) return;
  if (mode === 'title' && ['arrowleft', 'arrowright'].includes(key)) {
    e.preventDefault();
    action(key === 'arrowleft' ? 'select-pro' : 'select-junior');
    return;
  }
  if (['title', 'orders', 'pause', 'result'].includes(mode) && key === 'f') {
    e.preventDefault();
    action('free');
    return;
  }
  if (mode === 'rodeo' && /^[1-3]$/.test(key)) {
    e.preventDefault();
    action('heat-' + key);
    return;
  }
  if (['orders', 'rodeo'].includes(mode) && key === 't') {
    e.preventDefault();
    action('title');
    return;
  }
  if (mode === 'orders' && /^[1-6]$/.test(key)) {
    e.preventDefault();
    action('order-' + (Number(key) - 1));
    return;
  }
  if (mode === 'intro' && ['arrowleft', 'arrowright'].includes(key)) {
    e.preventDefault();
    const list = ['clear', 'fog', 'rain'];
    const i = game.state.scene.rain ? 2 : game.state.scene.fogLook ? 1 : 0;
    action('weather-' + list[(i + (key === 'arrowright' ? 1 : 2)) % 3]);
    return;
  }
  if (mode === 'xray' && ['d', 'l'].includes(key)) {
    e.preventDefault();
    action(key === 'd' ? 'depth' : 'labels');
    return;
  }
  const hotkey = { g: 'yard', m: 'pilot', p: 'pattern', b: 'journal', n: 'sound', h: 'help', o: 'orders' };
  if (hotkey[key]) {
    e.preventDefault();
    action(hotkey[key]);
    return;
  }
  if (mode === 'journal') {
    const index = !!overlay.querySelector('.showIndex');
    if (key === 'escape') action(index ? 'index' : 'closeBook');
    if (key === 'arrowleft' || key === 'arrowright') {
      e.preventDefault();
      action(key === 'arrowleft' ? 'previousCard' : 'nextCard');
    }
    return;
  }
  if (mode === 'xray' && (key === 'arrowleft' || key === 'arrowright')) {
    if (HUD.stories.move(key === 'arrowleft' ? -1 : 1)) e.preventDefault();
    return;
  }
  if (key === 'tab' && ['play', 'post', 'result', 'xray'].includes(mode)) {
    e.preventDefault();
    action('xray');
    return;
  }
  if (key === 'escape') {
    if (mode === 'rodeo') action('leave-yard');
    else if (mode === 'orders') action('back');
    else if (mode === 'intro') action('orders');
    else if (mode === 'pause') action('resume');
    else if (mode === 'play') action('pause');
    else if (mode === 'xray' || mode === 'post') action('result');
    else if (mode === 'result') action('surface');
    return;
  }
  if (key === 'enter' && mode === 'play' && game.state.box) {
    e.preventDefault();
    action('submit');
    return;
  }
  if (key === 'enter') {
    const target = e.target.closest?.('button')?.dataset.action;
    const native = target && !target.startsWith('select-') && !target.startsWith('weather-');
    if (!native) {
      const cmd = {
        title: 'dispatch',
        rodeo: records.best.feel ? 'heat-1' : 'to-feel',
        intro: 'start',
        pause: 'resume',
        result: 'next',
        post: 'result',
        xray: 'result',
      }[mode];
      if (cmd) {
        e.preventDefault();
        action(cmd);
        return;
      }
    }
  }
  const command = { r: 'restart', c: 'cam', f: 'tank', 1: 'tool1', 2: 'tool2', 3: 'tool3' };
  if (command[key]) action(command[key]);
});
function step() {
  if (graphicsLost || !['play', 'post', 'xray'].includes(mode)) return;

  if (mode === 'play' && !game.state.done) secondary.poll(game.state.drive);
  game.tick();
  const S = game.state;
  sampleDone(S.drive);
  if (S.done && mode === 'play' && S.t - S.finishedAt > 1.72) switchMode('result');
}
function frame(now) {
  const live = !graphicsLost && !qa && ['play', 'post', 'xray'].includes(mode) && !document.hidden;
  // Keep the same physics cap as a busy display. On a missed frame
  // the time since the last displayed pose accumulates until we can draw.
  if (live && !dirty && !pacing.ready(now)) {
    requestAnimationFrame(frame);
    return;
  }
  if (live) {
    acc += Math.min(0.18, (now - last) / 1000);
    while (acc >= DT) {
      step();
      acc -= DT;
    }
  }
  if (live || dirty) {
    draw();
    if (live) pacing.submitted(now);
    n++;
    if (now - fpsT > 600) {
      window.__fps = Math.round((n * 1000) / (now - fpsT));
      fpsT = now;
      n = 0;
    }
  } else {
    fpsT = now;
    n = 0;
  }
  last = now;
  requestAnimationFrame(frame);
}

// Public camera, replay, and fixed-tick test hooks.
if (qa) {
  // Browser exercises can dispatch real touch events between ticks
  // without rendering every in-between frame on the software renderer.
  window.__advance = (sec, present = true) => {
    holdDraw = !present || present === 'hud';
    for (let j = 0; j < Math.round(sec / DT); j++) step();
    if (present === 'hud') HUD?.update(clean ? 'hide' : mode);
    else if (present) draw();
    return game.state.t;
  };
  window.__audioStatus = audio.status;
  window.__renderAudio = renderAudio;
}
if (qa)
  window.__resources = () => ({
    ...world.renderer.info.memory,
    programs: world.renderer.info.programs.length,
    heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576),
  });
if (qa)
  window.__batch = (fn) => {
    holdDraw = true;
    try {
      return fn();
    } finally {
      holdDraw = false;
      draw();
    }
  };
window.__level = level;
window.__cams = CAMS;
window.__state = () =>
  Object.assign(game.state, {
    mode,
    revealing: world?.revealing ?? false,
    tool: game.tool,
    cam: world?.preset.name ?? 'operator',
    scans: game.scans,
    mouse: game.mouse,
  });
window.__setCam = (cam) => {
  if (!prepareStreet()) return;
  const show = ['xray', 'deep', 'split-hero'].includes(cam?.name ?? cam);
  if (show && !game.state.done && !qa) {
    game.xray();
    return;
  }
  if (show) {
    game.state.xray = true;
    switchMode('xray');
  } else if (mode === 'xray') {
    game.state.xray = false;
    switchMode(game.state.done ? 'post' : 'play');
  }
  world.setCam(cam);
  draw();
};
window.__sim = (sec, inputs, cb) => {
  game.simulate(sec, inputs, cb);
  draw();
  return window.__state();
};
window.__screen = (...args) => (prepareStreet() ? world.screen(...args) : null);
window.__fps = window.__tris = window.__calls = 0;
resize();
const landing =
  params.has('menu') || (!qa && !params.has('level') && !params.has('seed') && !params.has('weather'));
const requestedJob =
  params.get('level') ?? (landing ? LEVELS3[suggestedJob(records.best)].id : qa ? 'feel' : 'meet');
const eventLink = EVENTS.some((e) => e.id === requestedJob);
const firstJob = eventLink && !qa && !records.best.feel ? 'feel' : requestedJob;
const weather = params.get('weather');
if (weather) forecasts.set(firstJob, weather);
level(firstJob, {
  seed: params.has('seed') ? Number(params.get('seed')) : undefined,
  ...(firstJob === 'night'
    ? {
        scene: params.get('scene') || undefined,
        shift: Math.min(99, Math.max(1, Math.floor(Number(params.get('shift')) || 1))),
      }
    : {}),
  ...forecastOptions(weather),
  start: qa || firstJob === 'free' || firstJob === 'meet' || (eventLink && !!records.best.feel),
  title: landing,
});
window.addEventListener('resize', () => {
  resize();
  draw();
});
requestAnimationFrame(frame);
