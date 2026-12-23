import { excavation, pavementTime, touchTime } from './dig-shot.js';
import { gallery } from './gallery.js';
import * as T from 'three';
import { Batch, v, PI, TAU, HALF, sin, cos, tint, group, rgb } from './geometry.js';
import { mkrng } from './simulation.js';
import { strataFace, INK } from './geology.js';
import { servicePaint } from './xray.js';
import { wreck } from './wreck.js';
import { undergroundWater } from './underground-water.js';

export function heroSection(parent, M) {
  const r = mkrng(401);
  const opening = {
    id: 'gallery',
    x: 26,
    d: 4.91,
    hw: 34.76,
    hh: 4.288,
    rad: 0.63,
    color: 0x6e4321,
    recess: 48,
  };
  const cistern = {
    id: 'cistern',
    x: 24.38,
    d: 5.177,
    hw: 4.55,
    hh: 4.64,
    rad: 2.422,
    color: INK.cistern,
    arch: true,
  };
  const sewer = {
    id: 'sewer',
    maxWidth: 3.258,
    x: 16.28,
    d: 6.031,
    hw: 4.21,
    hh: 3.19,
    rad: 1.31,
    color: INK.sewer,
    arch: true,
  };
  const vessel = {
    id: 'ship',
    x: 26.371,
    d: 15.316,
    hw: 14.62,
    hh: 4.581,
    rad: 3.38,
    color: INK.ship,
    sx: 1.096,
    hull: true,
  };
  const soil = [
    { from: 0, to: 0.515, k: 'asphalt' },
    { from: 0.515, to: 6.21, k: 'rubble' },
    { from: 6.21, to: 10.236, k: 'cove' },
    { from: 10.236, to: 99, k: 'mud' },
  ];
  const data = { excavation, back: 49.82, soil, pockets: [opening, vessel], profile: new Float32Array(200) };
  strataFace(parent, { seed: 706 }, M, data);
  data.pockets.push(cistern, sewer);
  const metal = new Batch(),
    light = new Batch(),
    glow = new Batch();
  const waterUpdate = undergroundWater(parent, M, data, metal, light, glow, r);
  const lightHull = wreck(parent, M, metal, glow, vessel, r);
  const lit = gallery(parent, M);
  metal.finish(parent, servicePaint(M), false, false);
  light.finish(parent, M.lamps, false, false);
  const bloom = new T.MeshBasicMaterial({
    vertexColors: true,
    map: M.shade.map,
    transparent: true,
    opacity: 0.093,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  glow.finish(parent, bloom, false, false);
  return (t, s) => {
    const strike = t - pavementTime - 0.313,
      signal = t - touchTime;
    waterUpdate(t, signal > 0.641 ? signal - 0.641 : strike > 0 ? strike : -10);
    lightHull(signal > 0 ? signal : -10);
    lit(t, s);
  };
}
