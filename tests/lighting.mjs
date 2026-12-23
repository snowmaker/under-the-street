import assert from 'node:assert/strict';
import * as T from 'three';
import { taskLights, hazeLights } from '../src/illumination.js';
import { forecast } from '../src/daylight.js';
import { simulation } from '../src/simulation.js';
import { v } from '../src/geometry.js';
import { lanterns, marketArt } from '../src/market.js';
import { streetProfile } from '../src/city.js';
import { projection } from './cameras.mjs';
const game = simulation(),
  g = new T.Scene(),
  S = game.load(2, { seed: 779 }),
  F = forecast(S);
F.hv = true;
const metal = new T.MeshStandardMaterial(),
  lamps = new T.MeshBasicMaterial();
const fixtures = [];
lanterns(g, { site: metal, lamps }, F, streetProfile(S.scKey), -1, fixtures);
const tick = hazeLights(g, fixtures, F);
taskLights(g, F);
tick(7);
const flood = g.children.find((o) => o.isSpotLight);
assert.ok(flood);
const axis = flood.target.position.clone().sub(flood.position).normalize();
const floorPoint = v();
let worst = Infinity,
  best = 0,
  widest = 0;
for (let i = 0; i <= 44; i++)
  for (let y of [0, -2, -5]) {
    floorPoint.set(18 + i / 2, y, 0);
    const d = floorPoint.distanceTo(flood.position),
      a = floorPoint.clone().sub(flood.position).angleTo(axis);
    const spot = T.MathUtils.smoothstep(
      Math.cos(a),
      Math.cos(flood.angle),
      Math.cos(flood.angle * (1 - flood.penumbra)),
    );
    const power = (flood.intensity * spot * Math.max(0, 1 - (d / flood.distance) ** 4) ** 2) / (d * d);
    worst = Math.min(worst, power);
    best = Math.max(best, power);
    widest = Math.max(a, widest);
    assert.ok(a < flood.angle && power > 0);
  }
let count = 0;
for (const key of ['operator', 'cab', 'street', 'deep']) {
  const p = projection(key, 1280, 800);
  const lights = fixtures.filter((l) => {
    const { x, y } = p(l.x, l.y, l.z * (key === 'deep' ? -1 : 1));
    return x > 0 && x < 1280 && y > 0 && y < 800;
  });
  count += lights.length;
  assert.ok(lights.length >= 25, key + ' misses fixtures');
}
let painted = 0;
global.Path2D = class {
  constructor(d) {
    assert.ok(d?.startsWith('M') && d.length > 12);
    painted++;
  }
};
const ctx = new Proxy({}, { get: (o, k) => o[k] || (() => {}) });
marketArt((idx, w, h, paint) => paint(ctx, w * 256, h * 256));
assert.equal(painted, 16);
console.log(
  fixtures.length,
  'lanterns,',
  count,
  'visible across four views and',
  painted,
  'hand-drawn glyphs. Job reaches',
  widest.toFixed(2),
  'radians of',
  flood.angle,
  'light cone. Range',
  worst.toFixed(2),
  'to',
  best.toFixed(2),
);
