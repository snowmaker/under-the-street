import { contactClass } from './machine.js';
import { AREA, BUCKET, cellX, cellZ, crown, CELL, row, column, NX, setHeight, spread } from './field.js';
import { CARDS } from './content.js';
const { max, min, abs, hypot, atan2 } = Math;
export function throwSoil(S, p, amount, random, parts) {
  const stone = p.y > -0.48;
  const speed = stone ? 1.07 : 0.81;
  if (parts.length > 144) return;
  const n = min(7, Math.floor(amount * 83 + random()));
  for (let j = 0; j < n; j++) {
    const r = random() * 2 - 1;
    const size = 0.029 + random() ** 2 * (stone ? 0.115 : 0.076);
    const a = stone ? (random() > 0.43 ? 0x393837 : 0x625950) : random() > 0.46 ? 0xa97d55 : 0x73543c;
    parts.push({
      x: p.x + p.sideX * r * 1.23,
      y: p.y + 0.049,
      z: p.z + p.sideZ * r * 1.23,
      vx: r * speed * (2.44 + random() * 2.8),
      vy: 1.26 + random() * 5.11 * speed,
      vz: (random() - 0.5) * 6.31 * speed,
      l: 0.29 + random() * 0.277,
      c: a,
      size,
      aspect: stone ? 0.56 : 0.81,
    });
  }
}
// A locate is made from the cut surface, never from a nearby hidden pipe.
// The tiny broken collar models the grains pushed aside on first contact.
// All of that soil is moved to the edge, not credited as a second scoop.
function openCollar(S, o, point) {
  const f = S.field;
  const half = o.r || o.w * 0.5;
  const starter = o === S.target;
  const reach = starter ? 1.72 : 0.564;
  let loose = 0;
  for (let r = row(point.z - reach); r <= row(point.z + reach); r++) {
    for (let c = column(o.x - half - 0.065); c <= column(o.x + half + 0.065); c++) {
      const i = r * NX + c;
      const x = cellX(i),
        z = cellZ(i);
      if (starter && !f.cut[i]) continue;
      const d = starter
        ? hypot((z - point.z) * 0.335, (x - o.x) * 0.64)
        : hypot(z - point.z, (x - point.x) * 0.84);
      if (d > 0.59) continue;
      const top = crown(o, x);
      if (!Number.isFinite(top)) continue;
      const y = top - (starter ? 0.29 : 0.186) + 0.099 * d;
      if (f.h[i] > y) loose += setHeight(f, i, y, BUCKET);
    }
  }
  if (starter && loose > 0) {
    for (const side of [-1, 1]) spread(f, o.x + side * 1.78, point.z - 0.12, loose / 2);
  } else if (loose > 0) spread(f, point.x, point.z - 1.98, loose);
}
export function struck(S, hit, effects, expose, say) {
  const { o, x, y, z, speed, part } = hit;
  const type = contactClass(S.drive, speed);
  S.hitTime = S.t;
  S.impact = { type, speed, id: o.id, x, y, z, part };
  o.touched = true;
  o.touchType = type;
  if (!o.exposed) openCollar(S, o, hit);
  if (type !== 'touch' && !o.hit) o.scar = { angle: o.r ? atan2(x - o.x, y + o.d) : 0, time: S.t, speed, z };
  effects.onContact?.(type, o, speed);
  const info = speed.toFixed(1) + ' ft/s';
  const name = CARDS[o.card]?.t || o.id;
  const T = o.strike;
  if (type === 'crack' && !o.hit) {
    o.hit = true;
    S.cracks++;
    S.fines += T.fine;
    S.clock += T.delay;
    if (T.flood) S.floodTo = max(S.floodTo, 150 + (o.d - (o.r || o.h * 0.5) - 0.47) * 20);
    expose(o, 'struck');
    const cost = T.fine ? ' · −$' + T.fine.toLocaleString('en-US') : '';
    say(T.m + ' · ' + info + ' · +' + T.delay + '\u00a0min' + cost, 6);
    S.shake = 0.56;
  } else if (type === 'scrape' && !o.hit) {
    S.scrapes++;
    S.fines += 1000;
    expose(o, 'daylighted');
    say('Scraped ' + name + ' at ' + info + ' · −$1,000', 4);
    S.shake = 0.176;
  } else if (type === 'touch') {
    S.touches++;
    expose(o, 'daylighted');
    say('Gentle touch · ' + info + ' · ' + name, 3.6);
  }
  if (type !== 'touch') S.drive.mistake = 4;
}
export function exposedByCut(S, how, expose) {
  const f = S.field;
  for (const o of S.objs) {
    if (o.exposed) continue;
    for (const i of f.changed) {
      const x = cellX(i),
        z = cellZ(i),
        y = f.h[i];
      if (y >= 0) continue;
      if (o.find) {
        if (abs(x - o.x) > 0.243 || abs(z - o.z) > 0.48 || y > -o.d + 0.12) continue;
        o.rest = { x, y, z };
        o.found = 1;
        expose(o, 'intact');
      } else {
        const top = crown(o, x);
        if (top < y - 0.04) continue;
        // The jet erodes the exposed collar at the normal pumping
        // rate. Only the steel blade displaces soil onto the shoulder.
        if (how !== 'wand') openCollar(S, o, { x, y, z });
        o.method = how;
        expose(o, 'daylighted');
      }
      break;
    }
  }
}
