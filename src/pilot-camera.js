import { RIG, fromHouse } from './machine.js';
import { clamp, lerp, smoothstep, v } from './geometry.js';

const { hypot, atan2, cos, sin, tan } = Math;
export function siteCamera(camera, S, view, w, h) {
  const a = S.arm,
    p = a.pose,
    d = S.drive,
    base = a.base;
  const aspect = camera.aspect;
  const tall = clamp((1.37 - aspect) / 0.94, 0, 1);
  const yaw = p.yaw;
  const isCab = view === 'cab';
  const peek = !!d.peek || view === 'peek';
  let eye, at, fov;
  if (peek) {
    // The operator leans over the cut from the left of the linkage.
    // Look nearly straight down, preserving swing direction on screen.
    eye = fromHouse(base, yaw, p.fore - 2.96, 14.4 + Math.max(0, p.y) * 0.83, -4.62);
    at = fromHouse(base, yaw, p.fore, Math.min(0.45, p.y) * 0.5 + Math.max(0, p.y) * 0.42);
    fov = 52 + 21 * tall - (S.box ? 12.5 * smoothstep(-p.y, -1.14, 1.04) : 0);
  } else if (isCab) {
    const side = RIG.eyeLeft;
    eye = fromHouse(base, yaw, RIG.eyeFore, RIG.eyeY, -side);
    const range = hypot(p.x - eye.x, p.z - eye.z);
    const elev = atan2(eye.y - p.y, range);
    const aim = atan2(side + RIG.right, p.fore - RIG.eyeFore);
    // Keep a generous strip of street under a raised bucket and follow
    // a deep tooth with the head rather than moving the camera out of the cab.
    const floorView = S.rodeo?.tires ? 0.092 * smoothstep(p.y, 3, 7.36) : 0;
    // Keep the projected alignment dot above the keys on short screens.
    const sight = S.target ? 0.143 * (1 - smoothstep(h, 350, 742)) * smoothstep(p.y, -1.42, 1.25) : 0;
    const down = clamp(0.301 + 0.67 * (elev - 0.381) + floorView + sight, -0.173, 1.08);
    // On a narrow screen glance toward the target without rotating the
    // upper carriage or changing the direction of either hand control.
    const portrait = S.rodeo ? 1 - smoothstep(aspect, 0.47, 0.87) : 0;
    const glance = portrait ? clamp(sin(S.rodeo.goalpost.yaw - yaw) * 0.73, -0.208, 0.208) * portrait : 0;
    const across = yaw - aim * lerp(0.47, 0.93, tall) + glance;
    at = { x: eye.x - 12 * sin(across), y: eye.y - 12 * tan(down), z: eye.z - 12 * cos(across) };
    fov = 74.8 + 9 * tall + 7.4 * portrait + (1 - smoothstep(h, 300, 560)) * 3;
  } else if (view === 'chase') {
    const center = fromHouse(base, yaw, p.fore * 0.54, 2.47 + 0.2 * p.y + Math.max(0, p.y - 6) * 0.355, 1.27);
    eye = fromHouse(base, yaw, -5.12, 15.78 + 0.15 * p.y, -16.5);
    at = center;
    fov = 54 + 30 * tall;
  } else return false;
  camera.position.copy(eye);
  camera.up.set(0, 1, 0);
  camera.lookAt(at.x, at.y, at.z);
  camera.filmOffset = 0;
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return true;
}

// A second operator takes over the hose or cart. Left and right on
// the keys always agree with left and right across the street.
const focus = v();
export function groundCamera(camera, s, view, tool, width = 1280) {
  const b = s.box,
    p = tool === 2 ? s.wand.aim : s.cart;
  const mid = (b.x1 + b.x2) / 2,
    center = (b.z1 + b.z2) / 2;
  const wide = view === 'chase';
  const peek = s.drive.peek || view === 'peek';
  const aspect = camera.aspect,
    tall = clamp(1.47 - aspect, 0, 1);
  const atX = lerp(p.x, mid, peek ? 0.013 : wide ? 0.59 : 0.158);
  const atZ = lerp(p.z, center, peek ? 0.01 : wide ? 0.53 : 0.16);
  const raised = tool === 2 ? s.wand.raised || 0 : 0;
  const ground = tool === 2 ? -raised * 1.84 : 0;
  camera.up.set(0, 1, 0);
  if (tool === 3 && !peek) {
    camera.position.set(atX - 0.88, wide ? 15.03 : 10.96, atZ + (wide ? 13.66 : 7.59));
    camera.lookAt(atX - (wide ? 1.51 : 1.03), 0.481, atZ + 0.562);
    camera.fov = (wide ? 58 : 64) + 26 * tall;
  } else if (peek) {
    camera.position.set(atX - 0.14, 9.93, atZ + 0.71);
    camera.lookAt(atX, ground * 0.53, atZ);
    camera.fov = 43 + 21 * tall;
  } else if (wide) {
    camera.position.set(atX - 5.8, 14.71, atZ + 12.13);
    camera.lookAt(atX, 1.29, atZ - 1.88);
    camera.fov = 59 + 27 * tall;
  } else {
    const side = s.vacTruck?.side === 'left' ? -1 : 1;
    camera.position.set(
      atX - side * (1.57 - 0.95 * raised),
      10.32 + 1.94 * raised,
      atZ + 6.72 - 4.28 * raised,
    );
    camera.lookAt(atX - side * 0.134, 0.28 + 0.32 * ground, atZ - 1.76 + 0.74 * raised);
    camera.fov = 57 + 24 * tall;
  }
  camera.filmOffset = 0;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (width < 631) {
    // A portrait screen puts the depth chart alongside the operator.
    // Shift the lens only as far as needed to clear the work point.
    // The camera and bearing are unchanged so left remains left.
    focus.set(p.x, p.y || 0, p.z).project(camera);
    const x = (1 + focus.x) * width * 0.5;
    const shift = clamp(x, tool === 3 ? 201 : 181, width - 34) - x;
    if (shift) {
      camera.filmOffset =
        ((-2 * shift) / width) * camera.getFilmWidth() * aspect * tan((camera.fov * Math.PI) / 360);
      camera.updateProjectionMatrix();
    }
  }
}
