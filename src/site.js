// Reusable street hardware in feet.
import * as T from 'three';
import { v, Batch, group, mesh, PI, TAU, HALF, cos, sin, lerp, clamp, tint } from './geometry.js';
import { mkrng } from './simulation.js';
import { closurePlan, roomFor } from './closures.js';

const paper = 0xe3e1d7,
  orange = 0xd55723,
  plastic = 0x252a2a,
  steel = 0x777877,
  coal = 0x191c1d;
const along = [0, 0, HALF],
  normal = [HALF, 0, 0],
  flat = [-HALF, 0, 0];

export function cone(b, shadow, x, z, rot = 0, y = 0, size = 1) {
  const k = size;
  b.box(x, y + 0.074 * k, z, 1.625 * k, 0.147 * k, 1.625 * k, 0x212323, [0, rot, 0]);
  b.cyl(x, y + 0.173 * k, z, 0.763 * k, 0.114 * k, orange, 12, null, 0.734 * k);
  const radius = (t) => (0.623 - t * 0.1975) * k;
  for (let [a, e, c] of [
    [0, 0.18, 0xd75d22],
    [0.18, 0.89, 0xdb581b],
    [0.89, 1.184, paper],
    [1.184, 1.463, orange],
    [1.463, 1.942, 0xfffaf0],
    [1.942, 2.29, 0xe56b28],
  ]) {
    b.cyl(x, y + (0.18 + (a + e) * 0.5) * k, z, radius(a), (e - a) * k, c, 16, null, radius(e), true);
  }
  b.cyl(x, y + 2.467 * k, z, 0.17 * k, 0.048 * k, 0xc3541d, 14);
  b.cyl(x, y + 2.498 * k, z, 0.109 * k, 0.028 * k, 0x47362c, 12);
  shadow.plane(x, y + 0.021, z, 2.97 * k, 2.92 * k, 0xffffff, flat);
}
function barrier(b, shade, x, z, length, yaw, c = orange) {
  const local = new Batch();
  const half = length * 0.5;
  // Battered concrete Jersey barrier with feet, lifting recesses and reflectors.
  local.box(0, 0.281, 0, length, 0.43, 1.97, c);
  local.box(0, 0.797, 0, length - 0.062, 0.66, 1.219, c);
  for (let s of [-1, 1]) {
    local.box(0, 0.769, s * 0.686, length, 0.77, 0.223, tint(c, 0.91), [-0.61 * s, 0, 0]);
    local.box(0, 0.265, s * 1.002, length, 0.097, 0.038, tint(c, 0.41));
    for (let j of [-1, 1]) {
      local.box(j * length * 0.294, 0.166, s * 0.984, 0.842, 0.332, 0.084, 0x342f29);
      local.box(j * (half - 0.586), 2.22, s * 0.402, 0.543, 0.177, 0.072, c === orange ? paper : orange);
    }
    for (let i = -2; i <= 2; i++)
      local.box(i * length * 0.172, 1.58, 0.412 * s, 0.089, 1.076, 0.079, tint(c, 0.78));
    local.box(s * (half + 0.094), 1.618, 0, 0.17, 0.482, 0.439, tint(c, 0.445));
  }
  local.box(0, 1.753, 0, length - 0.024, 1.553, 0.837, c);
  local.box(0, 2.547, 0, length - 0.091, 0.105, 0.712, tint(c, 1.18));
  local.cyl(0, 2.601, 0, 0.186, 0.108, tint(c, 0.72), 10);
  b.append(local, x, 0, z, yaw);
  shade.plane(x, 0.034, z, length * 1.56, 4.13, 0xffffff, [-HALF, yaw, 0]);
}
function plateStack(b, shade, r, x, z) {
  for (let i = 0; i < 4; i++) {
    const yaw = 0.037 * r() - 0.021;
    const xx = x + 0.29 * (r() - 0.5),
      zz = z + 0.28 * (r() - 0.5),
      y = 0.149 + i * 0.158;
    b.box(xx, y, zz, 4.8, 0.132, 8.92, i === 3 ? 0x635446 : 0x494642, [0, yaw, 0]);
    for (let s of [-1, 1]) {
      b.box(xx + s * 2.381, y, zz, 0.051, 0.131, 8.834, 0x363331, [0, yaw, 0]);
      b.box(xx, y + 0.02, zz + s * 4.47, 4.65, 0.11, 0.053, 0x3d3936, [0, yaw, 0]);
    }
    if (i === 3) {
      for (let s of [-1, 1]) {
        b.cyl(xx, y + 0.079, zz + s * 3.969, 0.151, 0.031, 0x262728, 10);
        b.ring(xx, y + 0.099, zz + s * 3.969, 0.16, 0.014, 0x8b7663, normal, 12, 3);
      }
      for (let j = 0; j < 18; j++)
        b.box(
          xx + r() * 4 - 2,
          y + 0.075,
          zz + r() * 7 - 3.5,
          0.023,
          0.014,
          0.29 + r() * 0.71,
          tint(0x9c815f, 0.43 + 0.4 * r()),
          [0, r() * 0.316, 0],
        );
    }
  }
  shade.plane(x, 0.043, z, 8.62, 13.164, 0xffffff, flat);
}
export function accessCover(b, x, z, y = 0, r = 1.28) {
  b.cyl(x, y + 0.024, z, r * 1.12, 0.04, 0x464642, 28);
  b.cyl(x, y + 0.056, z, r, 0.045, 0x292c2b, 28);
  b.ring(x, y + 0.086, z, r * 0.94, 0.035, 0x59564d, normal, 27, 5);
  b.ring(x, y + 0.096, z, r * 0.593, 0.023, 0x665f53, normal, 24, 4);
  for (let j = 0; j < 18; j++) {
    const a = (j * TAU) / 18;
    b.box(x + 0.769 * r * cos(a), y + 0.097, z + 0.769 * r * sin(a), r * 0.148, 0.038, 0.073, 0x111411, [
      0,
      -a,
      0,
    ]);
  }
  for (let i = -3; i <= 3; i++) {
    const w = r * (0.89 - i * i * 0.033);
    b.box(x, y + 0.103, z + i * r * 0.127, w, 0.022, 0.053, 0x5a5750);
  }
}
function lightTower(b, lamps, shade, x, z, h, F, side) {
  const c = F.dark || F.rain ? 0xffd082 : 0xeac78e;
  for (let s of [-1, 1]) {
    b.beam(v(x, 0.157, z + 1.21 * s), v(x, 2.182, z), 0.161, 0.144, plastic);
    b.beam(v(x + 1.052 * s, 0.157, z - 0.914), v(x, 2.182, z), 0.166, 0.136, plastic);
    b.box(x + 1.056 * s, 0.114, z - 0.909, 0.373, 0.17, 0.45, coal);
  }
  b.cyl(x, h * 0.5, z, 0.103, h, 0x555859, 10);
  for (let y of [2.25, 4.42, h - 0.948]) b.cyl(x, y, z, 0.154, 0.257, plastic, 9);
  b.box(x, h - 0.26, z, 2.66, 0.176, 0.191, plastic);
  b.box(x, 0.78, z, 1.691, 1.13, 1.103, 0xb58134);
  b.box(x, 0.215, z, 1.871, 0.243, 1.32, plastic);
  for (let i = 0; i < 4; i++) b.box(x, 0.59 + i * 0.125, z - 0.561 * side, 1.042, 0.061, 0.034, 0x373734);
  for (let s of [-1, 1]) {
    const xx = x + 0.747 * s;
    const tilt = [-0.162 * side, -0.165 * s, 0];
    b.box(xx, h + 0.425, z, 1.174, 1.036, 0.483, plastic, tilt);
    for (let dz of [-1, 1]) lamps.box(xx, h + 0.47, z + 0.26 * dz, 0.96, 0.783, 0.095, c, tilt);
    b.box(xx, h + 0.425, z, 1.242, 0.086, 0.592, 0x857053, tilt);
  }
  shade.plane(x, 0.03, z, 4.27, 4.736, 0xffffff, flat);
}

// Use the same curbside footprint in both lenses. Rotating a completed
// batch lets the legs, bolts, reflectors and shadows share one yaw.
function marker(b, light, shade, x, z, yaw, kind, sign, lit) {
  const kit = new Batch(),
    bulbs = new Batch();
  if (kind === 'barrel') {
    // Weighted traffic drum with a rubber foot and ribbed sleeves.
    kit.cyl(0, 0.117, 0, 1.093, 0.234, coal, 12);
    kit.cyl(0, 0.277, 0, 0.944, 0.132, plastic, 16);
    for (const [y, h, r, c] of [
      [0.318, 0.347, 0.901, orange],
      [0.665, 0.498, 0.854, paper],
      [1.163, 0.501, 0.825, orange],
      [1.664, 0.48, 0.798, paper],
      [2.144, 0.496, 0.764, orange],
      [2.64, 0.392, 0.724, paper],
      [3.032, 0.141, 0.698, orange],
    ]) {
      kit.cyl(0, y + h * 0.5, 0, r, h, c, 18, null, r - 0.025, true);
      kit.cyl(0, y + 0.021, 0, r + 0.025, 0.063, 0xc25421, 18, null, r + 0.023, true);
    }
    kit.cyl(0, 3.17, 0, 0.705, 0.116, orange, 18, null, 0.57);
    for (const side of [-1, 1]) kit.box(0.342 * side, 3.311, 0, 0.101, 0.271, 0.178, orange);
    kit.box(0, 3.449, 0, 0.77, 0.108, 0.216, orange);
    if (lit) {
      kit.cyl(0, 3.58, 0, 0.223, 0.204, plastic, 12);
      bulbs.cyl(0, 3.804, 0, 0.166, 0.261, 0xffa027, 14, null, 0.142);
      kit.cyl(0, 3.949, 0, 0.153, 0.041, 0x864324, 14);
    }
  } else {
    // Flexible lane delineator. The alternating widths are intentional.
    kit.cyl(0, 0.126, 0, 0.731, 0.199, plastic, 8, null, 0.684);
    kit.cyl(0, 0.281, 0, 0.29, 0.149, 0xce5122, 12);
    kit.cyl(0, 1.774, 0, 0.151, 3.011, orange, 12, null, 0.164);
    for (const k of [2.061, 2.517, 2.967]) kit.cyl(0, k, 0, 0.169, 0.236, 0xfff7ef, 12, null, 0.168, true);
    kit.cyl(0, 3.282, 0, 0.131, 0.023, 0x6e290a, 12);
  }
  b.append(kit, x, 0, z, yaw);
  light.append(bulbs, x, 0, z, yaw);
  shade.plane(x, 0.031, z, 3.992, 3.992, 0xffffff, flat);
}
function folding(b, light, shade, x, z, width, yaw, sign, F) {
  const legs = new Batch(),
    bulbs = new Batch();
  const foot = width * 0.366,
    wood = F.hill || F.dusk ? 0xaa8661 : 0xcfcac2;
  for (const s of [-1, 1]) {
    const px = foot * s;
    for (const k of [-1, 1]) {
      legs.beam(v(px, 0.061, 1.043 * k), v(px, 3.805, 0.097 * k), 0.167, 0.167, wood);
      legs.box(px, 0.16, k * 0.976, 0.264, 0.234, 0.413, plastic);
    }
    legs.cyl(px, 3.681, 0, 0.084, 0.462, 0x676456, 9, normal);
    legs.box(px, 0.112, 0, 0.253, 0.113, 2.682, plastic);
  }
  for (const [y, d] of [
    [1.261, 0.842],
    [3.074, 0.398],
  ]) {
    legs.box(0, y, d, width, 0.716, 0.136, paper);
    legs.box(0, y - 0.341, d + 0.072, width, 0.048, 0.043, 0x9a907e);
    // Cut the stripes to the top and bottom of the sheet.
    const n = Math.ceil(width / 0.89),
      step = width / n,
      skew = 0.334;
    for (let j = 0; j < n; j++) {
      const px = -width * 0.5 + 0.025 + j * step,
        c = d + 0.071;
      legs.face(
        v(px, y - 0.337, c),
        v(px + step * 0.471, y - 0.337, c),
        v(px + step * 0.471 + skew, y + 0.341, c),
        v(px + skew, y + 0.341, c),
        orange,
      );
    }
    for (let s of [-1, 1]) legs.cyl(foot * s, y, d + 0.09, 0.05, 0.044, steel, 8, normal);
  }
  legs.box(-foot, 3.902, 0, 0.137, 0.446, 0.101, steel);
  legs.cyl(-foot, 4.192, 0, 0.333, 0.221, 0x533720, 14, normal);
  bulbs.cyl(-foot, 4.192, 0.115, 0.254, 0.06, 0xff9e25, 14, normal);
  const turn = yaw + (sign > 0 ? PI : 0);
  b.append(legs, x, 0, z, turn);
  light.append(bulbs, x, 0, z, turn);
  shade.plane(x, 0.038, z, width * 1.61, 3.731, 0xffffff, [-HALF, yaw, 0]);
}

function diamond(b, shade, x, z, yaw) {
  // Own stencil, cut from the same meshes as the other work equipment.
  const vms = new Batch(),
    slant = [0, 0, PI * 0.25],
    ink = 0x201f1d;
  vms.box(0, 2.714, 0, 0.164, 5.393, 0.164, 0x817b67);
  for (let s of [-1, 1]) {
    vms.beam(v(0, 1.943, 0), v(0.92 * s, 0.189, -0.68), 0.161, 0.143, 0x656662);
    vms.box(0.744 * s, 0.113, -0.173, 0.441, 0.19, 2.497, coal, [0, 0.226 * s, 0]);
  }
  const y = 4.151;
  for (const [d, w, c] of [
    [0.101, 2.487, 0xcb5720],
    [0.161, 2.342, ink],
    [0.174, 2.216, 0xf28428],
  ])
    vms.box(0, y, d, w, w, 0.066, c, slant);
  const dot = (a, h) => v(a, y + h, 0.235);
  function line(a, h, u, k, w) {
    vms.beam(dot(a, h), dot(u, k), w, 0.039, ink);
  }
  // Bent knees, hard hat and a short spade.
  vms.cyl(-0.241, y + 0.633, 0.236, 0.166, 0.043, ink, 12, normal);
  line(-0.462, 0.688, -0.013, 0.688, 0.046);
  line(-0.175, 0.471, 0.291, 0.211, 0.277);
  line(0.211, 0.259, 0.47, -0.489, 0.126);
  line(0.229, 0.21, -0.099, -0.102, 0.143);
  line(-0.055, -0.063, -0.109, -0.756, 0.136);
  line(-0.201, 0.391, -0.466, 0.123, 0.097);
  line(-0.466, 0.123, -0.166, 0.019, 0.09);
  line(0.067, 0.41, -0.001, 0.223, 0.109);
  line(-0.003, 0.26, -0.453, -0.097, 0.107);
  line(-0.742, -0.372, 0.439, 0.415, 0.062);
  line(-0.902, -0.432, -0.62, -0.312, 0.183);
  vms.rock(-0.673, y - 0.532, 0.253, 0.36, 0.147, 0.038, ink);
  b.append(vms, x, 0, z, yaw);
  shade.plane(x, 0.032, z, 4.611, 3.411, 0xffffff, flat);
}

export function workZone(g, M, kit, F, sign, seed = 7157, job) {
  const b = new Batch(),
    light = new Batch(),
    shade = new Batch();
  const r = mkrng(seed ^ 0x37051);
  const stage = closurePlan(F, sign, seed, job);
  const lit = F.dark || F.rain || F.fog || F.hill || F.dusk;
  for (const { kind, x, z, yaw, size, color } of stage) {
    switch (kind) {
      case 'cone':
        cone(b, shade, x, z, yaw, 0, size);
        break;
      case 'board':
        folding(b, light, shade, x, z, size, yaw, sign, F);
        break;
      case 'rail':
        barrier(b, shade, x, z, size, yaw, color);
        break;
      case 'diamond':
        diamond(b, shade, x, z, yaw);
        break;
      default:
        marker(b, light, shade, x, z, yaw, kind, sign, lit);
    }
  }
  if (sign < 0) {
    // Behind the tracks. The shallow stagger leaves a lane clear to
    // the garages and closes the double yellow at the rear of the site.
    for (const x of [15.9, 20.1, 30.33, 35.1]) {
      cone(b, shade, x, 30.65 + 2 * r(), 0.32 * r(), 0, 0.96 + 0.1 * r());
    }
    folding(b, light, shade, 25.37, 31.73, 5.61, -0.078, 1, F);
    marker(b, light, shade, 35.97, 25.54, 0.14, 'barrel', 1, lit);
    marker(b, light, shade, 16.44, 25.87, -0.03, 'barrel', 1, lit);
    const free = (x, z, w) => !job?.base?.endless || roomFor(job, x, z, w);
    if (free(44.29, 0.41, 3.18)) plateStack(b, shade, r, 44.29, 0.41);
    if (!F.hv) plateStack(b, shade, r, 40.927, -13.9);
    if (lit) {
      const tower = F.hv ? 36.34 : 37.74;
      const x = free(tower, -18.918, 2.45) ? tower : free(12.11, -18.918, 2.45) ? 12.11 : 33.44;
      lightTower(b, light, shade, x, -18.918, 8.52, F, sign);
    }
    accessCover(b, 15.8, -9.747, 0.012, 1.18);
  } else {
    if (lit) {
      lightTower(b, light, shade, 39.649, 11.893, 8.812, F, sign);
      lightTower(b, light, shade, 5.819, 7.812, 8.26, F, sign);
    }
    accessCover(b, 14.317, 12.352, 0.006, 1.332);
    plateStack(b, shade, r, 39.97, 21.761);
  }
  b.finish(g, M.site, true, true);
  light.finish(g, M.lamps, false, false);
  shade.finish(g, M.shade, false, false);
}
