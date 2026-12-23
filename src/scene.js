import { siteCamera, groundCamera } from './pilot-camera.js';
import { shadowCache } from './shadows.js';
import { revealFrame, revealSeconds } from './uncover.js';
import { previewCamera } from './briefing-camera.js';
import { heroStage } from './hero.js';
import { impacts, recoil } from './impact.js';
import { sectionLift, tallScreen } from './inspect.js';
import { floodSurface } from './floodwater.js';
import { puddles } from './reflections.js';
import { scanner, scanStation } from './radar.js';
import { hydrovac } from './hydrovac.js';
import { finishes } from './finishes.js';
import { city } from './city.js';
import * as T from 'three';
import { Batch, group, mesh, disposeTree, v, clamp, HALF } from './geometry.js';
import { aggregate, radial } from './paint.js';
import { dumpTruck } from './truck.js';
import { makeSection } from './xray.js';
import { cabin } from './crew.js';
import { debris } from './debris.js';
import { trench } from './trench.js';
import { excavator, dipperLight } from './rig.js';
import { PX, SURF } from './simulation.js';

import { CAMS, applyCamera } from './cameras.js';
export { CAMS };
function materials(asphalt, dirt) {
  const standard = (props) => new T.MeshStandardMaterial({ vertexColors: true, ...props });
  return {
    fabric: standard({ roughness: 0.95, side: T.DoubleSide }),
    solid: standard({ roughness: 0.82 }),
    earthDetail: standard({ roughness: 1 }),
    chips: new T.MeshStandardMaterial({ roughness: 0.91 }),
    metal: standard({ roughness: 0.46, metalness: 0.17 }),
    vehicle: standard({ roughness: 0.35, metalness: 0.19, side: T.DoubleSide }),
    site: standard({ roughness: 0.72, side: T.DoubleSide }),
    brick: standard({ roughness: 0.689 }),
    chrome: standard({ roughness: 0.24, metalness: 0.44 }),
    road: standard({ ...asphalt, normalScale: new T.Vector2(0.56, 0.56), roughness: 0.86 }),
    earth: standard({ ...dirt, side: T.DoubleSide, normalScale: new T.Vector2(1.17, 1.17) }),
    shade: new T.MeshBasicMaterial({
      color: 0x130f0c,
      map: radial(),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
    lamps: new T.MeshBasicMaterial({ vertexColors: true }),
  };
}
export function createScene(canvas, game) {
  const options = {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  };
  const context = canvas.getContext('webgl2', options);
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, ...options });
  const asphalt = aggregate(714),
    dirt = aggregate(984, true);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const camera = new T.PerspectiveCamera(56, 1, 0.08, 600);
  const scene = new T.Scene();
  const invalidateShadows = shadowCache(scene);
  const M = materials(asphalt, dirt),
    keep = new Set([...Object.values(M), M.shade.map, ...Object.values(asphalt), ...Object.values(dirt)]);
  const reflections = puddles(renderer, scene, M);
  const pool = floodSurface(game, asphalt.normalMap, reflections.uniforms, dirt.map);
  M.water = pool.material;
  keep.add(M.water);
  const surfaces = finishes(M, reflections.uniforms);
  const ray = new T.Raycaster(),
    plane = new T.Plane(v(0, 0, 1), 0);
  const p = new T.Vector3(),
    hit = new T.Vector3();
  const sun = new T.DirectionalLight(0xffe1b5, 2.18),
    ambient = new T.HemisphereLight(0xe5f1ff, 0xffd3b4, 1.48);
  sun.castShadow = true;
  sun.position.set(-3, 27, -16);
  sun.target.position.set(26, 0, 2);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -39, right: 39, top: 42, bottom: -42, near: 0.8, far: 122 });
  sun.shadow.bias = -0.00016;
  sun.shadow.normalBias = 0.028;
  scene.add(sun, sun.target, ambient, camera);
  const cab = cabin(scene, camera, M, true);
  const light = dipperLight(scene);
  let district,
    districtKey,
    film,
    opened = false,
    revealStart = null;
  let panelEdge = 0,
    panelOffset = 0,
    w = 1,
    h = 1,
    root,
    preset = CAMS[0],
    ground,
    rig,
    truck,
    particles,
    damage,
    section,
    vac,
    gpr,
    tip = v();
  function setCam(cam = preset) {
    preset = typeof cam === 'string' ? (CAMS.find((c) => c.name === cam) ?? CAMS[0]) : cam;
    if (film && preset.name !== 'split-hero') {
      film.dispose();
      disposeTree(film.scene, keep);
      film = null;
      camera.near = 0.08;
      surfaces.light(district.F);
    }
    revealStart = null;
    frameView(preset);
  }
  function uncover(live = false) {
    if (opened || !game.state.done || !['xray', 'deep'].includes(preset.name)) return;
    opened = true;
    if (!reduce?.matches) revealStart = { live, seconds: game.state.t, now: null };
  }
  function frameView(pose) {
    applyCamera(camera, pose, h);
    if (tallScreen(w, h) && ['xray', 'deep'].includes(preset.name)) {
      const downtown = ['fidi', 'chinatown'].includes(game.state.scKey);
      camera.projectionMatrix.elements[9] -= sectionLift(w, h, preset.name, downtown);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    // Give a work order on the left a view of the actual street on the
    // right. This is a lens shift, so it never orbits the player or leaks
    // the location of anything below the cut.
    if (panelOffset && !['xray', 'deep', 'split-hero'].includes(preset.name)) {
      const S = game.state;
      previewCamera(camera, preset, S, w, panelEdge);
    }
  }
  function setPanel(width) {
    const next = w >= 820 && w - width > 380 ? Math.min(0.242, (width * 0.49) / w) : 0;
    if (next !== panelOffset || panelEdge !== width) {
      panelEdge = width;
      panelOffset = next;
      setCam();
    }
  }
  function resize(width, height) {
    w = width;
    h = height;
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    setCam();
  }
  function load() {
    invalidateShadows();
    if (root) disposeTree(root, keep);
    section = null;
    root = group(scene);
    opened = false;
    revealStart = null;
    const S = game.state;
    const key = [
      S.scKey,
      S.scene.light,
      S.scene.rain,
      S.scene.fogLook,
      S.scene.hard,
      S.spec.tools.includes(2),
    ].join('-');
    if (districtKey !== key) {
      if (district) disposeTree(district.g, keep);
      district = city(scene, S, M, scene, sun, ambient);
      districtKey = key;
      surfaces.light(district.F);
    } else district.restage(S.seed, S);
    ground = trench(root, game, M);
    damage = impacts(ground.g, game, M, reduce?.matches);
    rig = excavator(root, game, M);
    truck = dumpTruck(root, game, M);
    vac = S.spec.tools.includes(2) ? hydrovac(root, game, M) : null;
    gpr = S.spec.tools.includes(3) ? scanner(root, game, M) : null;
    particles = debris(root, game, M);
    return S;
  }
  function screen(x, y, z = 0) {
    p.set(x, y, z).project(camera);
    return { x: (p.x + 1) * w * 0.5, y: (1 - p.y) * h * 0.5, z: p.z };
  }
  function aim(x, y) {
    ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, camera);
    if (!ray.ray.intersectPlane(plane, hit)) return {};
    if (game.tool === 3 && Math.abs(ray.ray.direction.z) > 1e-6)
      return { x: scanStation(ray.ray) * PX, y: SURF };
    // The bed sits farther away than the work plane. Remap the full bed
    // and its swing corridor so it remains reachable at every aspect ratio.
    const a = screen(game.state.truck.x, 5.8, game.state.truck.z);
    const left = screen(16.5, 0, 0);
    if (game.tool === 1 && x < Math.max(w * 0.135, a.x + w * 0.074) && x < left.x && y < h * 0.88)
      return { x: 113, y: 72 };
    return { x: clamp(hit.x * PX, 30, 970), y: clamp(SURF - hit.y * PX, 4, 600) };
  }
  function draw() {
    const S = game.state;
    if (preset.name === 'split-hero') {
      film ??= heroStage(renderer, camera, M, surfaces, reflections);
      film.render(preset.time ?? S.t, w, h);
      return;
    }
    const xray = ['xray', 'deep'].includes(preset.name);
    if (xray && !section) section = makeSection(root, game, M);
    let frontier;
    if (revealStart != null) {
      // Physics caps the number of steps after a stall. The opening is
      // cosmetic. Start after the first geometry build, then let a slow
      // renderer catch up to the sound without skipping any game inputs.
      revealStart.now ??= performance.now();
      const elapsed = revealStart.live
        ? (performance.now() - revealStart.now) * 0.001
        : S.t - revealStart.seconds;
      if (elapsed >= revealSeconds - 1e-6 || reduce?.matches) setCam();
      else {
        const { pose, depth } = revealFrame(elapsed, preset);
        frameView(pose);
        frontier = depth;
      }
    }
    const pilot = S.arm && !panelOffset && !xray && (game.tool === 1 || S.done);
    const onFoot =
      S.arm &&
      !panelOffset &&
      !xray &&
      !S.done &&
      game.tool !== 1 &&
      ['cab', 'chase', 'peek', 'wand', 'grade'].includes(preset.name);
    if (onFoot) groundCamera(camera, S, preset.name, game.tool, w);
    if (pilot) siteCamera(camera, S, preset.name, w, h);
    if (section) section.g.visible = xray;
    const lamp = district.update(
      S.t,
      xray,
      preset.name,
      w,
      h,
      S.scene.start + S.clock,
      reduce?.matches,
      camera,
    );
    surfaces.time(S.t, lamp);
    ground.g.visible = !xray;
    if (vac) vac.g.visible = !xray;
    if (gpr) {
      gpr.root.visible = !xray && game.tool === 3 && !S.done;
      if (gpr.root.visible) gpr.update();
    }
    rig.g.visible = xray || game.tool === 1 || !!S.done;
    if (!xray) {
      ground.update();
      damage.update();
      tip = rig.update();
      particles.update();
      vac?.update();
      pool.update(vac?.intake);
    } else {
      section.update(S.t, frontier);
      // The view faces the street. Rest the bucket at the lip of a real
      // opening, even when the operator finished with the wand.
      const rest = section.data.resting;
      tip = rig.pose(S.B, Object.assign(rest.clone(), { pitch: rest.pitch }));
    }
    light(rig, tip, district.F, rig.g.visible, xray);
    truck.g.position.set(xray ? 11.437 : S.truck.x, 0, xray ? 22.183 : S.truck.z);
    truck.g.rotation.y = xray ? 0.102 : S.truck.yaw;
    truck.update();
    cab.update(
      S,
      onFoot
        ? { name: 'wand' }
        : panelOffset && !xray
          ? { name: 'chase' }
          : pilot && S.drive.peek
            ? { name: 'peek' }
            : preset,
      reduce?.matches,
    );
    if (panelOffset) cab.edge.visible = cab.glass.visible = false;
    const reflected = reflections.draw(camera, ground.g, rig, cab.g, district.F, S.t, xray);
    const restore = !xray ? recoil(camera, S, reduce?.matches) : null;
    renderer.render(scene, camera);
    restore?.();
    window.__mirrorTris = reflected?.tris ?? 0;
    window.__tris = renderer.info.render.triangles + window.__mirrorTris;
    window.__calls = renderer.info.render.calls + (reflected?.calls ?? 0);
  }
  return {
    load,
    setCam,
    setPanel,
    resize,
    draw,
    screen,
    aim,
    uncover,
    get revealing() {
      return revealStart != null;
    },
    refresh() {
      invalidateShadows();
      reflections.invalidate();
    },
    get section() {
      return section?.data;
    },
    get tip() {
      return tip;
    },
    get preset() {
      return preset;
    },
    camera,
    renderer,
  };
}
