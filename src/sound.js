import { hillSignal } from './cable-route.js';
import { CAP, TANK, PX, mkrng } from './simulation.js';
import { sample, soundNames, sampleRate } from './foley.js';

const { min, max, abs, round, sqrt } = Math;
const clamp = (x, l = 0, h = 1) => min(h, max(l, x));
const waves = new Map();
let pending;
function prepare() {
  if (pending) return pending;
  pending = new Promise((resolve) => {
    let worker,
      finished = false;
    function complete() {
      if (finished) return;
      finished = true;
      worker?.terminate();
      resolve();
    }
    function fallback() {
      if (finished) return;
      worker?.terminate();
      const missing = soundNames.filter((n) => !waves.has(n));
      // Some embedded WebViews do not allow inline workers.
      const next = () => {
        if (!missing.length) return complete();
        const name = missing.shift();
        waves.set(name, sample(name));
        setTimeout(next, 0);
      };
      next();
    }
    try {
      worker = new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(__FOLEY_WORKER__));
      worker.onmessage = (e) => {
        waves.set(e.data.name, e.data.data);
        if (waves.size === soundNames.length) complete();
      };
      worker.onerror = (e) => {
        e.preventDefault();
        fallback();
      };
    } catch {
      fallback();
    }
  });
  return pending;
}

// Event peaks. Long beds use lower, continuously controlled gains.
const levels = {
  touch: 0.58,
  scrape: 0.57,
  crack: 1.03,
  burst: 1.02,
  plate: 0.66,
  limit: 0.46,
  bounce: 0.48,
  rim: 0.38,
  net: 0.44,
  hook: 0.31,
  rubber: 0.58,
  pin: 0.59,
  drop: 0.88,
  pour: 0.39,
  plunge: 0.326,
  runoff: 0.208,
  slump: 0.49,
  scan: 0.325,
  release: 0.64,
  selector: 0.26,
  full: 0.34,
  clear: 0.32,
  find: 0.24,
  section: 0.56,
  bell: 0.17,
  horn: 0.12,
  gull: 0.057,
  birds: 0.074,
  pass: 0.27,
};
const smooth = (param, target, t, lag = 0.06) => {
  if (param._last != null && abs(target - param._last) < 0.0007 && (target !== 0 || param._last === 0))
    return;
  param.setTargetAtTime(target, t, lag);
  param._last = target;
};

export function mixingDesk(ctx) {
  const buffers = new Map(),
    loops = new Map();
  const master = ctx.createGain(),
    filter = ctx.createBiquadFilter(),
    limiter = ctx.createWaveShaper();
  // A gentle saturator protects the driver from overlapping impacts.
  limiter.curve = Float32Array.from({ length: 4097 }, (_, i) => 0.943 * Math.tanh(1.34 * (i / 2048 - 1)));
  filter.type = 'lowpass';
  filter.frequency.value = 14000;
  filter.Q.value = -2;
  filter.connect(limiter);
  limiter.connect(master);
  master.connect(ctx.destination);
  function output(on = true, t = ctx.currentTime) {
    smooth(master.gain, on ? 1 : 0, t, 0.018);
  }
  function source(name, gain, rate, pan, t, repeat = false, offset = 0) {
    if (!buffers.has(name)) {
      const a = waves.get(name);
      if (!a) return;
      const buffer = ctx.createBuffer(1, a.length, sampleRate);
      buffer.copyToChannel(a, 0);
      buffers.set(name, buffer);
    }
    const src = ctx.createBufferSource(),
      level = ctx.createGain();
    const pos = ctx.createStereoPanner?.();
    src.buffer = buffers.get(name);
    src.loop = repeat;
    src.playbackRate.value = rate;
    level.gain.value = gain;
    src.connect(level);
    if (pos) {
      pos.pan.value = clamp(pan, -1, 1);
      level.connect(pos);
      pos.connect(filter);
    } else level.connect(filter);
    src.start(t, offset * src.buffer.duration);
    return { src, level, pos };
  }
  function loop(id, name, gain, rate, pan, t, lag, offset = 0) {
    let nodes = loops.get(id);
    if (!nodes) {
      if (gain < 0.0001) return;
      nodes = source(name, 0, rate, pan, t, true, offset);
      if (!nodes) return;
      loops.set(id, nodes);
    }
    smooth(nodes.level.gain, gain, t, lag);
    smooth(nodes.src.playbackRate, rate, t, lag * 1.12);
    if (nodes.pos) smooth(nodes.pos.pan, pan, t, 0.057);
  }
  function cue(name, pan = 0, strength = 1, rate = 1, t = ctx.currentTime) {
    const gain = levels[name] * strength;
    if (!(gain > 0)) return;
    const nodes = source(name, gain, rate, pan, t);
    if (nodes && name === 'pass' && nodes.pos) {
      nodes.pos.pan.setValueAtTime(pan, t);
      nodes.pos.pan.linearRampToValueAtTime(-pan, t + 3.7 / rate);
    }
  }
  function environment(s, t = ctx.currentTime) {
    const {
      speed = 0,
      cut = 0,
      pan = 0,
      engine = 0,
      suction = 0,
      pump = 0,
      city = 0,
      rain = 0,
      market = 0,
      water = 0,
      cab = false,
      section = false,
    } = s;
    smooth(filter.frequency, section ? 2750 : cab ? 8900 : 14400, t, 0.21);
    const work = clamp(0.79 * speed + 0.24 * cut);
    loop('idle', 'diesel', engine * (0.132 + work * 0.069), 0.967 + work * 0.378, -0.11, t, 0.112);
    loop(
      'whine',
      'hydraulic',
      engine * (0.096 * speed ** 0.64 + 0.029 * cut),
      0.727 + speed * 0.917 + cut * 0.067,
      pan * 0.69,
      t,
      0.044,
    );
    loop('teeth', 'gravel', 0.32 * cut, 0.731 + 0.443 * speed, pan, t, 0.031, 0.044);
    loop(
      'intake',
      'intake',
      suction * 0.249,
      0.711 + 0.42 * suction - 0.117 * pump,
      0.311 + pan * 0.35,
      t,
      0.085,
    );
    loop('slurp', 'water', 0.314 * pump, 0.817 + 0.214 * pump, pan, t, 0.061);
    loop('street', 'road', city * 0.069, 0.923, -0.744, t, 0.253, 0.21);
    loop('streetR', 'road', city * 0.059, 0.761, 0.691, t, 0.253, 0.67);
    loop('rain', 'rain', rain * (cab ? 0.105 : 0.087), 0.873, -0.682, t, 0.212);
    loop('rainR', 'rain', rain * 0.083, 1.061, 0.747, t, 0.212, 0.514);
    loop('voices', 'market', market * 0.106, 0.966, 0.471, t, 0.222, 0.777);
    loop('gully', 'wash', water * 0.134, 0.87, 0.08, t, 0.222);
  }
  return { environment, output, cue, buffers, loops };
}

// Audible responses depend on measured motion and actual dirt removal,
// never on a pipe's hidden location or the player's distance from it.
export function situation(S, tool, mouse, mode, camera, cut = 0) {
  const street = mode === 'post' || mode === 'play';
  const section = mode === 'xray';
  const active = street && !S.done && S.started;
  const city = street ? 1 : section ? 0.78 : mode === 'result' ? 0.264 : mode === 'title' ? 0.624 : 0;
  const suction = active && tool === 2 && S.wand.pumping && S.tank < TANK ? 1 : 0;
  const wet = suction && S.water > 0 && S.wand.y >= S.maxDugY - S.water - 4;
  const point = tool === 2 ? S.wand : S.B;
  return {
    speed:
      active && tool === 1
        ? sqrt(clamp(S.arm ? 0.805 * S.arm.flow + 0.19 * S.arm.torque : 0.0 + S.lastSpeed / (16.7 * PX)))
        : 0,
    cut: active && tool === 1 ? cut : 0,
    engine: active ? (tool === 1 ? 1 : 0.51) : street ? 0.51 : section ? 0.224 : 0,
    pan: clamp((point.x / PX - 26) / 23, -0.82, 0.82),
    suction,
    pump: wet ? 1 : 0,
    city,
    rain: S.scene.rain ? city : 0,
    market: S.scKey === 'chinatown' ? city : 0,
    water: section ? 0.67 : S.floodTo && active ? 0.79 : 0,
    cab: camera === 'cab',
    section,
  };
}

const localSounds = {
  sunset: ['horn', 'birds', 'gull'],
  sunsetfog: ['horn', 'gull', 'horn'],
  mission: ['birds', 'bell', 'birds'],
  chinatown: ['bell', 'pass', 'bell'],
  fidi: ['horn', 'bell', 'pass'],
  russian: ['horn', 'birds', 'gull'],
  dogpatch: ['gull', 'horn', 'gull'],
};
// The live and recorded shifts share the trigger levels, panning and
// timing of the cutting edge. Only the clock and destination differ.
export function crewCues(cue, enabled = () => true) {
  let blade = -1,
    struck = -1;
  function contact(type, o, speed) {
    const sound = type === 'crack' && o.strike?.flood ? 'burst' : type;
    const pan = clamp((o.x - 26) / 23, -0.82, 0.82);
    const pitch = o.id === 'fiber' ? 1.27 : o.id === 'electric' ? 0.84 : o.id === 'awss' ? 0.91 : 1;
    cue(sound, pan, 0.868 + 0.171 * clamp(speed / 7.25), pitch);
  }
  function effect(key, S, amount = 1, pavement = 0) {
    if (!enabled()) return;
    const pan = clamp((S.B.x / PX - 26) / 23, -0.82, 0.82);
    switch (key) {
      case 'bounce':
      case 'pin':
      case 'rim':
        cue(key, pan, 0.42 + 0.67 * clamp(amount / 10), 0.93 + 0.16 * clamp(amount / 12));
        break;
      case 'ring':
        cue('find', pan, 0.61, 0.81 + 0.042 * amount);
        break;
      case 'cut':
        if (pavement && S.t - struck > 0.39) {
          cue('plate', pan, 0.78 + clamp(pavement / 14) * 0.33, 0.9);
          struck = S.t;
        }
        blade = S.t;
        break;
      case 'plunge':
      case 'runoff':
        cue(key, pan, amount, 1.184 - 0.261 * amount);
        break;
      case 'pour':
        cue('pour', S.truck?.side === 'right' ? 0.614 : -0.614, 0.26 + 0.72 * clamp(amount / CAP), 1.043);
        break;
      case 'drop': {
        const soil = clamp((S.truckLoad - amount) / (9 * CAP));
        cue(
          'drop',
          S.truck?.side === 'right' ? 0.63 : -0.63,
          (0.417 + 0.597 * clamp(amount / CAP)) * (1 - 0.35 * soil),
          0.986 - 0.118 * soil,
        );
        break;
      }
      case 'slump': {
        const slide = S.slump;
        const x = (slide.left + slide.right) * 0.5;
        cue(
          'slump',
          clamp((x - 26) / 23, -0.82, 0.82),
          clamp(0.677 + slide.count * 0.019, 0.65, 1.11),
          1.121 - 0.204 * clamp(slide.count / 19),
        );
        break;
      }
      case 'scan':
        cue('scan', 0.033, 1, 0.971);
        break;
      default:
        cue(key, pan);
    }
  }
  return {
    contact,
    effect,
    reset() {
      blade = struck = -1;
    },
    gravel(S) {
      return clamp((0.187 - (S.t - blade)) / 0.15);
    },
  };
}

export function gameAudio(records, skip = false) {
  let context,
    desk,
    active = false,
    muted = records.muted,
    previous,
    oldMode;
  let nextSound = 0,
    nextCar = 0,
    talk = 0,
    bellTick,
    cursor,
    variation = mkrng(19871),
    nearby = true;
  const counts = {};
  function enabled() {
    return !skip && !muted && nearby && !!desk;
  }
  function awake(gesture) {
    if (skip || muted || !nearby || gesture?.isTrusted === false) return;
    if (!active) {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        context = new Audio({ latencyHint: 'interactive' });
        desk = mixingDesk(context);
        active = true;
      } catch {
        return;
      }
    }
    if (context.state === 'suspended' || context.state === 'interrupted') context.resume().catch(() => {});
    desk.output(true);
  }
  function change() {
    muted = !muted;
    records.mute(muted);
    desk?.output(!muted && nearby);
    if (!muted) {
      awake();
      cue('selector');
    }
    updateButtons();
  }
  function updateButtons() {
    const label = muted ? 'Turn sound on' : 'Mute sound';
    document.body.dataset.muted = String(muted);
    for (const el of document.querySelectorAll('button[data-action="sound"]')) {
      el.title = label + ' (N)';
      el.setAttribute('aria-label', label);
    }
  }
  function cue(name, pan = 0, gain = 1, rate = 1, delay = 0) {
    if (!enabled()) return;
    counts[name] = (counts[name] || 0) + 1;
    desk.cue(name, pan, gain, rate * (0.979 + variation() * 0.041), context.currentTime + delay);
  }
  const work = crewCues(cue, enabled);
  function update(S, tool, mouse, mode, camera) {
    if (!enabled() || !S) return;
    const t = context.currentTime;
    if (S !== previous) {
      previous = S;
      bellTick = hillSignal(S.t);
      cursor = mkrng(S.seed + 1468);
      nextSound = t + 2.7 + cursor() * 3.2;
      nextCar = t + 1.2 + cursor() * 4;
      talk = 0;
      work.reset();
    }
    if (mode !== oldMode) {
      if (mode === 'xray') cue('section');
      oldMode = mode;
    }
    const input = situation(S, tool, mouse, mode, camera, work.gravel(S));
    if (S.scKey === 'russian') {
      const pulse = hillSignal(S.t);
      if (pulse > bellTick && input.city > 0.48)
        cue('bell', input.section ? -0.168 : 0.24, (pulse % 2 ? 0.99 : 1.14) * input.city, 0.982);
      bellTick = pulse;
    }
    if (input.city > 0.48) {
      if (t >= nextSound) {
        const score = localSounds[S.scKey] || localSounds.mission;
        const fx = score[talk++ % score.length];
        cue(fx, (cursor() - 0.5) * 1.48, input.city * (0.74 + cursor() * 0.38), 0.95 + cursor() * 0.081);
        nextSound = t + 10 + cursor() * 12;
      }
      if (t >= nextCar) {
        cue(
          'pass',
          cursor() < 0.5 ? -0.788 : 0.776,
          input.city * (0.67 + cursor() * 0.32),
          0.87 + cursor() * 0.28,
        );
        nextCar = t + 7 + cursor() * 12;
      }
    }
    desk.environment(input, t);
  }
  if (!skip) {
    prepare().then(() => {
      if (previous && active) desk.output(nearby && !muted);
    });
    window.addEventListener('pointerdown', awake, { capture: true, passive: true });
    window.addEventListener('keydown', awake, true);
    document.addEventListener('visibilitychange', () => {
      nearby = !document.hidden;
      desk?.output(nearby && !muted);
      if (nearby && active && !muted) awake();
    });
  }
  return {
    update,
    updateButtons,
    contact: work.contact,
    change,
    cue,
    effect: work.effect,
    get muted() {
      return muted;
    },
    status: () => ({
      ready: waves.size,
      muted,
      active,
      state: context?.state,
      counts,
      loops: [...(desk?.loops.keys() ?? [])],
    }),
  };
}

// The capture path schedules the same graph against a sample clock, so the
// audio stays in time even if individual frames take longer than real time.
export async function renderAudio({ duration, events = [], states = [], rate = 48000 }) {
  await prepare();
  const ctx = new OfflineAudioContext(2, round(duration * rate), rate);
  const desk = mixingDesk(ctx);
  for (const [time, state] of states) desk.environment(state, time);
  for (const [time, name, pan, gain, pitch] of events) desk.cue(name, pan, gain, pitch, time);
  const result = await ctx.startRendering();
  const a = result.getChannelData(0),
    b = result.getChannelData(1);
  const pcm = new Int16Array(a.length * 2);
  for (let i = 0; i < a.length; i++) {
    const fade = clamp(min(i / (rate * 0.01), (a.length - i) / (rate * 0.13)));
    pcm[2 * i] = round(clamp(a[i], -1, 1) * 32767 * fade);
    pcm[2 * i + 1] = round(clamp(b[i], -1, 1) * 32767 * fade);
  }
  const bytes = new Uint8Array(pcm.buffer);
  let raw = '';
  for (let p = 0; p < bytes.length; p += 24576) raw += String.fromCharCode(...bytes.subarray(p, p + 24576));
  return btoa(raw);
}
