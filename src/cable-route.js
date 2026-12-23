// The double-ended car shuttles on a short working block beyond the
// closure. Distances in feet, velocity along the steel rather than on XZ.
const start = 45.91,
  end = 108.21,
  slope = 0.177;
const speed = (9.5 * 5280) / 3600,
  projected = speed / Math.hypot(1, slope);
const brake = 2.152,
  leg = brake + (end - start) / projected;
const nearDwell = 5.07,
  farDwell = 3.78;
export const carRoute = {
  start,
  end,
  slope,
  speed,
  period: leg * 2 + nearDwell + farDwell,
  arrival: 3.621,
  nearDwell,
};
export function carMotion(t) {
  const { period, arrival } = carRoute;
  const cycle = Math.floor((t + leg - arrival) / period);
  const time = t + leg - arrival - cycle * period;
  const outward = time > leg + nearDwell;
  const u = outward ? time - leg - nearDwell : time;
  const left = leg - u;
  const dist =
    u < brake
      ? (0.5 * u * u) / brake
      : left < brake
        ? (end - start) / projected - (0.5 * Math.max(0, left) ** 2) / brake
        : u - 0.5 * brake;
  const rate = Math.max(0, Math.min(1, u / brake, left / brake));
  return {
    dist: outward ? start + projected * dist : end - projected * dist,
    speed: (outward ? 1 : -1) * rate * speed,
    cycle,
    outward,
    near: !outward && u > leg - 0.514,
    dwell: Math.max(0, u - leg),
    departure: outward ? u : -left - nearDwell,
  };
}

// Two pull-cord signals per stop, one while braking and one just before
// the grip closes. Index by simulation time so the menu freezes the bell.
export function hillSignal(t) {
  const { period, arrival, nearDwell } = carRoute;
  const lap = Math.floor((t - arrival + 0.771) / period);
  const phase = t - arrival + 0.771 - lap * period;
  return 2 * lap + (phase >= nearDwell + 0.336 ? 1 : 0);
}
