import * as T from 'three';
import { v, Batch, group, HALF, TAU, cos, sin, fromY } from './geometry.js';
import { BALL, RIM, WIRE, BOARD, TIRE, PIN, pinOutline } from './rodeo.js';
const cream = 0xfff5dd,
  orange = 0xff511e,
  navy = 0x143b50,
  ink = 0x171f24,
  gold = 0xffbd35,
  white = 0xfffdf3;
const horizontal = [-HALF, 0, 0];
const ringPt = (a, h, r) => v(r * sin(a), h, r * cos(a));

// The chalk is printed into the actual asphalt material so the site
// lamps, wet highlights and pavement damage apply to it too.
export function chalk(g, r) {
  const a = r.goalpost;
  function local(p, draw) {
    g.save();
    g.translate(p.x, p.z);
    g.rotate(-p.yaw);
    g.globalAlpha = 0.875;
    g.strokeStyle = '#fff6de';
    g.fillStyle = '#fff6de';
    g.lineWidth = 0.137;
    g.lineJoin = 'round';
    draw();
    g.restore();
  }
  const circle = (x, z, radius) => {
    g.beginPath();
    g.arc(x, z, radius, 0, TAU);
    g.stroke();
  };
  local(a, () => {
    if (r.id === 'dunk') {
      g.strokeRect(-3.52, -3.68, 7.04, 9.49);
      circle(0, 5.81, 2.11);
      g.beginPath();
      g.moveTo(-6.82, -3.68);
      g.lineTo(6.82, -3.68);
      g.stroke();
      g.globalAlpha = 0.166;
      g.fillStyle = '#ff5523';
      g.fillRect(-3.52, -3.68, 7.04, 9.49);
    } else if (r.id === 'tires') {
      circle(0, 0, 2.014);
      g.setLineDash([0.31, 0.18]);
      circle(0, 0, 2.44);
    } else {
      g.strokeRect(-5.09, -1.66, 10.18, 4.12);
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.moveTo(i * 1.22, 4.72 + Math.abs(i) * 0.29);
        g.lineTo(i * 1.22 - 0.272, 5.56 + Math.abs(i) * 0.29);
        g.lineTo(i * 1.22 + 0.272, 5.56 + Math.abs(i) * 0.29);
        g.fill();
      }
    }
  });
  if (r.rack)
    local(r.rack, () => {
      g.strokeRect(-2, -2, 4, 4);
      g.lineWidth = 0.08;
      g.setLineDash([0.23, 0.19]);
      g.strokeRect(-2.28, -2.28, 4.56, 4.56);
    });
}

function bunting(b, shade) {
  const x0 = 15.24,
    x1 = 36.58,
    z = -8.32;
  const pt = (t) => v(x0 + (x1 - x0) * t, 7.76 - 1.03 * 4 * t * (1 - t), z + 0.15 * sin(t * 3.5));
  for (const x of [x0, x1]) {
    b.round(x, 0.197, z, 1.62, 0.391, 1.51, 0.078, ink);
    b.cyl(x, 4.07, z, 0.072, 7.76, 0x8f938e, 8);
    for (let i = 0; i < 5; i++) b.cyl(x, 0.53 + i * 0.382, z, 0.092, 0.39, i % 2 ? cream : orange, 8);
    b.oval(x, 7.97, z, 0.141, 0.157, 0.141, gold);
    shade.plane(x, 0.017, z, 3.4, 3.4, white, horizontal);
  }
  const colors = [orange, cream, 0x098ba2, gold];
  for (let j = 0; j < 19; j++) {
    const u = pt(j / 19),
      w = pt((j + 1) / 19);
    b.line(u, w, 0.026, 0x635a41, 5);
    const a = u.clone().lerp(w, 0.08),
      c = u.clone().lerp(w, 0.88);
    const d = a.clone().lerp(c, 0.61);
    d.y -= 0.975;
    d.z += 0.16 * sin(j * 2.14);
    b.face(a, d, d.clone().add(v(0.018, 0, 0.01)), c, colors[j % 4]);
  }
}

function hoop(b, shade, parent, M, s) {
  const a = s.rodeo.goalpost,
    y = a.y,
    h = new Batch();
  h.round(0, 0.306, -BOARD - 1.42, 4.37, 0.61, 3.17, 0.15, ink);
  h.box(0, 0.662, -BOARD - 1.42, 3.6, 0.13, 2.5, navy);
  h.box(0, 3.84, -BOARD - 1.036, 0.35, 6.77, 0.34, 0x4b5d65);
  for (const i of [-1, 1]) {
    h.line(v(i * 1.46, 0.71, -BOARD - 2.59), v(0, 3.465, -BOARD - 1.036), 0.081, 0x59696b);
    h.cyl(i * 1.89, 0.343, -BOARD - 2.66, 0.309, 0.167, 0x0f171b, 12, [0, 0, HALF]);
    h.cyl(i * 2, 0.343, -BOARD - 2.66, 0.105, 0.16, cream, 8, [0, 0, HALF]);
    h.box(i * 1.7, y + 1.15, -BOARD - 0.56, 0.156, 0.15, 0.99, 0x697578);
  }
  h.box(0, y + 1.15, -BOARD - 0.89, 3.72, 0.127, 0.16, ink);
  h.round(0, y + 1.3, -BOARD, 7.1, 3.93, 0.225, 0.116, navy);
  h.round(0, y + 1.3, -BOARD + 0.086, 6.813, 3.638, 0.09, 0.045, cream);
  const red = 0xd8441b,
    z = -BOARD + 0.151;
  for (const i of [-1, 1]) {
    h.box(1.307 * i, y + 0.854, z, 0.115, 1.907, 0.019, red);
    h.box(0, y + 0.854 + i * 0.91, z, 2.698, 0.109, 0.019, red);
    h.box(3.18 * i, y + 1.29, z, 0.042, 3.33, 0.018, 0x27455c);
    h.box(0, y + 1.29 + i * 1.66, z, 6.38, 0.042, 0.018, 0x27455c);
    for (let j = -2; j <= 2; j++) {
      h.box(i * (2.224 + j * 0.116), y + 1.3, z, 0.062, 0.641, 0.018, j === 0 ? gold : navy, [0, 0, -0.365]);
    }
    h.box(i * 0.4, y + 0.013, -1.91, 0.098, 0.121, 0.812, orange);
    for (const y0 of [-0.117, 0.14])
      h.cyl(i * 0.446, y + y0, -BOARD + 0.259, 0.058, 0.115, 0x352c29, 6, [HALF, 0, 0]);
  }
  h.box(0, y, -BOARD + 0.175, 1.185, 0.468, 0.131, 0xa63219);
  h.ring(0, y, 0, RIM, WIRE, orange, horizontal, 52, 8);
  h.ring(0, y + 0.038, 0, RIM, 0.037, 0xff9333, horizontal, 52, 5);
  b.append(h, a.x, 0, a.z, a.yaw);
  shade.plane(a.x - 3.7 * sin(a.yaw), 0.021, a.z - 3.7 * cos(a.yaw), 7.8, 5, white, [-HALF, a.yaw, 0]);

  const weave = new Batch(),
    N = 16;
  const ring = [RIM, RIM * 0.92, RIM * 0.745, RIM * 0.566, RIM * 0.514];
  for (let j = 0; j < N; j++) {
    const connect = (k, offset) => ringPt(((j + offset + k * 0.5) * TAU) / N, -0.045 - k * 0.408, ring[k]);
    for (let k = 0; k < 4; k++) {
      weave.line(connect(k, 0), connect(k + 1, 0), 0.021, k === 3 ? 0xede1c6 : white, 5);
      weave.line(connect(k, 0), connect(k + 1, -1), 0.021, cream, 5);
    }
    weave.oval(...connect(0, 0).toArray(), 0.051, 0.089, 0.047, cream, null, 6, 4);
  }
  const net = weave.finish(parent, M.site, false);
  net.position.set(a.x, a.y, a.z);
  const leather = new Batch();
  leather.oval(0, 0, 0, BALL, BALL, BALL, 0xfa640f, null, 34, 19);
  const seam = 0x301c12;
  leather.ring(0, 0, 0, BALL - 0.003, 0.013, seam, horizontal, 40, 5);
  leather.ring(0, 0, 0, BALL - 0.003, 0.013, seam, null, 40, 5);
  for (const side of [-1, 1]) {
    const points = [];
    for (let j = 0; j < 30; j++) {
      const phi = (j * TAU) / 30,
        z = (0.38 + 0.236 * cos(phi * 2)) * side,
        d = Math.sqrt(1 - z * z);
      points.push(v(cos(phi) * d, sin(phi) * d, z).multiplyScalar(BALL - 0.002));
    }
    leather.cable(points, 0.014, seam, 44, 5, true);
  }
  leather.oval(0.006, 0.095, BALL - 0.015, 0.029, 0.031, 0.015, 0x692f0e);
  const ball = leather.finish(parent, M.site);
  const floor = new Batch();
  floor.plane(0, 0, 0, 1.88, 1.88, white, horizontal);
  const shadow = floor.finish(parent, M.shade, false, false);
  return () => {
    const q = s.rodeo.ball;
    ball.position.copy(q);
    ball.rotation.set(q.roll + 0.64, q.axis + 0.87, 0.31, 'YXZ');
    const pulse = q.swish == null ? 0 : Math.exp(-6 * (s.t - q.swish)) * sin((s.t - q.swish) * 22);
    net.scale.set(1 + 0.085 * pulse, 1 + 0.382 * pulse, 1 + 0.085 * pulse);
    shadow.position.set(q.x, 0.036, q.z);
    shadow.visible = q.y < 2.62;
    shadow.scale.setScalar(1 + q.y * 0.29);
  };
}

function lathe(points, b, c, n = 32) {
  const profile = points.map(([r, y]) => new T.Vector2(r, y));
  b.add(new T.LatheGeometry(profile, n), c, 0, 0, 0);
}
function rubber(accent) {
  const b = new Batch(),
    h = TIRE.thickness * 0.5;
  const points = [
    [TIRE.inner, -0.23],
    [1.046, -0.311],
    [1.258, -h],
    [1.38, -0.269],
    [1.487, -0.21],
    [1.487, 0.21],
    [1.38, 0.269],
    [1.258, h],
    [1.046, 0.311],
    [TIRE.inner, 0.23],
    [TIRE.inner, -0.23],
  ];
  lathe(points, b, 0x262933, 40);
  for (let i = 0; i < 34; i++) {
    const phi = (i * TAU) / 34;
    for (const side of [-1, 1]) {
      b.box(1.49 * sin(phi), side * 0.126, 1.49 * cos(phi), 0.22, 0.198, 0.102, i % 4 ? 0x323438 : 0x292d2f, [
        0,
        phi,
        side * 0.199,
      ]);
    }
    b.box(
      1.118 * sin(phi),
      0.317,
      1.118 * cos(phi),
      i % 4 ? 0.054 : 0.106,
      0.017,
      0.15,
      i % 4 ? 0x373738 : accent,
      [0, phi, 0],
    );
  }
  for (const side of [-1, 1]) {
    b.ring(0, side * 0.321, 0, 1.239, 0.019, accent, horizontal, 40, 4);
    b.ring(0, side * 0.271, 0, 1.394, 0.032, 0x17191b, horizontal, 40, 4);
  }
  b.ring(0, 0, 0, 1.467, 0.033, 0x222222, horizontal, 40, 4);
  return b;
}
function tireCourse(b, shade, parent, M, s) {
  const r = s.rodeo,
    a = r.goalpost,
    post = new Batch(),
    rack = new Batch();
  post.round(0, 0.116, 0, 2.67, 0.23, 2.67, 0.081, navy);
  post.cyl(0, 0.257, 0, 0.85, 0.094, 0x70767b, 14);
  for (let i = 0; i < 10; i++) post.cyl(0, 0.42 + i * 0.296, 0, TIRE.post, 0.302, i % 2 ? orange : cream, 14);
  post.cyl(0, TIRE.top - 0.083, 0, TIRE.post, 0.166, gold, 14, null, 0.114);
  for (const i of [-1, 1])
    for (const k of [-1, 1]) post.cyl(i * 1.04, 0.249, k * 1.04, 0.082, 0.097, 0xffc954, 6);
  for (const x of [-1.38, 0, 1.38]) rack.box(x, 0.097, 0, 0.33, 0.19, 3.56, 0x936237);
  for (let i = -3; i <= 3; i++) rack.box(0, 0.244, i * 0.52, 3.56, 0.109, 0.437, i % 2 ? 0xcc995f : 0xe2af77);
  for (const u of [a, r.rack]) shade.plane(u.x, 0.017, u.z, 5, 5, white, [-HALF, u.yaw, 0]);
  b.append(post, a.x, 0, a.z, a.yaw);
  b.append(rack, r.rack.x, 0, r.rack.z);
  const tires = r.tires.map((q, i) => rubber([gold, cream, 0x49bad5][i]).finish(parent, M.site));
  // Two striped webbing straps run down the outside of the attachment.
  const connector = new Batch();
  connector.cyl(0, 0, 0, 0.098, 3.19, 0x85878b, 12, [0, 0, HALF]);
  for (const side of [-1, 1]) {
    connector.cyl(1.49 * side, 0, 0, 0.146, 0.143, gold, 12, [0, 0, HALF]);
    connector.cyl(1.593 * side, 0, 0, 0.113, 0.127, 0x45372b, 6, [0, 0, HALF]);
  }
  const crosspin = connector.finish(parent, M.metal);
  const straps = [-1, 1].map((side) => {
    const c = new Batch();
    c.box(0, 0, 0, 0.164, 1, 0.094, gold);
    c.box(0, 0, 0, 0.067, 1, 0.101, orange);
    const strap = c.finish(parent, M.site, false);
    const eye = new Batch();
    eye.ring(0, 0.045, 0, 0.116, 0.039, gold, null, 12);
    eye.cyl(0, 0.219, 0, 0.096, 0.133, 0xd7ddda, 8);
    eye.box(-0.069 * side, -0.075, 0, 0.19, 0.062, 0.11, 0x3d4144);
    return { side, strap, latch: eye.finish(parent, M.metal) };
  });
  const foot = new Batch();
  foot.plane(0, 0, 0, 4.23, 4.23, white, horizontal);
  const shadow = foot.finish(parent, M.shade, false, false);
  return () => {
    r.tires.forEach((q, i) => {
      const tire = tires[i];
      tire.position.copy(q);
      const elapsed = s.t - q.landed;
      const pulse = elapsed < 1 ? Math.exp(-8 * elapsed) * sin(24 * elapsed) : 0;
      tire.scale.y = 1 - 0.082 * pulse;
      tire.rotation.y = 0.153 * i;
      tire.rotation.x = 0.035 * pulse;
    });
    const p = s.tip,
      q = r.tires[r.score];
    crosspin.position.copy(p.wrist);
    crosspin.rotation.y = p.yaw;
    const held = r.held;
    const load = held ? q : r.hook;
    const level = q?.stage === 'rack' ? Math.max(q.y, load.y) : Math.max(load.y, 0.211);
    for (const { side, strap, latch } of straps) {
      const width = (held ? 1.262 : 1.546) * side;
      const from = v(p.wrist.x + 1.49 * side * p.sideX, p.wrist.y, p.wrist.z + 1.49 * side * p.sideZ);
      const to = v(load.x + width * p.sideX, level + 0.42, load.z + width * p.sideZ);
      strap.position.copy(from).lerp(to, 0.5);
      strap.scale.y = from.distanceTo(to);
      strap.quaternion.copy(fromY(to, from));
      latch.position.copy(to);
      latch.rotation.y = p.yaw;
    }
    shadow.visible = !!(q && (held || q.stage === 'drop' || q.stage === 'miss'));
    if (shadow.visible) shadow.position.set(q.x, 0.028, q.z);
  };
}

function tenpin(red) {
  const b = new Batch(),
    enamel = red ? 0xf23c24 : 0xf8f2df;
  lathe(pinOutline, b, enamel, 24);
  for (const y of [1.529, 1.731]) b.cyl(0, y, 0, 0.176, 0.105, red ? cream : 0xe43119, 22, null, 0.169, true);
  b.cyl(0, 0.018, 0, 0.294, 0.042, 0xac9b81, 18);
  b.cyl(0, 0.01, 0, 0.186, 0.02, 0x533b29, 18);
  return b;
}
function bowling(b, shade, parent, M, s) {
  const list = s.rodeo.pins.map((q) => {
    const p = q.post,
      c = q.target ? orange : navy;
    const pedestal = new Batch();
    pedestal.cyl(0, 0.098, 0, 0.79, 0.191, ink, 14);
    pedestal.cyl(0, 1.238, 0, 0.309, 2.204, 0x967454, 16, null, 0.284);
    for (const h of [0.411, 1.767, 2.182]) {
      pedestal.cyl(0, h, 0, 0.327, 0.149, c, 16);
      pedestal.cyl(0, h + 0.09, 0, 0.324, 0.034, cream, 16);
    }
    pedestal.cyl(0, PIN.base - 0.102, 0, 0.555, 0.207, c, 24);
    pedestal.cyl(0, PIN.base - 0.064, 0, 0.563, 0.046, cream, 24);
    b.append(pedestal, p.x, 0, p.z, p.yaw);
    shade.plane(p.x, 0.025, p.z, 2.7, 2.7, white, horizontal);
    return tenpin(q.target).finish(parent, M.vehicle);
  });
  return () => {
    s.rodeo.pins.forEach((q, i) => {
      const pin = list[i];
      pin.position.copy(q);
      pin.rotation.set(q.lean, q.dir, 0, 'YXZ');
    });
  };
}
export function rodeoSite(parent, M, s) {
  const court = group(parent),
    b = new Batch(),
    shade = new Batch();
  bunting(b, shade);
  const heat = { dunk: hoop, tires: tireCourse, pins: bowling }[s.rodeo.id];
  const update = heat(b, shade, court, M, s);
  b.finish(court, M.site);
  shade.finish(court, M.shade, false, false);
  return update;
}
