import { aisle, vehicle, globalPoint } from './staging.js';
import { height } from './field.js';
import { pumpReach, suctionTail } from './suction-tail.js';
import { hazeLights } from './illumination.js';
import { forecast } from './daylight.js';
import { paintPlan } from './markings.js';
import { waterLine } from './floodwater.js';
import * as T from 'three';
import {
  Batch,
  v,
  mesh,
  group,
  clamp,
  tint,
  TAU,
  PI,
  HALF,
  lerp,
  sin,
  cos,
  smoothstep,
  max,
  min,
} from './geometry.js';
import { TANK, PX, SURF } from './simulation.js';
import { pumpFittings, quickConnect } from './pump.js';
import { chassis } from './truck.js';
import { link, tube, fieldCrew } from './fieldcrew.js';

const blue = 0x255e95,
  ice = 0x699ac2,
  white = 0xe3e2d8,
  iron = 0x333b3f,
  steel = 0x92928e,
  black = 0x202428;
const along = [0, 0, HALF],
  out = [HALF, 0, 0];
const fixedBay = vehicle(42.143, -10.184);
export function vacuumTruck(parent, M, bay = fixedBay) {
  const g = group(parent, bay.x, 0, bay.z);
  g.rotation.y = bay.yaw;
  chassis(g, M, blue);
  const b = new Batch(),
    lamps = new Batch(),
    coil = new Batch();
  const y = 6.754;
  b.box(0, 3.176, 0.091, 7.586, 0.698, 11.741, blue);
  b.box(0, 3.474, -0.561, 6.917, 0.379, 10.331, iron);
  // Negative u marks rolled steel in the shared batch of painted metal.
  const vessel = [0, 0, -8, 1];
  b.cyl(0, y, -0.816, 3.138, 8.97, white, 40, out, undefined, false, vessel);
  for (let [z, len] of [
    [-4.27, 1.356],
    [-1.67, 1.37],
    [1.584, 2.041],
  ])
    b.cyl(0, y, z, 3.159, len, blue, 40, out, undefined, false, vessel);
  for (let z of [-5.12, -3.64, -2.58, -0.868, 0.49, 2.71, 3.366]) {
    b.cyl(0, y, z, 3.184, 0.139, iron, 32, out);
    b.cyl(0, y, z, 3.195, 0.067, steel, 32, out);
  }
  b.oval(0, y, -5.214, 3.122, 3.122, 0.457, white, null, 22, 11);
  b.cyl(0, y, 3.761, 3.241, 0.417, 0x555a5e, 32, out);
  b.cyl(0, y, 3.989, 3.173, 0.233, blue, 32, out);
  b.cyl(0, y, 4.179, 2.925, 0.452, 0x233343, 32, out);
  b.ring(0, y, 4.371, 2.867, 0.158, steel, null, 32, 8);
  b.cyl(0, y, 4.737, 2.611, 0.807, black, 32, out);
  for (let i = 0; i < 5; i++)
    b.ring(0, y, 5.116 + i * 0.033, 2.461 - i * 0.327, 0.19, i % 2 ? 0x434745 : 0x555754, null, 36, 7);
  b.cyl(0, y, 5.353, 0.732, 0.616, blue, 22, out);
  b.cyl(0, y, 5.706, 0.432, 0.181, iron, 18, out);
  b.cyl(0, y, 5.87, 0.262, 0.166, steel, 12, out);
  for (let i = 0; i < 14; i++) {
    const a = (TAU * i) / 14,
      x = 2.998 * cos(a),
      yy = y + 2.998 * sin(a);
    b.box(x, yy, 4.198, 0.521, 0.209, 0.471, iron, [0, 0, a]);
    b.cyl(x, yy, 4.453, 0.105, 0.166, steel, 6, out);
  }
  for (let s of [-1, 1]) {
    b.box(3.416 * s, 5.986, -4.521, 1.126, 5.362, 2.937, blue);
    b.box(3.988 * s, 6.328, -4.782, 0.072, 3.921, 1.89, ice);
    b.box(3.986 * s, 5.332, -3.421, 0.051, 1.649, 0.451, 0x393f41);
    for (let j = 0; j < 4; j++) b.box(4.02 * s, 7.369 + 0.227 * j, -4.682, 0.056, 0.084, 1.337, 0x292e34);
    b.box(s * 3.47, 3.347, 0.859, 0.841, 0.31, 9.741, steel);
    for (let k = 0; k < 8; k++)
      b.box(3.922 * s, 3.384, k * 1.145 - 3.778, 0.039, 0.161, 0.932, k % 2 ? 0xbb3334 : paper());
    b.box(3.198 * s, 3.933, 5.581, 1.077, 1.121, 0.646, 0x192939);
    lamps.box(3.198 * s, 4.146, 5.921, 0.716, 0.31, 0.034, 0xff9827);
    lamps.box(3.198 * s, 3.719, 5.921, 0.716, 0.21, 0.034, 0xfc442f);
    lamps.cyl(2.639 * s, 9.153, 3.595, 0.21, 0.381, 0xff9c23, 12);
    b.cable(
      [
        v(2.71 * s, 8.391, -4.079),
        v(2.546 * s, 9.769, -4.003),
        v(1.315 * s, 10.569, -3),
        v(0.866 * s, 10.431, 1.2),
      ],
      0.128,
      iron,
      18,
      7,
    );
  }
  b.cyl(0, 9.766, -0.624, 1.02, 0.477, iron, 16);
  b.cyl(0, 10.332, -0.624, 0.692, 0.962, blue, 16);
  b.cyl(0, 10.869, -0.624, 0.898, 0.236, black, 16);
  b.box(0, 11.13, -0.624, 1.823, 0.418, 1.984, blue);
  b.cyl(0, 11.673, -0.624, 0.709, 1.776, blue, 16, along);
  pumpFittings(b, coil, y, blue, bay.side === 'left' ? -1 : 1);
  b.finish(g, M.metal);
  lamps.finish(g, M.lamps, false, false);
  coil.finish(g, M.chrome || M.metal);
  const capacity = group(g, -3.64, 4.691, -2.027);
  capacity.rotation.y = -0.977;
  const bg = new Batch(),
    fill = new Batch();
  bg.box(0, 1.991, 0.075, 0.471, 4.393, 0.421, 0x1a242e);
  for (let k = 0; k < 5; k++) {
    bg.box(0.318, k, 0.293, 0.221, 0.072, 0.089, white);
    bg.box(0, k, 0.369, 0.403, 0.046, 0.039, iron);
  }
  for (let side of [-1, 1]) bg.box(0.162 * side, 2, 0.31, 0.032, 4.128, 0.029, steel);
  for (const y of [-0.114, 4.107]) {
    bg.cyl(0, y, 0.079, 0.299, 0.146, steel, 12);
    bg.box(0.261, y, -0.249, 0.272, 0.145, 0.922, steel, [0, -0.615, 0]);
  }
  fill.box(0, 2, 0.306, 0.211, 4, 0.08, 0x84deea);
  bg.finish(capacity, M.metal);
  const sight = fill.finish(capacity, M.lamps, false, false);
  return { g, setLevel: (f) => (sight.scale.y = Math.max(0.002, Math.min(1, f))) };
}
function paper() {
  return 0xe2dcbb;
}

export { pumpReach };
// Stay on the far apron. Feather the approach to the paint so the boots
// don't jump sideways as the lance sweeps past a word.
export function crewStand(labels, x) {
  let z = -3.693;
  for (const p of labels) {
    if (p.z < -6) continue;
    const edge = Math.abs(x - p.x) - p.width * 0.5;
    const f = 1 - smoothstep(edge, 0.67, 2.51);
    z = min(z, lerp(-3.693, p.z - 1.99, f));
  }
  return z;
}
export function hydrovac(parent, game, M) {
  const bay = game.state.vacTruck || fixedBay;
  const d = bay.side === 'left' ? -1 : 1;
  const local = (x, y, z) => v().copy(globalPoint(bay, x * d, z, y));
  const couplingAt = local(...quickConnect);
  const resting = local(-2.728, 1.317, 6.353);
  const g = group(parent),
    truck = vacuumTruck(g, M, bay);
  const F = forecast(game.state);
  const halos = [];
  if (F.fog || F.dark || F.rain || F.dusk || F.hill) {
    for (const side of [-1, 1]) {
      const amber = 0xffa435,
        spill = F.fog ? 1.1 : F.dark ? 0.62 : 0.79;
      halos.push(
        { x: side * 2.639, y: 9.156, z: 3.652, size: 4.86, color: amber, strength: spill },
        { x: side * 2.937, y: 9.499, z: -7.064, size: 4.291, color: amber, strength: spill * 0.86 },
        { x: side * 3.204, y: 4.125, z: 5.991, size: 3.371, color: amber, strength: spill * 0.66 },
        { x: side * 3.07, y: 2.761, z: 6.212, size: 3.115, color: 0xff3515, strength: spill * 0.651 },
      );
    }
  }
  const beacon = hazeLights(truck.g, halos, F);
  const rig = group(g),
    w = fieldCrew(rig, M),
    pivot = local(0, 11.671, -0.624);
  const hydraulic = link(rig, M.metal, 0.59, 0.59, blue, 14);
  const ext = link(rig, M.metal, 0.455, 0.455, 0x39648a, 14);
  const ram = link(rig, M.chrome, 0.11, 0.11, steel, 9);
  const shoe = link(rig, M.metal, 0.218, 0.222, blue, 10);
  const cuff = link(rig, M.metal, 0.51, 0.524, steel, 14);
  const shaft = link(rig, M.metal, 0.194, 0.192, iron, 10);
  const mount = link(rig, M.metal, 0.23, 0.23, blue, 10);
  const hose = tube(rig, M.metal, 0.346, 0x43494c, 582, 12, true);
  const drain = tube(rig, M.metal, 0.061, 0x38424b, 148, 8);
  drain.mesh.visible = false;
  const upperBand = link(rig, M.chrome || M.metal, 0.434, 0.443, 0x94999d, 16);
  const slide = link(rig, M.chrome || M.metal, 0.412, 0.404, 0x737b78, 16);
  const supply = tube(rig, M.metal, 0.069, black, 94, 7);
  const coupling = link(rig, M.metal, 0.403, 0.382, 0x5c5d5b, 16);
  const inlet = link(rig, M.metal, 0.398, 0.431, black, 16);
  const straps = new Batch();
  for (let y of [0.121, 0.491, 0.779, 0.949]) {
    straps.cyl(0, y, 0, y < 0.15 ? 0.451 : 0.422, 0.073, y > 0.49 ? steel : iron, 16);
    for (let s of [-1, 1]) straps.box(0.42 * s, y, 0, 0.134, 0.137, 0.174, iron);
  }
  const boot = straps.finish(rig, M.chrome || M.metal);
  const lance = link(rig, M.chrome, 0.069, 0.052, steel, 12);
  const handle = link(rig, M.metal, 0.097, 0.085, iron, 10);
  const ferrule = link(rig, M.metal, 0.109, 0.119, 0x3b4043, 12);
  const nozzle = link(rig, M.metal, 0.116, 0.074, 0xb88337, 12);
  const jet = link(rig, M.lamps, 0.012, 0.037, 0xe4f1fc, 8);
  const spray = new T.MeshBasicMaterial({
    vertexColors: true,
    color: 0xf2faff,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const fan = link(rig, spray, 0.021, 0.184, 0xdde8f0, 12);
  // A thin coherent jet spreads into mist and sparkling runoff at impact.
  const drops = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(73 * 3), 3).setUsage(T.DynamicDrawUsage);
  drops.setAttribute('position', positions);
  const mist = new T.Points(
    drops,
    new T.PointsMaterial({
      color: 0xdeecf1,
      map: M.shade.map,
      size: 0.58,
      transparent: true,
      opacity: 0.143,
      depthWrite: false,
    }),
  );
  mist.frustumCulled = false;
  rig.add(mist);
  const hand = v(),
    upper = v(),
    down = v(0, -1, 0),
    offset = v();
  const labels = paintPlan(game.state);
  let operatorX = 26,
    operatorZ = -3.693,
    lastT = -1,
    phase = 0,
    running = false;
  let intake = null;
  function update() {
    const S = game.state;
    const on = game.tool === 2 && !S.done;
    truck.setLevel(S.tank / TANK);
    beacon(S.t);
    // The stowed pickup is rigid relative to the truck. Repose it once
    // when the operator puts the wand away, then leave both buffers alone.
    if (!running && !on && lastT >= 0) return;
    w.root.visible = on;
    const aim = on ? v().copy(S.wand.aim) : resting;
    const now = S.t;
    const x = aim.x;
    const tz = S.box ? min(S.box.z1 - 2.02, aim.z - 2.18) : crewStand(labels, x - d * 2.04);
    const { lo, hi } = aisle(S, tz);
    const tx = clamp(x - d * 2.04, lo + 1.04, hi - 1.04);
    if (!running || lastT < 0 || now - lastT > 0.45) {
      operatorX = tx;
      operatorZ = tz;
    }
    const dt = Math.max(0, now - lastT);
    const dx = clamp(tx - operatorX, -dt * 10.5, dt * 10.5);
    const dz = clamp(tz - operatorZ, -dt * 6.88, dt * 6.88);
    operatorX += dx;
    operatorZ += dz;
    phase += Math.hypot(dx, dz) * 1.428;
    const direction = PI + Math.atan2(x - operatorX, aim.z - operatorZ - 0.318);
    w.update(
      now,
      operatorX,
      0.024,
      operatorZ,
      direction,
      clamp(Math.hypot(tx - operatorX, tz - operatorZ) * 0.96, 0, 1),
      0.295 + 0.012 * clamp(-aim.y, 0, 5),
      phase,
    );
    running = on;
    lastT = now;
    w.grip(hand, d < 0 ? 1 : 0);
    w.grip(upper, d < 0 ? 0 : 1);
    // The pickup is constrained by the exposed surface. It cannot pass
    // through the solid street or the utility barrel below the work point.
    const line = waterLine(game);
    const submerged = on && S.wand.flow === 'water';
    const pickup = submerged ? pumpReach(S, x, line) : null;
    const tail = submerged && !pickup ? suctionTail(S, x, line) : null;
    drain.mesh.visible = !!tail;
    if (tail) drain(tail);
    intake = pickup || tail?.at(-1) || null;
    const inletX = pickup ? pickup.x : tail ? tail[0].x : on ? x + 1.353 * d : x;
    const inletZ = aim.z - 0.269;
    const floor = max(
      height(S.field, inletX, inletZ),
      height(S.field, inletX - 0.4, inletZ),
      height(S.field, inletX + 0.4, inletZ),
    );
    const bottom = pickup
      ? v(pickup.x, pickup.y, pickup.z)
      : tail
        ? v(inletX, 0.198, tail[0].z)
        : v(inletX, Math.max(floor + 0.14, aim.y + 0.119), on ? inletZ : resting.z);
    // Bring the boom over the open side of the worker. Stay clear of
    // the head and pressure lance as the pickup tilts under a wet ledge.
    const reach =
      operatorX * d + clamp(2.287 + 0.122 * (25 - operatorX) * d - 0.184 * (operatorZ + 3.69), 2.22, 3.778);
    const lane = on ? min(bottom.x * d + 4.771, reach) : bottom.x * d;
    const boomX = on ? d * max(bottom.x * d + 1.58, lane + 1.703) : bottom.x;
    const jointAt = on ? v(boomX, 11.411, bottom.z - 2.21) : local(-2.728, 11.411, 4.143);
    const extent = jointAt.sub(pivot);
    extent.clampLength(4.24, 17.122);
    const knuckle = pivot.clone().add(extent);
    const end = knuckle.clone().addScaledVector(extent.clone().normalize(), 0.519);
    hydraulic(pivot, pivot.clone().lerp(knuckle, 0.609));
    ext(pivot.clone().lerp(knuckle, 0.57), end);
    const p1 = pivot.clone().add(v(0, 0.733, 0)),
      p2 = knuckle.clone().add(v(0, 0.741, 0));
    mount(pivot, p1);
    shoe(knuckle, p2);
    shaft(p1, p1.clone().lerp(p2, 0.561));
    ram(p1.clone().lerp(p2, 0.537), p2);
    cuff(knuckle.clone().lerp(pivot, 0.017), end);
    const slant = v(pickup?.skew || 0, 1, 0);
    const length = pickup ? Math.max(1.059, 0.48 - bottom.y) : 1.059;
    const neck = bottom.clone().addScaledVector(slant, length);
    const radius = bottom.clone().addScaledVector(slant, 0.51);
    const damp = on && S.wand.pumping;
    const sway = damp ? 0.041 * sin(now * 31.33) : 0.009;
    // Leave the swivel along the last section of the telescopic arm.
    // Arrive tangent to the pickup tube even in a slumped opening.
    const elbow = end.clone().addScaledVector(extent, 1.286 / extent.length());
    elbow.y -= 0.823;
    const shoulder = neck.clone().addScaledVector(slant, 1.061);
    const mid = elbow.clone().lerp(shoulder, 0.565);
    if (on) mid.x = d * Math.max(lane + 0.316, d * mid.x);
    mid.x += sway;
    mid.y -= 0.237;
    mid.z += 0.238;
    hose([end, elbow, mid, shoulder, neck, neck.clone().addScaledVector(slant, -0.147)]);
    coupling(neck, radius);
    inlet(radius, bottom);
    upperBand(neck.clone().addScaledVector(slant, -0.133), neck.clone().addScaledVector(slant, 0.061));
    slide.mesh.visible = length > 1.62;
    if (slide.mesh.visible)
      slide(neck.clone().addScaledVector(slant, -0.163), bottom.clone().addScaledVector(slant, 1.118));
    boot.position.copy(bottom);
    boot.rotation.z = -Math.atan(slant.x);
    for (const obj of [lance, handle, ferrule, nozzle]) obj.mesh.visible = on;
    jet.mesh.visible = fan.mesh.visible = mist.visible = damp;
    supply.mesh.visible = on;
    if (!on) return;
    // A pressure jet ends at the exposed floor, pipe, unbroken road
    // or pool. The wand target can be deeper, especially in a tight
    // pothole. The dig radius remains centered on the player's target.
    const target = height(S.field, aim.x, aim.z);
    const wet = Math.max((SURF - line) / PX, target);
    const sprayPoint = v(aim.x, Math.max(wet + 0.042, Math.min(0, aim.y - 0.452)), aim.z);
    const point = damp ? sprayPoint : aim;
    const dir = offset.copy(point).sub(hand);
    const distance = Math.max(0.1, dir.length());
    dir.normalize();
    const reachLength = Math.min(4.81, distance * 0.733);
    const head = hand.clone().addScaledVector(dir, reachLength);
    // Pivot at the wrist, above the saw cut. Keep the brass head
    // out of the ground while aiming into a deep pothole.
    const lift = max(0, -point.y);
    head.y = max(head.y, min(hand.y - 0.18, 0.63 + lift * 0.39));
    head.z = min(point.z - 0.11, hand.z + 4.53);
    dir.copy(head).sub(hand).normalize();
    const joint = hand.clone().addScaledVector(dir, 0.17);
    handle(upper, joint);
    lance(joint, head);
    const base = head.clone().addScaledVector(dir, -0.19);
    ferrule(base, head.clone().addScaledVector(dir, 0.042));
    const tip = head.clone().lerp(point, min(0.433, 0.31 / max(0.01, head.distanceTo(point))));
    nozzle(head, tip);
    if (damp) {
      jet(tip, sprayPoint);
      fan(tip, sprayPoint);
      spray.opacity = 0.216 + 0.045 * sin(now * 53.42);
      for (let i = 0; i < positions.count; i++) {
        const f = (now * (1.829 + (i % 4) * 0.336) + i * 0.618033) % 1;
        const r = (0.302 + 0.131 * (i % 5)) * f,
          a = i * 3.773;
        if (i < 50) {
          // Fine droplets rebound and drift downwind. Keep a thin
          // transparent centre so an exposed line stays visible.
          positions.setXYZ(
            i,
            sprayPoint.x + cos(a) * r + 0.21 * f,
            sprayPoint.y + 0.029 + (1 - f) * f * (1.262 + (i % 5) * 0.59),
            sprayPoint.z + sin(a) * r,
          );
        } else {
          positions.setXYZ(
            i,
            lerp(tip.x, sprayPoint.x, f) + 0.195 * r * cos(a),
            lerp(tip.y, sprayPoint.y, f),
            lerp(tip.z, sprayPoint.z, f) + 0.193 * r * sin(a),
          );
        }
      }
      positions.needsUpdate = true;
    }
    // The slack hangs on the truck side and loops behind the boots.
    const lead = v(operatorX + d * 1.58, 0.207, operatorZ - 0.083);
    // Ease into the apron instead of bending through the asphalt at
    // either end. Both brass couplings and the stowed foot use the
    // same yawed truck coordinates as collision and the parking plan.
    const last = local(-3.721, 0.092, 6.832);
    const loop = v(operatorX + d * 2.374, 0.092, operatorZ - 1.26);
    const arc = loop.clone().lerp(last, 0.48);
    arc.z = min(arc.z - 0.88, operatorZ - 1.94);
    supply([
      upper,
      upper.clone().add(v(0.382 * d, 0.113, -0.071)),
      upper
        .clone()
        .lerp(lead, 0.37)
        .add(v(0.28 * d, 0.23, 0.06)),
      lead.clone().add(v(-0.19 * d, 0.795, 0.235)),
      lead,
      lead.clone().add(v(0.264 * d, -0.108, -0.277)),
      loop,
      arc,
      last,
      local(-3.14, 0.219, 6.798),
      local(-2.811, 0.816, 6.632),
      local(-2.67, 2.502, 5.958),
      couplingAt,
    ]);
  }
  return {
    g,
    rig,
    w,
    truck,
    update,
    hose,
    supply,
    pivot,
    jet,
    drain,
    get intake() {
      return intake;
    },
  };
}
