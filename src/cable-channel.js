// A section through the grip slot, ending in a transverse view of the
// rope running over a grooved pulley. Dimensions here are schematic.
import * as T from 'three';
import { Batch, group, v, PI, HALF, TAU, sin, cos, tint, max, min } from './geometry.js';
import { hillStreet } from './hillside.js';
import { carRoute } from './cable-route.js';
const front = [0, PI, 0],
  axle = [HALF, 0, 0],
  across = [0, 0, -HALF];
const rust = 0x855239,
  steel = 0x9a8669,
  shadow = 0x2c2624,
  rim = 0xe8b068;
export const machinery = { x: hillStreet.down + 1.693, d: 9.729, w: 2.432, h: 2.281, r: 1.121 };
export function slotOpening(p) {
  // Give the inspection opening a continuous shoulder into the narrow slot.
  return {
    id: 'vault',
    x: hillStreet.down,
    d: (p.d - 1.377) * 0.5,
    hw: 0.519,
    hh: (p.d - 1.377) * 0.5,
    rad: 0.134,
    color: p.color,
  };
}
export function channel(g, M, b, bright, halo, p, profile) {
  const { x, d, hw, hh } = p;
  const y = -d,
    cx = hillStreet.down;
  const start = max(profile[Math.floor(cx * 4)] || 0, profile[Math.floor(cx * 4) - 1] || 0);
  const roof = d - hh + 0.16;
  const span = max(0, roof - start);
  const slotMid = -start - span * 0.5;
  const spokeY = y - 0.336,
    radius = machinery.r,
    ropeY = spokeY + radius + 0.083;
  // The narrow neck sits behind the exposed utilities. Its upper casting
  // only appears where the original street wasn't lifted out by a bucket.
  b.box(cx, slotMid, 0.536, 0.872, span, 0.126, shadow);
  for (let s of [-1, 1]) {
    b.box(cx + s * 0.337, slotMid, 0.062, 0.16, span, 1.15, 0x7c7263);
    bright.box(cx + s * 0.249, slotMid, -0.521, 0.032, span, 0.044, tint(rim, 0.66));
    if (start === 0) {
      b.box(cx + s * 0.229, -0.125, -1.1, 0.289, 0.248, 2.46, 0x836f5e);
      bright.box(cx + s * 0.229, -0.032, -2.347, 0.313, 0.045, 0.019, 0xd3b891);
    }
    for (let n = 0; n < span - 0.67; n += 1.381) {
      b.box(cx + s * 0.29, -roof + 0.476 + n, -0.536, 0.238, 0.192, 0.241, steel);
      bright.box(cx + s * 0.29, -roof + 0.502 + n, -0.669, 0.24, 0.035, 0.023, 0x886346);
    }
  }
  b.box(x, y, 0.76, hw * 2, hh * 2, 0.317, 0x201812);
  b.box(x, y - hh + 0.34, -0.398, hw * 2 - 0.093, 0.422, 2.633, 0x655549);
  b.box(x + 0.519, y + hh - 0.289, -0.398, hw * 2 - 1.179, 0.443, 2.633, 0x807160);
  for (let s of [-1, 1]) {
    const side = x + s * (hw - 0.277);
    b.box(side, y, -0.671, 0.367, hh * 2 - 0.39, 2.193, 0x6d5742);
    b.box(side, y + 0.031, -1.856, 0.193, hh * 2 - 0.43, 0.157, rust);
    bright.box(side - s * 0.083, y + 0.031, -1.952, 0.035, hh * 2 - 0.49, 0.038, tint(rim, 0.426));
    for (let j = 0; j < 5; j++) b.cyl(side, y - 1.411 + 0.704 * j, -1.984, 0.071, 0.075, steel, 6, axle);
    const foot = v(x + s * 0.992, y - hh + 0.411, -1.202);
    b.beam(foot, v(x, spokeY, -1.213), 0.267, 0.312, steel);
    b.box(foot.x, foot.y, -1.129, 0.721, 0.211, 0.981, rust);
  }
  b.cyl(x, spokeY, -1.147, 0.221, 2.492, shadow, 16, axle);
  b.cyl(x, spokeY, -2.372, 0.301, 0.252, steel, 8, axle);
  b.cyl(x, spokeY, -2.542, 0.155, 0.122, rust, 6, axle);
  for (let k = 0; k < 6; k++) {
    const a = (k * TAU) / 6;
    bright.cyl(x + 0.224 * cos(a), spokeY + 0.224 * sin(a), -2.501, 0.031, 0.066, tint(rim, 0.714), 6, axle);
  }
  const wheel = group(g, x, spokeY, -1.861);
  wheel.name = 'Cable sheave';
  const casting = new Batch(),
    trim = new Batch();
  casting.cyl(0, 0, 0, 0.389, 0.49, steel, 20, axle);
  casting.cyl(0, 0, 0, radius, 0.321, 0x774227, 40, axle, radius, true);
  for (let s of [-1, 1]) {
    casting.ring(0, 0, s * 0.136, radius - 0.076, 0.111, rust, null, 36, 7);
    trim.ring(0, 0, s * 0.188, radius - 0.032, 0.027, rim, null, 36, 5);
    casting.ring(0, 0, s * 0.152, radius - 0.177, 0.054, steel, null, 36, 5);
  }
  for (let k = 0; k < 7; k++) {
    const a = (TAU * k) / 7;
    const tip = v(0.981 * sin(a), 0.981 * cos(a), 0);
    casting.beam(v(), tip, 0.129, 0.168, steel);
    const pin = tip.clone().multiplyScalar(0.791);
    casting.cyl(pin.x, pin.y, -0.109, 0.061, 0.11, 0xb96b38, 6, axle);
    trim.cyl(pin.x, pin.y, -0.162, 0.037, 0.025, 0x955a34, 6, axle);
  }
  casting.finish(wheel, M.metal, false, false);
  trim.finish(wheel, M.lamps, false, false);
  // The arrows of twisted wire move continuously even while the grip is
  // open and the car waits. Use the same velocity for the pulley's rim.
  const rope = new Batch(),
    time = { value: 0 };
  rope.cyl(x, ropeY, -1.851, 0.117, hw * 2 + 0.093, 0xffffff, 14, across);
  const wire = new T.ShaderMaterial({
    uniforms: { positionFt: time },
    vertexShader:
      'varying vec3 cable; varying vec3 n; void main(){cable=position; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      uniform float positionFt;
      varying vec3 cable; varying vec3 n;
      void main(){
        float angle=atan(n.y,n.z);
        float turn=6.2831853*(cable.x-positionFt);
        float strand=.5+.5*cos(3.*turn+angle*4.);
        float sheen=pow(.5+.5*cos(turn+angle),3.);
        float rim=clamp(dot(normalize(n),vec3(0.,.81,-.58)),0.,1.);
        vec3 tone=mix(vec3(.084,.061,.039),vec3(1.,.775,.432),.73*strand+.27*sheen);
        gl_FragColor=vec4(tone*(.147+.85*rim),1.);
        #include <colorspace_fragment>
      }`,
  });
  rope.finish(g, wire, false, false);
  halo.plane(x, ropeY, -2.688, 5.64, 2.318, 0xffac4c, front);
  return (t) => {
    const ft = t * carRoute.speed;
    wheel.rotation.z = (-ft / radius) % TAU;
    time.value = ft % 1;
  };
}
