// Mission places a shallow starter cut over the *paint*. The crew has
// removed the road surface. Neither the pocket nor the coach has a way
// to read the actual location or depth of the buried crossing.
import { setHeight, row, column, cellX, cellZ, NX, PREP } from './field.js';
import { RIG, fromHouse } from './machine.js';
import { clip } from './controls.js';

export const SIGHT_TOLERANCE = 0.039;
export const pocket = { depth: 1.46, halfWidth: 3, start: -0.92, end: 6.8 };
export function valveOpening(f, mark) {
  const { depth, halfWidth, start, end } = pocket;
  for (let r = row(start); r <= row(end); r++) {
    const z = cellZ(r * NX);
    if (z <= start || z >= end) continue;
    for (let c = column(mark.x - halfWidth); c <= column(mark.x + halfWidth); c++) {
      if (Math.abs(cellX(c) - mark.x) >= halfWidth) continue;
      setHeight(f, r * NX + c, -depth, PREP);
    }
  }
  f.initialNet = f.net;
}

// Follow a boom-only arc in Pro. Junior moves straight down. Preview the
// center of the teeth at a nominal six inches into the floor. This is a
// sight for the operator, never an automatic movement or a depth stop.
export function lowerSight(base, pose, mark, junior) {
  const y = -pocket.depth - 0.5;
  const d = pose.fore - RIG.forward;
  const dist2 = d * d + (pose.y - RIG.height) ** 2 - (y - RIG.height) ** 2;
  const fore = junior || pose.y < y ? pose.fore : RIG.forward + Math.sqrt(Math.max(0, dist2));
  const aim = Math.atan2(RIG.right, fore) - Math.asin(clip((mark.x - base.x) / Math.hypot(RIG.right, fore)));
  const delta = aim - pose.yaw;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  const point = fromHouse(base, pose.yaw, fore, -pocket.depth);
  return { turn, point, offset: point.x - mark.x, fore };
}
