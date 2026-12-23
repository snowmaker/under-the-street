import { rodeoCue } from './rodeo.js';
import { nextStrip, postLocateStrip } from './paving.js';
import { onFootHint } from './ground-tools.js';
import { lowerSight, pocket, SIGHT_TOLERANCE } from './valve.js';
import { actionKey, actionFor, AXES, clip } from './controls.js';
import { angles, forward, polar, profile, inBucket } from './machine.js';
import { inverse } from './junior.js';
import { aboveBed, BED, localPoint } from './staging.js';
import { height, workArea, cellX, cellZ, TOL } from './field.js';
const { abs, min, max, sign } = Math;

// Predict coast from the open valve and cylinder speed. No knowledge of
// hidden lines, soils or later player input. This is an instrument, never
// fed back to the controls.
export function releasePoint(s) {
  const a = s.arm,
    wet = !!s.scene.rain;
  const pose = a.pose;
  const q = angles(a);
  const load = (s.B.load / s.capacity) * (wet ? 1.4 : 1);
  const cmd = s.drive.cmd;
  const resistance = s.t - s.lastSoil < 0.14 && pose.y < 0.13 ? (wet ? 0.669 : 0.747) : 1;
  if (s.pilot === 'junior') {
    const m = a.assist;
    if (!m) return pose;
    const tau = (wet ? 0.154 : 0.108) + 0.02 * load - 1 / 60;
    const power = resistance * (1 - 0.072 * load);
    const y = pose.y + m.raise * tau + cmd.boom * 5.46 * 0.0658 * power;
    const fore = pose.fore + m.reach * tau + cmd.stick * 5.19 * 0.0658 * power;
    const z = pose.yaw + m.slew * tau + cmd.swing * 0.515 * 0.0658;
    return forward(a, inverse(fore, y, pose.angle, z));
  }
  for (const k of AXES) {
    const j = a.joints[k];
    const tau = ((wet ? 0.255 : 0.195) + 0.038 * load) * (k === 'bucket' ? 0.87 : 1) * 0.84 - 1 / 60;
    const r = k === 'swing' ? 1 : resistance;
    const v = j.v * tau + cmd[k] * j.max * (1 - 0.088 * load) * r * 0.0658;
    q[k] = clip(q[k] + v, j.lo, j.hi);
  }
  return forward(a, q);
}
export function edgeLevel(p) {
  let y = p.y;
  for (const [x, b] of profile) y = min(y, inBucket(p, x, b).y);
  return y;
}
// Keep the same threshold for the street and truck. Otherwise two
// coaches can disagree about a final few grains stuck to the bucket.
export const carrying = (s) => (s.finalLoad ? s.B.load >= 1e-10 : s.B.load > 0.002);
export const falling = (s) => (s.finalLoad ? s.flight >= 1e-10 : s.flight > 0.003);
const speak = (s, axis, sign, text, fine = false, hold = true) => ({
  axis,
  sign,
  text,
  code: actionKey(s.drive, axis, sign),
  fine,
  hold,
});
// A foot of reach and a radian of swing are not interchangeable. Compare
// errors in multiples of the useful full-speed approach for each control.
// Only trim with Shift once every remaining error fits inside one band.
// Equal errors go to heading, reach, height, then pitch, in that order.
function correction(s, moves) {
  let best,
    stroke,
    largest = 0;
  for (const move of moves) {
    if (!move || abs(move.error) <= move.stop) continue;
    const size = abs(move.error) / move.band;
    if (s.hint?.axis === move.axis && s.drive.cmd[move.axis] * sign(move.error) > 0.01) stroke = move;
    if (size > largest) {
      largest = size;
      best = move;
    }
  }
  // Don't flicker between nearly equal errors while a valve is open.
  // Switch as soon as another move leads by nearly a full band, the
  // current one reaches fine control, or the driver lets go.
  if (stroke && (largest < 1 || abs(stroke.error) / stroke.band >= max(1, largest - 0.9))) best = stroke;
  if (best) return speak(s, best.axis, sign(best.error), best.text, largest < 1);
}

// Line up at a safe working height before the cutting stroke. In Pro, a
// boom movement changes the tip radius. Solve the actual stick and wrist
// angles for the far edge. Junior's controls already operate in feet and
// automatically level the unloaded teeth.
function approach(s, p, yaw, fore, paving) {
  const kid = s.pilot === 'junior';
  const heading = yaw - p.yaw;
  const yawStop = paving ? 0.028 : 0.021;
  if (abs(heading) > yawStop && s.tip.y < 0.24) return speak(s, 'boom', 1, 'clear the stakes');
  const aim = paving ? inverse(fore, -0.18, -1.98) : inverse(fore, -s.box.grade + 0.12, -1.927);
  const reach = kid ? fore - p.fore : aim.stick - (p.stick - p.boom);
  const roll = aim.bucket - (p.angle - p.stick);
  const above = s.tip.y > (paving ? 0.14 : kid ? 0.08 : -0.24);
  // At full lift, Junior cannot pull all the way in at constant height.
  // Lower only to the point where more stick travel becomes possible.
  const pinned = kid && reach < 0 && p.boom > 1.026 && p.y > 4.1;
  const down = kid ? 3.55 - p.y : aim.boom + 0.25 - p.boom;
  const heightBand = kid ? 3.1 : 0.36;
  return correction(s, [
    {
      axis: 'swing',
      error: heading,
      stop: yawStop,
      band: 0.265,
      text: paving ? 'face the next strip' : 'face the box',
    },
    above &&
      !pinned && {
        axis: 'stick',
        error: reach,
        stop: kid ? (paving ? 0.235 : 0.21) : paving ? 0.029 : 0.024,
        band: kid ? 1.36 : 0.218,
        text: reach < 0 ? 'pull the stick in' : 'reach the far edge',
      },
    above &&
      p.y > 3.6 && {
        axis: 'boom',
        error: min(0, down),
        stop: pinned ? 0 : heightBand,
        band: heightBand,
        text: 'lower toward the box',
      },
    above &&
      !kid &&
      s.tip.y > -0.13 && {
        axis: 'bucket',
        error: roll,
        stop: paving ? 0.061 : 0.049,
        band: 0.48,
        text: 'level the edge',
      },
  ]);
}

// The inlet is one blade wide. Use its back edge as the first target.
// Offer just the next correction, without driving a valve. Once the edge
// touches grade, pair a stick pull with short boom-down nudges in Pro.
function coachInlet(s, toward) {
  const b = s.box,
    p = s.tip,
    d = s.drive,
    base = s.arm.base;
  const kid = d.mode === 'junior';
  const loaded = carrying(s);
  let mid = (b.x1 + b.x2) * 0.5,
    center = (b.z1 + b.z2) * 0.5;
  let far = b.z1 + 0.39,
    near = b.z2 + 0.05;
  // The cab plan only knows the surface. Once the broad center is
  // cleared, aim a fresh bite at the remaining uncut edge.
  if (!loaded && s.progress > 0.36 && !s.water) {
    let n = 0,
      xs = 0,
      z0 = Infinity,
      z1 = -Infinity;
    for (const i of s.field.targets)
      if (s.field.h[i] + b.grade > TOL) {
        xs += cellX(i);
        n++;
        z0 = min(z0, cellZ(i));
        z1 = max(z1, cellZ(i));
      }
    if (n && n < s.field.targets.length * 0.69) {
      mid = xs / n;
      center = (z0 + z1) * 0.5;
      far = min(z0 + 0.04, center);
    }
  }
  const yaw = polar(base, mid, center).yaw;
  const start = polar(base, mid, far).fore,
    end = polar(base, mid, near).fore;
  const error = edgeLevel(toward) + b.grade;
  const up = (text) => speak(s, 'boom', 1, text);
  const load = () =>
    kid ? speak(s, 'bucket', -1, 'scoop the cut') : speak(s, 'bucket', -1, 'curl for the lift');
  if (s.ready && (s.grade.deep / s.grade.n > 0.05 || !loaded || (s.grade.deep > 0 && error < -0.13)))
    return { code: 'Enter', text: 'Finish this cut', hold: false };
  if (loaded && ((s.arm.assist?.grip && kid) || (!kid && s.joints.bucket.a < -1.34) || p.y > 0.5)) {
    return up('lift the load');
  }
  if (loaded && (error < -0.16 || toward.fore <= end - 0.12)) return load();
  if (!loaded && p.y < -0.08 && toward.fore < end - 0.08) s.reposition = true;
  if (s.reposition && !loaded && p.y < 0.42) return up('start another pass');
  s.reposition = false;
  if (!loaded) {
    const move = approach(s, toward, yaw, start, false);
    if (move) return move;
  }
  if (error > 0.155) return speak(s, 'boom', -1, 'lower to grade', error < 3.32 || p.y < 1.26);
  if (error < -0.19) return up('lift to grade');
  if (toward.fore <= end - 0.12) {
    if (s.ready) return { code: 'Enter', text: 'Finish the cut', hold: false };
    return up('start another pass');
  }
  const pull = speak(s, 'stick', -1, kid ? 'skim the floor' : 'stay level', true);
  if (!kid) pull.tap = actionKey(d, 'boom', -1);
  return pull;
}

// First bring the lip down just below the asphalt. Pull back, then
// transfer to the hose. Reuse the same strip until the bucket clears
// the ground, even as the surface cells underneath it change.
function coachPaving(s, toward) {
  const plan = nextStrip(s);
  const p = s.tip,
    b = s.box;
  const kid = s.pilot === 'junior';
  const loaded = carrying(s);
  const cue = (axis, sign, text, fine = false) => speak(s, axis, sign, text, fine);
  const lift = (why) => cue('boom', 1, why);
  const carry = () => {
    if (s.skim) s.skim.lifting = true;
    if (kid && !s.arm.assist?.grip && p.y > 0.28) return cue('bucket', -1, 'secure the load');
    if (!kid && toward.angle > -2.41 && s.joints.bucket.a > -2.57)
      return cue('bucket', -1, 'curl for the lift');
    return lift(s.skim?.soil ? 'lift the load' : 'lift the paving');
  };
  if (s.ready && (!loaded || s.grade.deep / s.grade.n > 0.05))
    return { code: 'Enter', text: 'Finish the cut' };
  if (s.spec.tools.includes(3) && !s.cart.passes && !s.field.revision)
    return { code: 'Digit3', text: 'scan before digging' };
  const floor = edgeLevel(toward);
  if (
    loaded &&
    (s.skim?.lifting ||
      (s.t - s.lastSoil > 0.45 && p.y > 0.19) ||
      floor < -0.63 ||
      p.y > 0.75 ||
      (kid && s.arm.assist?.grip))
  )
    return carry();
  // Acknowledging all the pipes should lead to a real excavator pass
  // when there is a safe shallow strip left to skim.
  if (
    s.wand.strip &&
    (loaded || (toward.fore < polar(s.arm.base, s.wand.strip.x, b.z2).fore - 0.07 && p.y < 0.2))
  )
    s.wand.strip = null;
  if (
    !loaded &&
    !s.wand.strip &&
    ((plan.loose > 8 && (s.wand.removed < 0.1 || plan.unbroken < plan.spots * 0.06)) || !plan.unbroken)
  ) {
    s.skim = null;
    if (p.y < 0.3) return lift('clear the hose');
    return {
      code: 'Digit2',
      text: s.wand.handoff === 'done' ? 'blast and vacuum to grade' : 'blast and vacuum the soil',
    };
  }
  if (!s.skim || (!loaded && p.y > 0.57)) {
    const { x, z } = s.wand.strip || plan;
    s.skim = { x, z, soil: !!s.wand.strip && !plan.unbroken };
  }
  const target = s.skim;
  if (!loaded) target.lifting = false;
  // A remaining patch at the near edge must actually be under the
  // cutting lip when we lower. The heel only reaches away from the cab.
  const z0 = clip(target.z + 0.165, b.z1 + 0.38, b.z2 + 0.15);
  const end = polar(s.arm.base, target.x, b.z2 + 0.016).fore;
  // Leave room for the reach tolerance at the near edge. The requested
  // starting point must not be inside the return stroke's stop band.
  const start = max(end + 0.07, polar(s.arm.base, target.x, z0).fore);
  const yaw = polar(s.arm.base, target.x, target.z).yaw;
  if (!loaded) {
    const move = approach(s, toward, yaw, start, true);
    if (move) return move;
  }
  if (loaded && toward.fore < end - 0.09) {
    // A Pro lift swings the teeth forward again. Remember that this
    // strip ended until the player tips the load, or a shallow bite at
    // the near edge can alternate between lower and lift indefinitely.
    return carry();
  }
  if (!loaded && toward.fore < end - 0.24 && p.y < 0.19) return lift('start a fresh pass');
  if (floor > -0.122)
    return cue('boom', -1, target.soil ? 'take a shallow bite' : 'crack the pavement', floor < 2.5);
  if (floor < -0.427) return cue('boom', 1, 'keep the cut shallow', true);
  const skid = cue('stick', -1, target.soil ? 'skim soil' : kid ? 'peel the asphalt' : 'peel asphalt', true);
  if (!kid) skid.tap = actionKey(s.drive, 'boom', -1);
  return skid;
}

// A spill is still visible soil, not a delivery. Aim the lip just inside
// its footprint. The heel reaches farther out, so even a long throw is
// recoverable without gouging the already finished floor.
function recoverSpill(s, p) {
  const at = s.finalSpill;
  const b = s.box;
  const target = at && workArea(at.x, at.z) ? at : { x: b.x1 + 0.5, z: b.z1 - 1.44 };
  const { yaw, fore } = polar(s.arm.base, target.x, target.z);
  // At the side of the truck, put the outside edge of the bucket
  // through the spill and keep the heel clear of the cab.
  const bed = s.truck.target.yaw;
  if (abs(p.yaw - bed) < 0.72) return speak(s, 'swing', -sign(bed), 'clear the truck');
  const fromTruck = yaw - bed;
  const face = abs(fromTruck) < 0.75 ? bed - sign(bed) * 0.75 : yaw;
  const move = approach(s, p, face, clip(fore - 0.75, 8, 14.4), true);
  if (move) {
    if (move.axis === 'swing') move.text = 'face spilled soil';
    if (move.axis === 'boom' && move.sign < 0) move.text = 'lower toward soil';
    if (move.axis === 'stick') move.text = move.sign < 0 ? 'pull stick in' : 'reach the spill';
    return move;
  }
  return speak(s, 'boom', -1, 'scoop another load', p.y < 2.5);
}

function next(s) {
  const d = s.drive,
    a = s.arm,
    p = s.tip,
    j = a.joints;
  const kid = d.mode === 'junior',
    toward = releasePoint(s);
  const field = s.field;
  const lift = (text) => speak(s, 'boom', 1, text);
  const pull = (text) => speak(s, 'stick', -1, text);
  const reach = (text) => speak(s, 'stick', 1, text);
  const aim = (dir, text, slow) => speak(s, 'swing', sign(dir), text, slow);
  const lower = (text, slow) => speak(s, 'boom', -1, text, slow);
  const curl = (text) => speak(s, 'bucket', -1, text);
  const tip = (text) => speak(s, 'bucket', 1, text);
  const loaded = carrying(s);
  const full = s.B.load > s.capacity * 0.96;
  const bed = s.truck;
  const over = aboveBed(bed, p, 0.53) && aboveBed(bed, toward, 0.56);
  const toTruck = bed.target.yaw - p.yaw;
  if (a.block === 'utility' || (s.t - s.hitTime < 0.75 && p.y < -0.08)) return lift('lift off the line');
  if (loaded && over) return tip('unload the bucket');
  if (!loaded && falling(s)) return { text: 'Watch the dirt land' };
  if (
    !s.finalLoad &&
    s.spec?.tools.includes(2) &&
    s.pool?.stress > 0.61 &&
    s.water > 1.5 &&
    !s.flight &&
    (!loaded || p.y > 0.33)
  )
    return { code: 'Digit2', text: 'blast soil and vacuum water' };
  if (!loaded && abs(toTruck) < 0.69 && p.y > BED.rim) {
    if (kid && toward.fore > 13.04) return speak(s, 'stick', -1, 'clear the truck cab', toward.fore < 13.89);
    // The headboard stands higher than the side rail. Keep showing lift
    // while the child lets go of the swing to read the next key.
    const offset = localPoint(bed, p.x, p.z);
    if (abs(offset.x) < BED.halfWidth + 2.61) {
      if (edgeLevel(toward) < 8.04 && j.boom.a < 1.035)
        return speak(s, 'boom', 1, 'clear the bed rail', true);
      // A high bucket can still be directly above the rail. Finish
      // swinging away before comparing height with the street goal.
      return aim(-bed.target.yaw, 'clear the truck');
    }
  }
  if (a.block === 'vac') return pull('clear the vacuum truck');
  if (a.block === 'truck') {
    if (p.y < BED.rim + 1.26 && j.boom.a < 1.035) return lift('clear the bed rail');
    if (p.fore > 12.14) return pull('clear the truck cab');
    return reach('reach past the rail');
  }
  if (s.finalLoad && !loaded) return recoverSpill(s, toward);
  if (loaded && (s.finalLoad || full || p.y > 1.2 || a.block === 'full')) {
    // With room still in the bucket, curling on the finished floor
    // can gouge it. Give the teeth a little clearance first, provided
    // the load will stay in the bucket as the boom coasts.
    if (s.finalLoad && !full) {
      if (kid && !a.assist?.grip && p.y < 0.35 && p.angle < -1.75) return lift('lift the load');
      if (!kid && toward.y < 0.53 - s.box.grade && toward.angle < -1.94)
        return speak(s, 'boom', 1, 'lift clear', true);
    }
    if (kid && !a.assist?.grip && p.y < 3) return curl('scoop and hold');
    if (!kid && (p.angle > -1.95 || j.bucket.a > -1.59) && j.bucket.a > -2.62)
      return curl('keep the dirt in');
    // A long Junior scoop can clear the bed rail but still run through
    // the taller cab on the way around. Pull in before the swing.
    if (kid && p.y > 3 && toward.fore > 12.14 && abs(toTruck) > 0.4) return pull('clear the truck cab');
    if (edgeLevel(toward) < BED.rim + 0.78) {
      if (j.boom.a > 1.021 && p.fore < 12.6) return reach('gain more height');
      return lift('clear the bed rail');
    }
    // Once the load clears the rail the heading and reach compete.
    // Score the distance to the usable bed, not its exact center. A
    // driver can dump anywhere inside the open part of the truck.
    const inner = s.base.endless ? bed.target.fore - 2.48 : 9.7;
    const radial = clip(toward.fore, inner, 15.5) - toward.fore;
    const move = correction(s, [
      { axis: 'swing', error: toTruck, stop: 0.02, band: 0.32, text: 'swing to the truck' },
      {
        axis: 'stick',
        error: radial,
        stop: 0,
        band: 1.4,
        text: radial > 0 ? 'reach into the bed' : 'shorten the reach',
      },
    ]);
    if (move) return move;
    // If a coasting lip has already crossed the margin, let the driver
    // correct the radius without trying to swing through a zero angle.
    return speak(s, 'stick', sign(bed.target.fore - p.fore) || 1, 'center over the bed', true);
  }
  const toDirt = s.target?.mark
    ? polar(a.base, s.target.mark.x, 2.51)
    : s.box
      ? polar(a.base, (s.box.x1 + s.box.x2) / 2, (s.box.z1 + s.box.z2) / 2)
      : { yaw: 0, fore: 12.34 };
  const delta = toDirt.yaw - p.yaw;
  const air = height(field, p.x, p.z);
  if (abs(delta) > 0.78 || (!workArea(p.x, p.z) && abs(delta) > 0.44)) {
    if (p.y < 1.04 || (p.y < 7.5 && abs(toTruck) < 0.69)) return lift('lift clear');
    // Get clear of the headboard before shortening or lowering. Once
    // clear, let a large reach error outrank the remaining swing.
    if (!s.box || abs(toTruck) < 0.69) return aim(delta, 'return to the street');
  }
  if (a.block === 'road' || a.block === 'tracks') {
    if (p.y < 1.5) return lift('clear the pavement');
    return abs(delta) > 0.34 ? aim(delta, 'return to the work area') : reach('move past the tracks');
  }
  if (s.base?.id === 'grade') return coachInlet(s, toward);
  if (s.box && s.spec.tools.includes(2)) return coachPaving(s, toward);
  if (s.target?.mark && !full) {
    const { turn, point, fore } = lowerSight(a.base, toward, s.target.mark, kid);
    if (p.y > -pocket.depth + 0.23 && !loaded) {
      const short = fore < 7.77 || point.z > pocket.end - 0.45;
      const long = fore > 12.2 || point.z < pocket.start + 0.25;
      const move = correction(s, [
        { axis: 'swing', error: turn, stop: SIGHT_TOLERANCE, band: 0.43, text: 'aim at yellow' },
        (short || long) && {
          axis: 'stick',
          error: short ? max(0.1, 9 - fore) : min(-0.1, 11 - fore),
          stop: 0,
          band: 1.36,
          text: short ? 'reach into the opening' : 'align with the opening',
        },
      ]);
      if (move) return move;
    }
    if (
      (p.y > -pocket.depth - 0.85 && Math.abs(point.x - s.target.mark.x) < 1.21) ||
      (!loaded && p.y > -pocket.depth - 0.86)
    )
      return lower('feel for gas', true);
    if (!loaded) return lift('lift and check the paint');
  }
  if (loaded) {
    if (!full && d.cmd.boom < -0.12 && s.t - s.lastSoil < 0.14 && s.B.load < 0.51 * s.capacity)
      return lower('start a cut', s.box && p.y < 0.76);
    if (kid) return curl('scoop and hold');
    if (p.angle > -1.99) return curl('keep the dirt in');
    if (toward.fore > 10.02 && edgeLevel(toward) < 0.31) return pull('draw dirt into the bucket');
    return lift('lift the load');
  }
  // Free dig has no surveyed box. Accept any safe heading into the
  // street and compare the working reach, height and tooth angle.
  if (p.fore < 7.36) return reach('move past the tracks');
  if (!workArea(p.x, p.z))
    return p.fore > 14 ? pull('reach the asphalt') : aim(delta, 'return to the work area');
  const short = toward.fore < 11.67 && p.y > 1.15 && j.stick.a < -0.66;
  const long = toward.fore > 16.67 || (p.y > 5 && toward.fore > 14.6);
  const open = p.y > 3.5 && toward.angle > -1.25;
  const closed = toward.angle < (p.y > 2.5 ? -2.74 : -2.86);
  const move = correction(s, [
    (short || long) && {
      axis: 'stick',
      error: 12.34 - toward.fore,
      stop: 0,
      band: 1.36,
      text: short ? 'extend the stick' : 'pull the stick in',
    },
    toward.y > 6.65 && {
      axis: 'boom',
      error: 3.55 - toward.y,
      stop: 0,
      band: 3.1,
      text: 'lower toward the street',
    },
    !kid &&
      (open || closed) && {
        axis: 'bucket',
        error: -2.05 - toward.angle,
        stop: 0,
        band: 0.48,
        text: open ? 'level the teeth' : 'open the bucket',
      },
  ]);
  if (move) return move;
  if (kid && p.y < air - 0.12) return curl('scoop the dirt');
  return lower(s.box ? 'cut toward grade' : 'start a cut', s.box && p.y < 0.76);
}
// Count productive strokes on release, once per function. Repeated key
// events and pressure against a limit never teach a function.
function experience(s) {
  const d = s.drive;
  for (const axis of AXES) {
    const cmd = d.cmd[axis];
    const use = d.lastUsed[axis];
    if (abs(cmd) < 0.018 || (use && use.sign !== sign(cmd))) {
      if (use?.moved > 0.039 && use.useful) {
        d.learned[axis] = (d.learned[axis] || 0) + 1;
      }
      delete d.lastUsed[axis];
    }
    if (abs(cmd) < 0.018) continue;
    const row = (d.lastUsed[axis] ??= { sign: sign(cmd), moved: 0 });
    if (s.arm.block || s.t - s.hitTime < 0.06) continue;
    if (s.hint?.axis === axis && s.hint.sign === row.sign) row.useful = true;
    if (s.t - s.lastSoil < 0.09 || s.t - s.lastDump < 0.1) row.useful = true;
    row.moved += abs(s.joints[axis].v) / 60;
  }
}
export function remind(s, axis) {
  const d = s.drive;
  if (d.mistake > 0 || d.idle > 3.9) return 1;
  const n = d.learned[axis] || 0;
  if (n < 2) return 1;
  if (s.hint?.axis === axis) return n < 3 ? 0.9 : 0.76;
  return n < 3 ? 0.55 : 0;
}
export function coach(s, tool, tick = false) {
  if (s.lesson) return;
  if (s.done) {
    s.hint = null;
    return;
  }
  if (tool !== 1) {
    s.hint = s.finalLoad
      ? { code: 'Digit1', prefix: 'Box dug.', text: 'to deliver final load' }
      : onFootHint(s, tool);
    return;
  }
  if (s.wand?.handoff === 'pending') {
    s.wand.handoff = 'done';
    s.wand.strip = postLocateStrip(s);
    s.skim = null;
  }
  if (tick) experience(s);
  const hint = s.rodeo ? rodeoCue(s, releasePoint(s)) : next(s);
  if (!hint.code) {
    // Waiting for gravity or a swinging sling is an instruction to let go.
    // Don't keep opening the valve: release is distinct from a key to press.
    const d = s.drive;
    const last = s.hint?.release || s.hint?.code;
    const motion = Object.keys(d.keys).find((k) => d.keys[k] && actionFor(d, k));
    const end = s.rodeo?.id === 'pins' ? 'stick' : 'bucket';
    hint.release = motion || (actionFor(d, last) && last) || actionKey(d, end, 1);
  }
  if (s.finalLoad) {
    hint.prefix = 'Box dug.';
    if (hint.fine) hint.hold = false;
    if (!carrying(s) && !hint.release) {
      hint.prefix = 'Missed truck.';
      if (hint.axis === 'boom' && hint.sign > 0) hint.text = 'lift clear';
      if (hint.axis === 'stick') hint.text = hint.sign > 0 ? 'reach farther out' : 'pull stick in';
    } else if (hint.release) hint.text = 'Watch the dirt land';
    else if (hint.axis === 'bucket') hint.text = hint.sign > 0 ? 'dump and finish' : 'secure the load';
    else if (hint.axis === 'boom') hint.text = 'lift the load';
    else if (hint.axis === 'stick') hint.text = hint.sign > 0 ? 'reach the bed' : 'pull stick in';
    else if (hint.axis === 'swing') hint.text = 'face the truck';
  }
  s.hint = hint;
}
