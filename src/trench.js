import { height } from './field.js';
import { rodeoSite, chalk } from './rodeo-site.js';
import { practiceSite } from './practice-site.js';
import { workSurface } from './street-cut.js';
import { paintPlan, alongMark, valveMark } from './markings.js';
import { barrelFinish } from './cut-earth.js';
import * as T from 'three';
import {
  v,
  group,
  mesh,
  Batch,
  canvas,
  texture,
  rgb,
  tint,
  HALF,
  PI,
  TAU,
  sin,
  cos,
  min,
  max,
  clamp,
} from './geometry.js';
import { PAINT, WORD } from './content.js';
import { mkrng } from './simulation.js';

export const FAR_LIP = -2.2,
  NEAR_LIP = 5.93;
const markWidth = 50,
  markStart = -12,
  markEnd = 10;
const paintColors = {
  G: '#ffda16',
  STM: '#ffd622',
  W: '#389aff',
  HP: '#479aff',
  E: '#ff503a',
  S: '#45bc60',
  C: '#ff8623',
};

export function workBounds(S) {
  if (S.box) return [S.box.x1, S.box.x2];
  if (!S.target?.mark) return [20, 34];
  const m = S.target.mark.x;
  return [Math.max(16.55, m - 3.6), m + 3.6];
}

function roadPaint(S) {
  const r = mkrng(S.seed + 105),
    k = 40;
  const image = canvas(markWidth * k, (markEnd - markStart) * k, (g) => {
    g.scale(k, k);
    g.translate(0, -markStart);
    function line(x1, y1, x2, y2, c, width = 0.1, alpha = 0.95) {
      g.strokeStyle = c;
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.lineCap = 'round';
      const len = Math.hypot(x1 - x2, y1 - y2),
        n = Math.ceil(len * 4);
      g.beginPath();
      g.moveTo(x1, y1);
      for (let i = 1; i < n; i++)
        g.lineTo(
          x1 + ((x2 - x1) * i) / n + (r() - 0.5) * 0.045,
          y1 + ((y2 - y1) * i) / n + (r() - 0.5) * 0.045,
        );
      g.lineTo(x2, y2);
      g.stroke();
      g.fillStyle = c;
      g.globalAlpha = 0.38;
      for (let i = 0; i < len * 110; i++) {
        const pct = r();
        g.fillRect(
          x1 + (x2 - x1) * pct + (r() - 0.5) * 0.25,
          y1 + (y2 - y1) * pct + (r() - 0.5) * 0.25,
          0.024,
          0.024,
        );
      }
    }
    const [l, rgt] = workBounds(S);
    const rear = S.box?.z1 ?? FAR_LIP,
      front = S.box?.z2 ?? NEAR_LIP;
    if (S.box) {
      for (const x of [l, rgt]) line(x, rear - 0.2, x, front + 0.23, '#fffdeb', 0.158);
      for (const z of [rear - 0.2, front + 0.2]) {
        line(l - 0.23, z, rgt + 0.23, z, '#fffdeb', 0.158);
        for (const x of [l, rgt]) {
          const side = x === l ? -1 : 1;
          line(x + side * 0.23, z, x + side * 0.95, z, '#fffdeb', 0.064, 0.82);
        }
      }
    } else if (S.target?.mark) valveMark(S.target.mark, line);
    // On the training cut the crew has marked the waste side of the
    // saw line in white. The stripes live on the actual asphalt triangles,
    // so each bite takes the matching part of the mark away.
    if ((S.spec.kind === 'lesson' || S.base.id === 'grade') && S.box) {
      const far = rear + 0.084,
        near = front - 0.04;
      const jitter = mkrng(S.seed + 666);
      g.save();
      g.beginPath();
      g.rect(l + 0.113, far, rgt - l - 0.226, near - far);
      g.clip();
      g.strokeStyle = '#fffbe6';
      g.lineCap = 'round';
      for (let x = l - 6; x < rgt + 0.2; x += 1.69) {
        const angle = 0.713 + 0.066 * jitter();
        const phase = 0.15 * jitter();
        for (let j = 0; j < 15; j++) {
          g.globalAlpha = 0.35 + jitter() * 0.23;
          g.lineWidth = 0.076 + jitter() * 0.028;
          g.beginPath();
          for (let u = 0; u <= 4; u++) {
            const dz = ((j + u / 4) * (near - far)) / 15;
            const tx = x + phase + dz * angle + 0.04 * (jitter() - 0.5);
            if (u === 0) g.moveTo(tx, far + dz);
            else g.lineTo(tx, far + dz);
          }
          g.stroke();
        }
      }
      g.restore();
    }
    const labels = paintPlan(S);
    const paint = (m) => paintColors[m.c] || PAINT[m.c];
    for (const { m, x: tx, z } of labels) {
      const x = m.x,
        c = paint(m);
      const offset = Math.abs(x - tx) > 0.59;
      if (offset) {
        line(x, -11.98, x, 8.8, c, 0.155);
        line(x, z + 0.232, tx, z + 0.232, c, 0.103);
        const dir = Math.sign(tx - x);
        for (const side of [-1, 1]) line(x + 0.421 * dir, z + 0.232 + side * 0.273, x, z + 0.232, c, 0.104);
      } else {
        line(x, -11.98, x, z - 1.46, c, 0.16);
        line(x, z + 0.33, x, 8.8, c, 0.155);
      }
      for (const zz of [z + 0.533, 7.7]) {
        line(x - 0.38, zz - 0.5, x, zz + 0.04, c, 0.12);
        line(x + 0.38, zz - 0.5, x, zz + 0.04, c, 0.12);
      }
      line(x - 0.38, 8.72, x + 0.4, 8.72, c, 0.14);
    }
    for (const { m, x, z, width, nearEdge } of labels) {
      const c = paint(m),
        str = WORD[m.c] || m.c;
      g.save();
      g.translate(x, z);
      g.rotate((r() - 0.5) * 0.076);
      g.scale(1 / k, 1 / k);
      g.clearRect(-(width * 0.5 + 0.053) * k, -1.19 * k, (width + 0.106) * k, 1.28 * k);
      g.fillStyle = c;
      g.textAlign = 'center';
      g.font = '900 55px Arial, sans-serif';
      g.strokeStyle = '#121318';
      g.lineJoin = 'round';
      g.lineWidth = 5;
      g.globalAlpha = 0.67;
      g.strokeText(str, 0, 0, width * k);
      g.globalAlpha = 1;
      g.fillText(str, 0, 0, width * k);
      g.restore();
      // A second label beside the line remains visible during the cut.
      if (S.i < 3 || m.c === 'G' || (nearEdge && m.c === 'E')) {
        // Reserve a second paint word on the operator side. Neither
        // the survey ribbon nor the first bite can take a letter.
        const dz =
          S.box && m.x > S.box.x1 && m.x < S.box.x2
            ? Math.min(7.02, S.box.z2 + 2.97)
            : S.target?.mark === m
              ? 5.596
              : nearEdge
                ? 2.716
                : labels.find((p) => p.m !== m && Math.abs(p.m.x - m.x) < 1.66 && p.m.x > m.x)
                  ? 1.37
                  : 4.36;
        const repeatX = alongMark(S.box, { m, nearEdge }, S);
        if (nearEdge && Math.abs(repeatX - m.x) > 1.59)
          line(repeatX + 0.22, dz + 0.191, m.x, dz + 0.191, c, 0.096);
        g.save();
        g.translate(repeatX, dz);
        g.rotate(-Math.PI * 0.5 + (r() - 0.5) * 0.064);
        g.scale(1 / k, 1 / k);
        g.fillStyle = c;
        g.textAlign = 'left';
        g.font = '900 34px Arial, sans-serif';
        g.strokeStyle = '#141819';
        g.lineJoin = 'round';
        g.lineWidth = 3;
        g.globalAlpha = 0.61;
        g.strokeText(str, 0, 24, 142);
        g.globalAlpha = 0.97;
        g.fillText(str, 0, 24, 142);
        g.restore();
      }
    }
    if (S.rodeo) chalk(g, S.rodeo);
    g.resetTransform();
    g.globalAlpha = 1;
    const data = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
    for (let i = 3; i < data.data.length; i += 4)
      if (data.data[i]) data.data[i] *= r() < 0.076 ? 0.2 : 0.86 + r() * 0.24;
    g.putImageData(data, 0, 0);
  });
  return texture(image, { aniso: 8 });
}

function topFace(b, x0, x1, z0, z1, paint = false, y = 0, c = 0xffffff, scale = 11) {
  const uv = paint
    ? [
        x0 / markWidth,
        (markEnd - z1) / (markEnd - markStart),
        x1 / markWidth,
        (markEnd - z0) / (markEnd - markStart),
      ]
    : [x0 / scale, -z1 / scale, x1 / scale, -z0 / scale];
  b.face(v(x0, y, z1), v(x1, y, z1), v(x1, y, z0), v(x0, y, z0), c, uv);
}
const strataColors = {
  asphalt: 0x757274,
  fill: 0xb1895d,
  rubble: 0x91634c,
  dune: 0xd5ae74,
  cove: 0x8a7252,
  mud: 0x5e6a65,
  rock: 0xa7937b,
};
function colorAt(S, depth) {
  return strataColors[S.strata.find(([d]) => depth < d)?.[1] || 'fill'];
}

export function pipes(parent, S, M) {
  const groupP = group(parent);
  const shown = [];
  const rear = -10,
    front = 9;
  const finish = barrelFinish(M, S.scene, rear, front, S.spec.tools.includes(2));
  for (const o of S.objs) {
    if (o.find) continue;
    const b = new Batch(),
      x = o.x,
      y = -o.d,
      c = paintColors[o.mark?.c] || '#867566';
    const length = front - rear + 0.15,
      cen = (rear + front) / 2;
    if (o.shape === 'duct') {
      b.box(x, y, cen, o.w, o.h, length, 0x8b8174);
      // Cast duct lids have narrow contraction joints and two worn
      // bands of identifying pigment on the top surface.
      const top = y + o.h * 0.5;
      const wear = mkrng(S.seed ^ 0x17be3625);
      for (let z = rear + 0.735; z < front; z += 1.261) {
        b.box(x, top + 0.002, z, o.w, 0.009, 0.027, 0x594f48);
        for (const side of [-1, 1])
          for (let j = 0; j < 5; j++) {
            const a = z + 0.17 + j * 0.244;
            if (a > front - 0.15 || wear() < 0.087) continue;
            b.box(
              x + side * (0.521 + wear() * 0.017),
              top + 0.003,
              a,
              0.127 + wear() * 0.029,
              0.011,
              0.14 + 0.105 * wear(),
              tint(c, 0.69 + 0.25 * wear()),
            );
          }
      }
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++)
          b.cyl(x + (i - 1) * 0.56, y + (j - 0.5) * 0.62, cen, 0.218, length + 0.2, c, 12, [HALF, 0, 0]);
    } else {
      const r = o.r || 0.55;
      b.cyl(x, y, cen, r, length, c, 24, [HALF, 0, 0]);
      const at = mkrng(S.seed + Math.round(o.x * 100));
      for (let k = 0; k < 11; k++) {
        const z = rear + at() * length;
        b.cyl(x, y, z, r * 1.016, 0.021 + at() * 0.053, tint(c, 0.49 + at() * 0.32), 24, [HALF, 0, 0]);
      }
      for (let z of [-1.66, 1.72, 4.72]) {
        for (let j = 0; j < 23; j++) {
          const theta = (at() - 0.5) * 3.31,
            dx = sin(theta) * r * 1.017,
            dy = cos(theta) * r * 1.017;
          const zz = z + (at() > 0.5 ? 1 : -1) * (0.119 + at() * 0.19);
          b.line(
            v(x + dx, y + dy, z),
            v(x + dx, y + dy, zz),
            0.008 + 0.012 * at(),
            tint(c, 0.272 + at() * 0.361),
            4,
          );
        }
        b.cyl(x, y, z, r * 1.103, 0.214, tint(c, 0.63), 24, [HALF, 0, 0]);
        for (const dz of [-0.119, 0.119]) b.ring(x, y, z + dz, r * 1.096, 0.029, tint(c, 0.86), null, 24, 5);
      }
    }
    shown.push([o, b.finish(groupP, finish, true, true)]);
  }
  return () => {
    for (const [o, m] of shown) m.visible = !!o.exposed;
  };
}

// Matrix + pigment per fragment. Reuse the GPU buffers while the edge moves.
export function fragments(parent, material, toEdge) {
  const geo = new T.IcosahedronGeometry(1, 0);
  const cursor = new T.Object3D(),
    col = new T.Color();
  const create = (n) => {
    const m = new T.InstancedMesh(geo, material, n);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.count = 0;
    parent.add(m);
    return m;
  };
  let pool = create(2048);
  function grow() {
    const old = pool;
    pool = create(old.instanceMatrix.count * 2);
    pool.instanceMatrix.array.set(old.instanceMatrix.array);
    pool.setColorAt(0, col);
    pool.instanceColor.array.set(old.instanceColor.array);
    pool.count = old.count;
    old.removeFromParent();
    old.dispose();
  }
  function rock(x, y, z, rx, ry, rz, c, rot) {
    if (pool.count === pool.instanceMatrix.count) grow();
    cursor.position.set(toEdge(x, z), y, z);
    cursor.scale.set(rx, ry, rz);
    cursor.rotation.set(...rot, 'YXZ');
    cursor.updateMatrix();
    pool.setMatrixAt(pool.count, cursor.matrix);
    pool.setColorAt(pool.count++, col.set(c));
  }
  function commit() {
    pool.visible = pool.count > 0;
    if (pool.count) {
      for (const a of [pool.instanceColor, pool.instanceMatrix]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, pool.count * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
  return {
    rock,
    get count() {
      return pool.count;
    },
    remember(start, record) {
      const count = pool.count - start;
      if (!count) {
        record.chips = 0;
        return;
      }
      if (record.chips !== count) {
        record.chips = count;
        record.matrix = new Float32Array(count * 16);
        record.rgb = new Float32Array(count * 3);
      }
      record.matrix.set(pool.instanceMatrix.array.subarray(start * 16, pool.count * 16));
      record.rgb.set(pool.instanceColor.array.subarray(start * 3, pool.count * 3));
    },
    append(record) {
      if (!record.chips) return;
      while (pool.count + record.chips > pool.instanceMatrix.count) grow();
      pool.instanceMatrix.array.set(record.matrix, pool.count * 16);
      pool.instanceColor.array.set(record.rgb, pool.count * 3);
      pool.count += record.chips;
    },
    commit,
    reset() {
      pool.count = 0;
    },
  };
}

export function trench(root, game, M) {
  const S = game.state;
  const g = group(root),
    stakes = new Batch();
  if (S.lesson) practiceSite(g, M, S);
  const heat = S.rodeo ? rodeoSite(g, M, S) : null;
  const showPipes = pipes(g, S, M);
  const rocks = fragments(g, M.chips, (x) => x);
  const ink = roadPaint(S);
  const paintM = new T.MeshStandardMaterial({
    map: ink,
    emissiveMap: ink,
    emissive: 0xffffff,
    emissiveIntensity: S.scene.light === 'night' ? 0.174 : S.scene.rain ? 0.162 : 0.036,
    transparent: true,
    roughness: 0.8,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const [l, rgt] = workBounds(S);
  const rear = S.box?.z1 ?? FAR_LIP,
    front = S.box?.z2 ?? NEAR_LIP;
  const markings = paintPlan(S);
  const poles = [];
  if (S.box)
    for (const x of [l, rgt])
      for (const z of [rear - 0.26, front + 0.26]) {
        // A short whisker at a marked corner leaves locate words legible.
        const short = z < 0 && markings.some((p) => Math.abs(p.x - x) < p.width * 0.5 + 1.945 && p.z > -7.5);
        if (short) {
          const direction = x === l ? -1 : 1;
          stakes.box(x + 0.121 * direction, 0.036, z + 0.098, 0.352, 0.039, 0.132, 0xff2d73, [
            0,
            -0.32 * direction,
            0,
          ]);
          stakes.cyl(x, 0.046, z + 0.069, 0.079, 0.067, 0xec2268, 9);
          stakes.cyl(x, 0.078, z + 0.069, 0.039, 0.038, 0x9b8e78, 8);
          continue;
        }
        const side = x === l ? -1 : 1;
        poles.push({ x: x + side * 1.047, z, side });
      }
  let survey;
  if (poles.length) {
    const h = 1.39;
    const marker = new Batch();
    marker.cyl(0, 0.021, 0, 0.106, 0.053, 0x504940, 8);
    marker.box(0, 0.5 * h, 0, 0.066, h, 0.077, 0xd8ae7b);
    marker.box(0, h - 0.12, 0, 0.08, 0.4, 0.104, 0xff367e);
    marker.box(0.14, h - 0.023, 0, 0.29, 0.15, 0.04, 0xff3b8e, [0, 0.25, -0.09]);
    marker.box(0.14, h + 0.015, 0.024, 0.23, 0.026, 0.008, 0xffccb5, [0, 0.25, -0.09]);
    survey = new T.InstancedMesh(marker.build(), M.solid, poles.length);
    survey.castShadow = survey.receiveShadow = true;
    survey.frustumCulled = false;
    g.add(survey);
  }
  const pose = new T.Object3D();
  function updateFlags() {
    if (!survey) return;
    let changed = false;
    // Flexible whiskers retire when their pavement is removed. Use the
    // closest part of the physical bucket for a soft sideways deflection.
    const p = S.tip;
    for (const [i, { x, z, side }] of poles.entries()) {
      const distance = Math.min(
        ...[p, p.center, p.heel].map((v) => Math.hypot(x - v.x, z - v.z, Math.max(0, v.y - 1.12))),
      );
      const crowd = clamp((2.05 - distance) * 1.63, 0, 1);
      const y = height(S.field, x, z);
      // Re-uploading identical transforms invalidates both cached shadow maps.
      const pole = poles[i];
      if (pole.crowd === crowd && pole.y === y) continue;
      pole.crowd = crowd;
      pole.y = y;
      changed = true;
      pose.rotation.set(0, side === 1 ? 0 : Math.PI, -1.28 * crowd, 'YXZ');
      pose.position.set(x, y < -0.14 ? -24 : y, z);
      pose.updateMatrix();
      survey.setMatrixAt(i, pose.matrix);
    }
    if (changed) survey.instanceMatrix.needsUpdate = true;
  }
  // A worn iron line box. The machined edges and the two recessed
  // lifting holes distinguish it from modern black manhole covers.
  for (const x of S.clues) {
    const z = -3.43;
    stakes.cyl(x, 0.016, z, 0.988, 0.044, 0x282321, 32);
    stakes.ring(x, 0.04, z, 0.896, 0.052, 0x9d7552, [HALF, 0, 0], 32);
    stakes.cyl(x, 0.038, z, 0.794, 0.04, 0x352d29, 28);
    stakes.ring(x, 0.058, z, 0.759, 0.036, 0xdbc49a, [HALF, 0, 0], 32);
    for (let i = -4; i <= 4; i++) {
      const dz = i * 0.149;
      const span = Math.sqrt(0.48 - dz * dz);
      const strip = (length, dx) =>
        stakes.box(x + dx, 0.074, z + dz, length, 0.021, 0.065, i % 2 ? 0x827464 : 0x978979);
      if (Math.abs(i) === 1) continue;
      if (!i) {
        strip(0.688, 0);
        continue;
      }
      strip(2 * span, 0);
    }
    for (const side of [-1, 1]) {
      stakes.cyl(x + side * 0.514, 0.061, z, 0.13, 0.025, 0x181514, 12);
      stakes.ring(x + side * 0.514, 0.072, z, 0.136, 0.028, 0xbcb09b, [HALF, 0, 0], 12);
      for (const sign of [-1, 1])
        stakes.cyl(x + side * 0.635, 0.073, z + sign * 0.642, 0.046, 0.052, 0xd6b78b, 6);
    }
  }
  stakes.finish(g, M.solid);
  const updateGround = workSurface(g, S, game, M, paintM, rocks, topFace, colorAt);
  return {
    g,
    update() {
      heat?.();
      updateGround();
      updateFlags();
      showPipes();
    },
  };
}
