import { rodeoStep } from './rodeo.js';
import { mkrng } from './random.js';
import { truckSide } from './staging.js';
import { scanLog } from './gpr.js';
import { rainPool, runoff } from './runoff.js';
import { prepareTools, groundStep, TANK, HV_RATE, HV_R } from './ground-tools.js';
import { valveOpening, pocket } from './valve.js';
import { coach } from './coaching.js';
import { mount, drive, switchDrive } from './pilot.js';
import { beginLesson, exercise, instructor, lessonPrompt, lessonStep } from './lesson.js';
import { keySet } from './controls.js';
import { throwSoil, struck, exposedByCut } from './worksite.js';
// Fixed-step excavator and ground in world space. The cutaway and vintage
// instruments read a separate output projection at 20 units per foot.
// The physics has no dependency on render frame rate or browser/DOM state.
import { landDrops } from './spoil.js';
import { CAPACITY, field, gradeReport } from './field.js';
import { JOBS, LEVELS3, SCENES, CARDS, TOOLNAMES } from './content.js';
export const DT = 1 / 60;
const W = 1000,
  H = 620,
  SURF = 150,
  PX = 20,
  CS = 5,
  GX = W / CS,
  GY = H / CS,
  R0 = SURF / CS;
const HARD = { asphalt: 7, fill: 2.2, rubble: 3.6, dune: 1.6, cove: 2.4, mud: 1.2, rock: 14 };
const PIV = { x: 262, y: SURF - 58 },
  L1 = 360,
  L2 = 340,
  BR = 14,
  CAP = CAPACITY;
const V_SCRAPE = 32,
  V_CRACK = 72,
  TIMESCALE = 2; // game minutes per real second
const fx = (f) => f * PX,
  fy = (d) => SURF + d * PX;
// ---------- utility types ----------
const UTYPES = {
  gas: {
    shape: 'circle',
    r: 0.45,
    col: '#f2c40f',
    c: 'G',
    d: [2.4, 4],
    fine: 50000,
    delay: 120,
    m: 'Gas leak. Crews clear the block',
  },
  water: {
    shape: 'circle',
    r: 0.55,
    col: '#2f7fe0',
    c: 'W',
    d: [2.8, 4.4],
    fine: 20000,
    delay: 60,
    flood: 1,
    m: 'Broken water main. Trench flooding',
  },
  electric: {
    shape: 'duct',
    w: 2,
    h: 1.4,
    col: '#e0312b',
    c: 'E',
    d: [2.4, 3.4],
    fine: 40000,
    delay: 90,
    m: 'Arc flash. Crew backs away from the duct',
  },
  fiber: {
    shape: 'circle',
    r: 0.35,
    col: '#f08a24',
    c: 'C',
    d: [1.8, 2.8],
    fine: 85000,
    delay: 15,
    m: 'Cut fiber. Downtown bank offline',
  },
  steam: {
    shape: 'circle',
    r: 0.65,
    col: '#d8d8d8',
    c: 'STM',
    d: [3, 4.2],
    fine: 40000,
    delay: 90,
    steam: 1,
    m: 'Steam leak. Crews clear the block',
  },
  awss: {
    shape: 'circle',
    r: 0.8,
    col: '#3a6fd0',
    c: 'HP',
    d: [3.4, 4.6],
    thick: 1,
    fine: 100000,
    delay: 150,
    flood: 1,
    m: 'Burst fire main. Trench flooding',
  },
  deadduct: {
    shape: 'circle',
    r: 0.32,
    col: '#8a6a50',
    c: null,
    d: [1.6, 2.6],
    fine: 0,
    delay: 10,
    m: 'Hit an unmarked, abandoned duct',
  },
  sewer: {
    shape: 'egg',
    w: 2.6,
    h: 3.4,
    col: '#9a5a40',
    c: 'S',
    d: [7.5, 9],
    fine: 15000,
    delay: 60,
    m: 'Cracked a brick sewer',
  },
};
const FINDS = {
  shallow: ['rail', 'granite'],
  fill: ['horseshoe', 'soda'],
  rubble: ['brick'],
  cove: ['champagne'],
};

function geom(o) {
  const cx = fx(o.x),
    cy = fy(o.d);
  if (o.find) return { t: 'circle', cx, cy, R: 7 };
  if (o.shape === 'circle') return { t: 'circle', cx, cy, R: Math.max(6, o.r * PX) };
  if (o.shape === 'duct') return { t: 'rect', cx, cy, hw: (o.w * PX) / 2, hh: (o.h * PX) / 2 };
  return { t: 'ell', cx, cy, a: (o.w * PX) / 2, b: (o.h * PX) / 2 };
}
function inside(o, x, y, m) {
  const q = o.G,
    dx = x - q.cx,
    dy = y - q.cy;
  if (q.t === 'circle') return Math.hypot(dx, dy) < q.R + m;
  if (q.t === 'rect') return Math.abs(dx) < q.hw + m && Math.abs(dy) < q.hh + m;
  return (dx / (q.a + m)) ** 2 + (dy / (q.b + m)) ** 2 < 1;
}
function top(o) {
  const q = o.G;
  return q.t === 'circle' ? q.cy - q.R : q.t === 'rect' ? q.cy - q.hh : q.cy - q.b;
}

export {
  W,
  H,
  SURF,
  PX,
  CS,
  GX,
  GY,
  R0,
  HARD,
  PIV,
  L1,
  L2,
  BR,
  CAP,
  TANK,
  HV_RATE,
  HV_R,
  V_SCRAPE,
  V_CRACK,
  TIMESCALE,
  fx,
  fy,
  mkrng,
  UTYPES,
  geom,
  inside,
  top,
};
// The prototype makes up to 80 placement attempts per line. Five mains in
// a narrow Night Shift box can exhaust that search. Preserve every playable
// seed and its random stream. Only repack an actual pipe intersection.
function separateIntersections(S) {
  if (!S.box) return;
  const pipes = S.objs.filter((o) => o.r && o.x > S.box.x1 && o.x < S.box.x2).sort((a, b) => a.x - b.x);
  const overlaps = pipes.some((a, k) =>
    pipes.slice(k + 1).some((b) => Math.hypot(b.x - a.x, b.d - a.d) < a.r + b.r),
  );
  if (!overlaps) return;
  const min = S.box.x1 + 1.6,
    max = S.box.x2 - 1.6;
  const stride = Math.min(2.801, (max - min) / (pipes.length - 1));
  let left = min;
  for (let k = 0; k < pipes.length; k++) {
    const o = pipes[k];
    const next = Math.max(left, Math.min(o.x, max - stride * (pipes.length - k - 1)));
    if (o.mark) o.mark.x = next + o.mark.off;
    else S.clues[0] += next - o.x; // one unpainted dead duct at most
    o.x = next;
    left = next + stride;
  }
}

// Dispatch may check which district a fresh seed would draw. Only the
// selected seed builds the grid. All draws use the original RNG order.
export const nightKeys = (n) => Object.keys(SCENES).filter((k) => n >= 3 || !SCENES[k].hard);
export function nightRoll(n, rng) {
  const spec = shiftSpec(n, rng);
  const keys = nightKeys(n);
  return { spec, scene: keys[Math.floor(rng() * keys.length)] };
}
function shiftSpec(n, rng) {
  const pool = ['gas', 'water', 'fiber', 'steam', 'awss', 'deadduct', 'electric'];
  const k = Math.min(5, 2 + Math.floor(n / 2));
  const pick = [];
  while (pick.length < k) {
    const t = pool[Math.floor(rng() * pool.length)];
    if (!pick.includes(t)) pick.push(t);
  }
  const width = Math.min(11.36, 8.34 + 0.75 * (k - 2) + 0.117 * Math.min(8, n));
  const grade = Math.min(42, Math.round(30.8 + n * 1.6)) / 10;
  return {
    kind: 'grade',
    box: [width, width + 0.84],
    grade,
    inBox: pick,
    out: pick.includes('electric') ? [] : ['electric'],
    err: Math.min(2.6, 1 + n * 0.3),
    finds: 2,
    // The bid includes the overhead of two surveys and a first
    // load. Time per cubic foot tightens as the crew builds a streak.
    par: 5 * Math.round((157 + width * 2.35 * grade * Math.max(4.59, 5.82 - 0.104 * n)) / 5),
    clockRate: 0.609,
    strata:
      n % 2
        ? [
            [0.6, 'asphalt'],
            [3.5, 'fill'],
            [7, 'rubble'],
            [99, 'cove'],
          ]
        : null,
  };
}

export function simulation(UT = {}) {
  let S = null,
    tool = 1,
    mouse = { x: 620, y: 90, down: false, inside: false },
    parts = [],
    scans = [],
    checkT = 0;
  let rng, fxRandom, storm;
  const R = (a, b) => a + rng() * (b - a);
  // ---------- level generation ----------
  function soilAt(depth) {
    for (const [to, k] of S.strata) if (depth < to) return k;
    return S.strata[S.strata.length - 1][1];
  }
  function load(i, opts = {}) {
    const base = JOBS[i];
    const shift = base.endless ? opts.shift || 1 : 0;
    const seed = (opts.seed ?? (Date.now() ^ (i * 7919)) + Math.floor(Math.random() * 4294967296)) >>> 0;
    rng = mkrng(seed);
    fxRandom = mkrng(seed ^ 0x1964d61e);
    storm = mkrng(seed ^ 0x3a19aa);
    const night = base.endless ? nightRoll(shift, rng) : null;
    const spec = night ? { ...base, ...night.spec } : base;
    const drawScene = night?.scene ?? base.scene;
    const scKey = Object.hasOwn(SCENES, opts.scene) ? opts.scene : drawScene;
    let scene = { ...SCENES[scKey], key: scKey };
    const hard = opts.rain === true ? 'rain' : opts.fog ? 'fog' : opts.hard || null;
    // The native Financial District / Hill forecast is rain unless deliberately cleared.
    if (scene.rain && (opts.rain === false || hard === 'fog')) {
      scene = {
        ...scene,
        rain: 0,
        wet: 0,
        hard: null,
        label: scene.label.split(' · ')[0] + ' · ' + (scene.light === 'day' ? 'dawn' : 'night'),
      };
    }
    if (scene.fogLook && (opts.rain === false || hard === 'rain') && hard !== 'fog') {
      scene = { ...scene, fogLook: 0, fog: 0.12, label: scene.label.split(' · ')[0] + ' · clear morning' };
    }
    if (hard === 'rain' && scene.hard !== 'rain')
      scene = {
        ...scene,
        rain: 1,
        wet: 0.75,
        hard: 'rain',
        label: scene.label.split(' · ')[0] + ' · heavy rain',
        sky: ['#2a323c', '#56606b'],
        light: scene.light === 'day' ? 'day' : scene.light,
        key: scKey + 'r',
      };
    if (hard === 'fog')
      scene = {
        ...scene,
        fog: 0.6,
        fogLook: 1,
        label: scene.label.split(' · ')[0] + ' · thick fog',
        sky: ['#aab6be', '#d6dde0'],
        key: scKey + 'f',
      };
    const strata = spec.strata ||
      scene.strata || [
        [0.6, 'asphalt'],
        [5, 'fill'],
        [10, 'rubble'],
        [99, 'dune'],
      ];
    S = {
      i,
      seed,
      scKey,
      t: 0,
      revision: 0,
      hitTime: -1,
      impact: null,
      progress: 0,
      spec,
      base,
      shift,
      strata,
      scene,
      rain: [],
      water: 0,
      pool: rainPool(),
      wakes: [],
      maxDugY: 0,
      watermarks: new Uint8Array(GX),
      stainRevision: 0,
      objs: [],
      caves: 0,
      clock: 0,
      fines: 0,
      cracks: 0,
      scrapes: 0,
      touches: 0,
      journal: [],
      done: null,
      msg: '',
      msgT: 0,
      nextFind: '',
      B: { x: 620, y: SURF - 60, vx: 0, vy: 0, load: 0 },
      wand: { x: 820, y: SURF - 20, flow: '', pumping: false },
      tank: 0,
      truckLoad: 0,
      started: false,
      xray: false,
      flood: 0,
      floodTo: 0,
      lastSpeed: 0,
      cool: {},
      near: {},
      box: null,
      overdig: 0,
      acc: 1,
      clues: [],
    };
    // work box
    if (spec.kind === 'grade') {
      const w = R(spec.box[0], spec.box[1]);
      if (base.id === 'grade') {
        const x = R(24.18, 29.18),
          z = R(1.32, 2.01);
        S.box = { x1: x - w / 2, x2: x + w / 2, z1: z, z2: z + R(1.82, 2.36), grade: spec.grade };
      } else {
        const x = base.endless
            ? truckSide(seed, shift) < 0
              ? 26.46 + R(-0.49, 0.49)
              : 24.77 + R(-0.2, 0.2)
            : 26.29 + R(-1.18, 1.18),
          z = R(0.99, 1.61);
        const x1 = x - w / 2;
        S.box = { x1, x2: x1 + w, z1: z, z2: z + R(1.94, 2.359), grade: spec.grade };
      }
    }
    // The bid follows the painted area. The largest wet jobs get
    // their extra pump time before anything below grade is known.
    if (base.id === 'trust') {
      const b = S.box;
      const par = 5 * Math.round((175 + 18 * (b.x2 - b.x1) * (b.z2 - b.z1)) / 5);
      S.spec = { ...spec, par };
    }
    // Give every utility a real width plus soil on either side.
    // The leftover clearances are random spacings, including at the
    // two ends. This keeps crowded shifts from snapping to a grid.
    const stations = new Map();
    if (base.endless) {
      const ids = spec.inBox;
      const widths = ids.map((id) => UTYPES[id].w || UTYPES[id].r * 2);
      const gap = 0.61;
      const free = S.box.x2 - S.box.x1 - 1.6 - (ids.length - 1) * gap - widths.reduce((n, v) => n + v, 0);
      const offset = ids.map(() => rng() * free).sort((a, b) => a - b);
      let start = S.box.x1 + 0.8;
      for (let i = 0; i < ids.length; i++) {
        stations.set(ids[i], start + widths[i] / 2 + offset[i]);
        start += widths[i] + gap;
      }
    }
    const xs = [];
    const okx = (x) => xs.every((v) => Math.abs(v - x) > 2.8);
    const addU = (type, inBox) => {
      const T = UTYPES[type];
      let x = inBox && stations.has(type) ? stations.get(type) : 20;
      if (!(inBox && stations.has(type)))
        for (let k = 0; k < 80; k++) {
          x =
            inBox && S.box
              ? R(S.box.x1 + 1.6, S.box.x2 - 1.6)
              : S.box
                ? rng() < 0.5
                  ? R(8, S.box.x1 - 2)
                  : R(S.box.x2 + 2, 46)
                : R(18, 40);
          if (okx(x) && (!S.target || Math.abs(x - S.target.mark.x) >= pocket.halfWidth + 1.21)) break;
        }
      if (spec.kind === 'lesson') x = R(18.4, 21.3);
      xs.push(x);
      let d = R(T.d[0], T.d[1]);
      if (inBox && S.box) {
        const half = T.r || (T.h || T.w) / 2;
        // Vary the cover as well as the station. The entire service
        // is above grade and still has packed soil over its crown.
        d = R(Math.min(T.d[0], S.box.grade - half - 0.89), Math.min(T.d[1], S.box.grade - half - 0.21));
      }
      const o = {
        id: type,
        card: type,
        shape: T.shape,
        r: T.r,
        w: T.w,
        h: T.h,
        col: T.col,
        thick: T.thick,
        steam: T.steam,
        x,
        d,
        strike: T,
      };
      if (T.c) {
        const off = (rng() * 2 - 1) * spec.err;
        o.mark = { x: x + off, c: T.c, off };
      } else S.clues.push(x + R(-0.4, 0.4));
      S.objs.push(o);
      return o;
    };
    if (spec.kind === 'expose') {
      const t = addU(spec.target, false);
      t.x = R(22.22, 30.52);
      t.d = pocket.depth + R(0.934, 1.075);
      xs[xs.length - 1] = t.x;
      if (t.mark) {
        const off = (rng() * 2 - 1) * spec.err;
        t.mark.x = t.x + off;
        t.mark.off = off;
      }
      S.target = t;
    }
    (spec.inBox || []).forEach((t) => addU(t, true));
    (spec.maybe || []).forEach((t) => {
      if (rng() < 0.6) addU(t, true);
    });
    (spec.out || []).forEach((t) => addU(t, false));
    // At least one painted crossing in the Financial District
    // deliberately falls beyond the 24-inch tolerance zone. Flip
    // direction if that would paint onto a curb.
    if (base.id === 'trust') {
      const lines = S.objs.filter((o) => o.mark && spec.inBox.includes(o.id));
      const t = lines[Math.floor(rng() * lines.length)];
      let off = (rng() < 0.5 ? -1 : 1) * R(2.079, 2.397);
      if (t.x + off < 17.2 || t.x + off > 36) off = -off;
      t.mark.x = t.x + off;
      t.mark.off = off;
    }
    separateIntersections(S);
    // The section projects along Z. A relic must have its own
    // silhouette, and a clear route to the surface for the lance.
    const objects = mkrng(seed ^ 0x17361a);
    const space = (x, d) =>
      S.objs.every((o) => {
        const dx = Math.abs(x - o.x);
        if (o.find) return Math.hypot(dx, d - o.d) > 0.91;
        const r = o.r || o.w * 0.5;
        if (dx > r + 0.426) return true;
        if (!o.r) return d < o.d - o.h * 0.5 - 0.427;
        return (dx > r + 0.197 || d < o.d) && Math.hypot(dx, d - o.d) > o.r + 0.427;
      });
    for (let k = 0; k < (spec.finds || 0); k++) {
      let d = R(S.target ? pocket.depth + 0.27 : 0.9, S.box ? S.box.grade - 0.4 : 4.5);
      const choose = rng();
      const lo = S.box ? S.box.x1 + 0.38 : 18,
        hi = S.box ? S.box.x2 - 0.38 : 38;
      let x = S.box ? R(S.box.x1 + 0.6, S.box.x2 - 0.6) : R(18, 38);
      for (let i = 0; !space(x, d) && i < 200; i++) {
        x = lo + objects() * (hi - lo);
        if (i >= 36) d = 0.821 + objects() * (Math.min(S.box?.grade ?? 3, 2.55) - 1.26);
      }
      const lay = d < 1.4 ? 'shallow' : soilAtDepth(strata, d);
      const list = FINDS[lay] || FINDS.fill;
      const card = list[Math.floor(choose * list.length)];
      S.objs.push({ id: 'f' + k, card, find: 1, x, d, z: S.box ? R(S.box.z1, S.box.z2) : R(-2, 4) });
    }
    S.objs.forEach((o) => (o.G = geom(o)));
    S.field = field(S.box, S.objs);
    if (S.target) {
      valveOpening(S.field, S.target.mark);
      S.revision = S.field.revision;
      S.maxDugY = SURF - PX * S.field.deepest;
    }
    S.grade = gradeReport(S.field);
    S.acc = S.box ? S.grade.accuracy : 1;
    S.ready = false;
    S.finalLoad = false;
    mount(S, opts);
    prepareTools(S);
    if (spec.kind === 'lesson') beginLesson(S, rng);
    else coach(S, 1);
    Object.assign(mouse, { x: S.B.x, y: S.B.y, down: false, inside: false });
    checkT = 0;
    parts = [];
    scans = [];
    tool = 1;
    UT.onTool && UT.onTool(1);
    UT.onLoad && UT.onLoad(S);
    return S;
  }
  function soilAtDepth(strata, d) {
    for (const [to, k] of strata) if (d < to) return k;
    return 'fill';
  }
  function say(m, t = 3.5) {
    if (!S) return;
    S.msg = m;
    S.msgT = t;
  }
  function addJournal(o, how) {
    if (S.journal.some((j) => j.card === o.card)) return;
    const j = { card: o.card, how };
    S.journal.push(j);
    UT.onJournal && UT.onJournal(S, j);
  }
  function expose(o, how) {
    if (o.exposed) return;
    o.exposed = true;
    addJournal(o, how);
    let m = `Uncovered: ${CARDS[o.card].t}.`;
    if (!o.mark && !o.find) m += " It wasn't painted!";
    else if (o.mark) {
      const off = o.x - o.mark.x;
      const dist = Math.abs(off) * 12;
      const inches = dist > 24 && dist < 24.5 ? 'over 24' : Math.round(dist);
      m +=
        dist < 0.5
          ? ' Right on the paint.'
          : ' ' +
            inches +
            ' in ' +
            (off < 0 ? 'left' : 'right') +
            ' of paint' +
            (dist > 24 ? ', outside the 24-inch zone.' : '.');
    }
    // Opening a collar can reveal a second line in this same tick. Record it
    // immediately, then let the operator read the contact speed and penalty.
    if (S.impact && S.t - S.hitTime < 2.1) {
      if (o.id !== S.impact.id) S.nextFind = m;
    } else {
      S.nextFind = '';
      say(m, 4);
    }
  }
  const hooks = {
    contact(hit) {
      struck(S, hit, UT, expose, say);
    },
    soil(p, taken) {
      throwSoil(S, p, taken, fxRandom, parts);
    },
  };
  function waterY() {
    return S.maxDugY - S.water;
  }
  function dumpTank() {
    if (!S || S.done || !S.started || !S.spec.tools.includes(2) || S.tank <= 0) return;
    S.tank = 0;
    S.wand.dumps++;
    S.drive.emptyAt = S.t;
    S.clock += 15;
    UT.onEffect?.('release', S);
    say('Tank dumped (+15 min).', 2);
  }
  function scan(px) {
    if (!S || S.done || !S.started || !S.spec.tools.includes(3)) return;
    S.clock += 5;
    const n = scanLog(S, px);
    scans.push({ x: px, t: 0 });
    if (scans.length > 6) scans.shift();
    UT.onEffect?.('scan', S);
    if (n === 0) say('No returns here.', 1.52);
  }
  function check() {
    if (S.done) return;
    if (S.spec.kind === 'expose') {
      if (S.target.touched) {
        S.progress = 1;
        finish();
      }
      return;
    }
    if (S.spec.kind !== 'grade') return;
    const grade = (S.grade = gradeReport(S.field));
    S.progress = grade.coverage;
    S.acc = grade.accuracy;
    S.overdig = grade.overdig;
    S.ready = S.progress >= 0.85;
    if (S.acc >= 0.95 || (S.finalLoad && S.ready)) finishCut();
    else if (S.finalLoad) {
      // A spill or a cave-in can refill the box.
      S.finalLoad = false;
      S.finalSpill = null;
    }
  }
  function finishCut() {
    // An empty excavator (e.g. a hydrovac finish) has nothing left to haul.
    // Match the smallest pour in spoil.js, including partial scoops.
    const empty = S.B.load < 1e-10;
    const settled = S.flight < 1e-10;
    if (!S.finalLoad && empty && settled) return finish();
    S.finalLoad = true;
    if (!empty) {
      S.finalSpill = null;
      return;
    }
    // Remember the center of the last pour until it lands. The
    // bucket may have swung away and the earliest clods may have
    // disappeared by then. Just clipping a rail is still a miss.
    if (S.finalDrop?.time !== S.lastTip) {
      const pour = S.drops.filter((d) => d.time === S.lastTip);
      S.finalDrop = pour[Math.floor(pour.length / 2)];
    }
    if (!settled) return;
    const d = S.finalDrop;
    if (d?.truck && d.done) return finish();
    if (d && !S.finalSpill)
      S.finalSpill = { x: d.x + d.vx * (d.land - d.time), z: d.z + d.vz * (d.land - d.time) };
  }
  function submit() {
    if (!S?.box || S.done || S.finalLoad || !S.started) return false;
    if (!S.ready) {
      say('Clear 85% of the box to finish.', 2.4);
      return false;
    }
    finishCut();
    coach(S, tool);
    return true;
  }
  function finish() {
    S.finalLoad = false;
    const par = S.spec.par;
    S.late = S.clock > par;
    let st = 3;
    if (S.cracks) st--;
    if (S.late || S.acc < 0.95 || S.scrapes >= 2) st--;
    if (S.caves) st--;
    S.stars = Math.max(1, st);
    S.done = { ok: true };
    S.xray = false;
    S.finishedAt = S.t;
    if (S.msgT <= 0 || S.t - S.hitTime > 1.5) say('Done. Backfill, plate, next.', 3);
    UT.onEnd && UT.onEnd(S);
  }
  function setTool(n) {
    if (S && !S.spec.tools.includes(n)) {
      const k = LEVELS3.findIndex((l) => l.tools.includes(n));
      say(S.rodeo ? '🔒 Use the excavator in Rodeo.' : `🔒 ${TOOLNAMES[n]} unlocks in level ${k + 1}.`, 2.5);
      return;
    }
    if (!S || S.done || tool === n) return;
    if (n === 2 && !S.wand.moved) {
      const p = S.tip,
        b = S.box;
      if (p.x > b.x1 - 0.4 && p.x < b.x2 + 0.4 && p.z > b.z1 - 0.48 && p.z < b.z2 + 0.48) {
        S.wand.aim.x = p.x;
        S.wand.aim.z = p.z;
      }
      S.wand.moved = true;
    }
    switchDrive(S, S.pilot, S.pattern);
    S.wand.pumping = false;
    S.wand.flow = '';
    if (S.cart) S.cart.trigger = false;
    tool = n;
    coach(S, tool);
    UT.onTool && UT.onTool(n);
  }
  function tick() {
    if (!S || !S.started) return;
    const old = S.tip;
    S.t += DT;
    S.msgT = Math.max(0, S.msgT - DT);
    if (S.nextFind && !S.msgT && !S.done) {
      say(S.nextFind, 4);
      S.nextFind = '';
    }
    S.shake = Math.max(0, (S.shake || 0) - DT);
    if (!S.done) {
      S.clock += DT * (S.spec.clockRate ?? TIMESCALE);
      S.wand.pumping = false;
      if (tool !== 2) S.wand.flow = '';
      if (tool === 1) {
        const guide = S.lesson ? { ...hooks, ...instructor(S, exercise(S)) } : hooks;
        drive(S, DT, UT, guide);
      } else {
        S.B.vx *= 0.85;
        S.B.vy *= 0.85;
        S.lastSpeed = S.speed = 0;
        groundStep(S, tool, DT, scan, say);
        mouse.down = S.wand.pumping;
        mouse.inside = true;
        mouse.x = tool === 2 ? S.wand.x : S.cart.x * PX;
        mouse.y = tool === 2 ? S.wand.y : SURF;
      }
    }
    landDrops(S, UT);
    if (S.scene.rain) runoff(S, DT, old, UT, say, storm, parts);
    if (S.revision !== S.field.revision) {
      exposedByCut(S, tool === 2 ? 'wand' : 'teeth', expose);
      S.revision = S.field.revision;
      if (!S.scene.rain) S.maxDugY = SURF - PX * S.field.deepest;
    }
    if (S.rodeo) rodeoStep(S, old, DT, UT, say);
    else if (!S.done && S.lesson) {
      if (lessonStep(S, UT)) finish();
    } else if (!S.done) check();
    if (!S.lesson) coach(S, tool, true);
    if (S.floodTo) {
      S.flood ||= H;
      S.flood += (S.floodTo - S.flood) * DT * 0.6;
    }
    for (const p of parts) {
      p.l -= DT;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      p.z += p.vz * DT;
      p.vy -= 32.174 * DT;
    }
    if (parts.length) parts = parts.filter((p) => p.l > 0);
    for (const s of scans) s.t += DT;
    scans = scans.filter((s) => s.t < 7);
  }
  function start() {
    if (S) S.started = true;
  }
  function xray() {
    if (S && S.done) S.xray = !S.xray;
    else say('🔒 Finish the shift to unlock X-ray.', 2.5);
    return S?.xray;
  }
  function input(cmd) {
    if (cmd == null) return;
    if (cmd.pilot || cmd.pattern) {
      if (!S.started) mount(S, { pilot: cmd.pilot ?? S.pilot, pattern: cmd.pattern ?? S.pattern });
      else switchDrive(S, cmd.pilot, cmd.pattern);
      if (S.lesson && !S.done) lessonPrompt(S);
      else if (!S.lesson) coach(S, tool);
    }
    if (cmd.tool && cmd.tool !== tool) setTool(cmd.tool);
    if (typeof cmd === 'string' || cmd.keys != null) S.drive.keys = keySet(cmd.keys ?? cmd);

    if (cmd.dump) dumpTank();
    if (cmd.submit) submit();
    if (cmd.x != null) mouse.x = cmd.x;
    if (cmd.y != null) mouse.y = cmd.y;
    if (cmd.ft != null) mouse.x = fx(cmd.ft);
    if (cmd.depth != null) mouse.y = fy(cmd.depth);
    if (cmd.down != null) mouse.down = !!cmd.down;
    mouse.inside = cmd.inside ?? true;
    if (cmd.scan && tool === 3) scan(mouse.x);
  }
  function simulate(sec, inputs, cb) {
    const frames = Math.round(sec / DT);
    const list = Array.isArray(inputs) ? inputs : null;
    let index = 0;
    for (let i = 0; i < frames; i++) {
      const time = i * DT;
      if (typeof inputs === 'function') input(inputs(time, S, i));
      else if (list) {
        while (index < list.length && (list[index].at ?? list[index].t ?? 0) <= time + 1e-6)
          input(list[index++]);
      } else if (i === 0) input(inputs);
      tick();
      if (cb?.(S, time + DT, i) === false) break;
    }
    return S;
  }
  return {
    load,
    start,
    submit,
    tick,
    simulate,
    input,
    say,
    setTool,
    scan,
    xray,
    dumpTank,
    waterY,
    soilAt,
    mouse,
    get state() {
      return S;
    },
    get tool() {
      return tool;
    },
    get scans() {
      return scans;
    },
    get particles() {
      return parts;
    },
  };
}
