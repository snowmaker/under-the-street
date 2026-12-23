import { earthfall, suspended } from './falling-earth.js';
import { shot, poseCarrier, tracking } from './dig-shot.js';
import { breakout } from './breakout.js';
import { corner } from './corner.js';
import { filmLens } from './film-lens.js';
import { track, motorFleet, trafficPose, coachPosition } from './street-motion.js';
// One camera, one street, one cut. Projecting the entire cross-section
// together keeps the asphalt seam fixed to the street and the bucket.
import * as T from 'three';
import { Batch, group, v, PI, HALF, TAU, cos, sin, clamp, lerp, smoothstep, tint, rgb } from './geometry.js';
import { mkrng } from './simulation.js';
import { CAMS, applyCamera } from './cameras.js';
import { heroBlock } from './city.js';
import { railSection } from './hillside.js';
import { cableCar, tramSize } from './cablecar.js';
import { automobile } from './traffic.js';
import { hazeLights } from './illumination.js';
import { accessCover, cone } from './site.js';
import { vapor } from './steam.js';
import { cabin } from './crew.js';
import { excavator } from './rig.js';
import { fieldCrew } from './fieldcrew.js';
import { heroSection } from './hero-section.js';

const lid = 19.71,
  lidZ = 3.14;
const cameraSpec = CAMS.find((c) => c.name === 'split-hero');
function paving(root, M, grade) {
  const street = new Batch(),
    metal = new Batch(),
    shade = new Batch();
  const a = -2.183,
    b = 26;
  const cut = breakout(root, M, street);
  street.finish(root, M.road, false, true);
  railSection(root, M, grade, 1, a, 374, [track], false);
  accessCover(metal, lid, lidZ, 0.012, 1.86);
  for (let j of [1.47, 4.916, 11.17, 20.22, 26.45]) cone(metal, shade, 17.28, j, 0.097 * j, 0, 0.757);
  for (let j of [4.31, 9.93]) cone(metal, shade, j, -0.282, 0.19 * j, 0, 0.867);
  metal.finish(root, M.site, true, true);
  shade.finish(root, M.shade, false, false);
  return cut;
}
function cars(root, M, F, grade) {
  const routes = [];
  for (let i = 0; i < motorFleet.length; i++) {
    const [kind, color, x, z, front] = motorFleet[i];
    const car = group(root),
      lights = [];
    const part = automobile(kind, color, F, z > 90 ? 1 : 0);
    part.b.finish(car, M.vehicle, z < 70, true);
    part.light.finish(car, M.lamps, false, false);
    part.shade.finish(car, M.shade, false, false);
    const dy = kind === 'van' ? 3.44 : kind === 'hatch' ? 3.148 : 2.91;
    const reach = kind === 'van' ? 8.43 : kind === 'hatch' ? 6.78 : 7.737;
    for (const s of [-1, 1]) {
      lights.push({
        x: s * 2.137,
        y: dy - (front ? 1.14 : 0.444),
        z: front ? -reach - 0.417 : reach + 0.297,
        size: front ? 4.723 : 2.72,
        color: front ? 0xffe3b3 : 0xff3428,
        strength: front ? 1 : 0.857,
      });
    }
    const update = hazeLights(car, lights, F);
    routes.push((t) => {
      const { z: d, scale } = trafficPose(i, t);
      car.scale.setScalar(scale);
      const dy = (grade(d + 1) - grade(d - 1)) * 0.5;
      car.rotation.set((front ? -1 : 1) * Math.atan(dy), front ? 0 : PI, 0, 'YXZ');
      car.position.set(x, grade(d) + 0.024, d);
      update(t);
    });
  }
  return (t) => routes.forEach((fn) => fn(t));
}
function works(scene, M, F) {
  const root = group(scene);

  const worn = M.chrome.clone();
  worn.roughness = 0.453;
  worn.metalness = 0.228;
  worn.onBeforeCompile = M.chrome.onBeforeCompile;
  worn.customProgramCacheKey = M.chrome.customProgramCacheKey;
  const rig = excavator(root, null, { ...M, chrome: worn });
  // The operator's viewfinder is private to this camera rig.
  const cab = cabin(root, new T.PerspectiveCamera(), M);
  const me = fieldCrew(scene, M, 'flag');
  const sp = fieldCrew(scene, M, 'watch');
  const key = new T.SpotLight(0xffc583, 738, 39, 1.12, 0.74, 2);
  key.position.set(6.9, 10.813, -4.1);
  key.target.position.set(12.587, 0.54, 2.41);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.026;
  scene.add(key, key.target);
  const work = new T.PointLight(0xffd09a, 21.483, 7.146, 2.182);
  scene.add(work);
  const bounce = new T.PointLight(0xffc692, 38, 12.123, 2.24);
  bounce.position.set(15.27, 4.343, 3.037);
  scene.add(bounce);
  return (s) => {
    const t = s.t;
    const B = poseCarrier(root, rig, s);
    work.position.set(s.x + 0.643, s.y + 1.429, s.z - 1.393);
    work.intensity = 2.211 + 3.827 * smoothstep(-s.y, -0.813, 2.428);
    cab.update({ t, scene: { light: 'night' }, B }, { name: 'xray' });
    const ramp = (a, b) => smoothstep(t, a, b);
    const wave = ramp(0.51, 1.284) - ramp(1.62, 2.331) + 0.8 * (ramp(2.277, 2.727) - ramp(2.781, 3.259));
    const warn = ramp(8.034, 9.768) - ramp(11.852, 12.861);
    const stop = ramp(10.19, 10.482) - ramp(11.334, 11.892);
    const swivel = ramp(4.12, 5.68) - ramp(7.637, 8.719);
    me.update(t, 3.317, 0.015, 5.371, -1.494 - 0.298 * swivel, 0, 0.12 + 0.147 * warn - 0.177 * stop);
    me.flag(0.182 + wave * 1.312 + warn * 1.081 + stop * 0.641 + 0.049 * sin(t * 5.303));
    sp.update(t, 16.11, 0.018, 7.531, 0.689 - 0.218 * swivel, 0, 0.147 + 0.133 * warn + 0.079 * s.strike);
  };
}
export function heroStage(renderer, camera, M, surfaces, reflections) {
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(),
    ambient = new T.HemisphereLight();
  sun.target.position.set(26, 0, 32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 65, bottom: -65, near: 0.25, far: 165 });
  sun.shadow.normalBias = 0.027;
  sun.shadow.bias = -0.00026;
  scene.add(sun, sun.target, ambient);
  const block = heroBlock(scene, M, scene, sun, ambient);
  const { F, grade } = block;
  const ground = group(scene);
  const lower = heroSection(ground, M);
  const open = paving(ground, M, grade);
  const coach = cableCar(scene, M, F, { destination: 'HYDE' });
  const move = cars(scene, M, F, grade);
  const plant = works(scene, M, F);
  const spoil = earthfall(scene, M),
    mist = suspended(scene, M);
  const lightCorner = corner(scene, M, F);
  const steam = vapor(scene, lid, lidZ);
  const head = v();
  surfaces.light(F);
  const lens = renderer.isWebGLRenderer ? filmLens(renderer) : null;
  function render(t, w, h) {
    camera.near = 2.22;
    applyCamera(camera, tracking(t, cameraSpec));
    const z = coachPosition(t);
    coach.g.position.set(track, grade(z) + 0.079, z);
    coach.g.rotation.set(Math.atan((grade(z + 1) - grade(z - 1)) * 0.5), PI, 0, 'YXZ');
    coach.glow(t);
    head
      .set(0, 3.68, tramSize.tip + 0.487)
      .applyQuaternion(coach.g.quaternion)
      .add(coach.g.position);
    const s = shot(t);
    move(t);
    lightCorner(t);
    block.update(t);
    plant(s);
    open(s);
    spoil(s);
    mist(t);
    steam.update(t, 1 + 0.751 * s.strike + 0.196 * s.tap);
    lower(t, s);
    surfaces.time(t, head);
    const ref = reflections.draw(camera, ground, null, steam.g, F, t, false, true, scene);
    const stats = lens ? lens.render(scene, camera) : renderer.info.render;
    window.__mirrorTris = ref?.tris || 0;
    window.__tris = stats.triangles + window.__mirrorTris;
    window.__calls = stats.calls + (ref?.calls || 0);
  }
  return { render, scene, dispose: () => lens?.dispose() };
}
