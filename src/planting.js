import * as T from 'three';
import { v, Batch, tint, rgb, PI, TAU, HALF, sin, cos, lerp, canvas, texture } from './geometry.js';
import { mkrng } from './simulation.js';

function greenery(F) {
  const random = mkrng(50127);
  const sunny = F.sunset || F.key === 'mission';
  const map = texture(
    canvas(1024, 512, (g) => {
      // Frond strip. Left half of the atlas, root at the bottom.
      g.save();
      g.translate(256, 510);
      for (let side of [-1, 1])
        for (let j = 0; j < 73; j++) {
          const u = j / 73;
          const y = -u * 493,
            dy = -42 - random() * 113;
          const x = side * (91 + 150 * Math.sin((0.13 + u * 0.87) * PI) ** 0.73) * (0.72 + random() * 0.28);
          const t = 4 + random() * 7;
          g.fillStyle =
            'hsl(' + (57 + random() * 19) + ', ' + (16 + random() * 21) + '%,' + (53 + random() * 35) + '%)';
          g.beginPath();
          g.moveTo(0, y);
          g.quadraticCurveTo(x * 0.54, y + dy * 0.65, x, y + dy);
          g.quadraticCurveTo(x * 0.54, y + dy * 0.65 + t, 1, y + t);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(56,53,23,.37)';
          g.lineWidth = 0.94;
          g.stroke();
        }
      g.fillStyle = '#bab482';
      g.beginPath();
      g.moveTo(-4, 4);
      g.lineTo(0, -505);
      g.lineTo(4, 4);
      g.closePath();
      g.fill();
      g.restore();
      // One dense oak twig, tileable on differently angled branchlets.
      for (let i = 0; i < (sunny ? 216 : 355); i++) {
        const angle = random() * TAU,
          r = random() ** 0.578;
        const x = 768 + 219 * r * cos(angle),
          y = 256 + 219 * r * sin(angle);
        const light = 0.15 + 0.85 * (1 - y / 500);
        const a = angle + random() * 1.2;
        const w = sunny ? 11.6 + random() * 18.8 : 13 + random() * 22,
          h = w * (0.32 + random() * 0.405);
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.beginPath();
        g.moveTo(-w, 0);
        g.quadraticCurveTo(-w * 0.17, h * 1.72, w, 0);
        g.quadraticCurveTo(0.13 * w, -h * 1.59, -w, 0);
        g.fillStyle =
          'hsl(' +
          (52 + random() * 26) +
          ', ' +
          (13 + random() * 31) +
          '%,' +
          (28 + light * 34 + random() * 28) +
          '%)';
        g.fill();
        g.fillStyle = 'rgba(255,239,132,.21)';
        g.fillRect(-w, 0, w * 1.82, 1.1);
        g.restore();
      }
    }),
  );
  const m = new T.MeshLambertMaterial({ map, alphaTest: 0.45, side: T.DoubleSide, vertexColors: true });
  // Backlit leaves transmit some light. A small wave grows toward the tips.
  const time = { value: 0 };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.leafTime = time;
    shader.vertexShader =
      'uniform float leafTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x+=.098*uv.y*sin(leafTime*1.23+position.z*.51+position.x*.21);
      transformed.z+=.038*uv.y*cos(leafTime*2.1+position.y*1.3+position.z*.42);`,
      );
    if (sunny) {
      shader.vertexShader =
        'varying float vCanopy;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        vCanopy = .5+.28*sin(position.x*.74+position.y*.95+position.z*.49)+.22*sin(position.z*1.2+position.x*.51-position.y*.313);
        #include <project_vertex>
      `,
        );
      shader.fragmentShader = 'varying float vCanopy;\n' + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      ${
        sunny
          ? `
      float tip=smoothstep(.34,.97,vCanopy);
      outgoingLight=mix(outgoingLight*.812,outgoingLight*1.42,tip);
      outgoingLight+=diffuseColor.rgb*(.139+tip*.498)*vec3(1.,.945,.703);
      `
          : 'outgoingLight+=diffuseColor.rgb*.164;'
      }
      #include <opaque_fragment>`,
    );
  };
  return { m, time };
}

export function plantingKit(F) {
  const { m, time } = greenery(F);
  return { foliage: m, wind: (t) => (time.value = t) };
}

export function planting(g, M, kit, F, height, sign, r) {
  const wood = new Batch(),
    leaves = new Batch(),
    cut = new Batch();
  const crowns = F.dusk ? [0x687044, 0x82793f, 0x6a6647] : [0x7f913d, 0x5a782d, 0x6f8232, 0x86913b, 0x586827];
  function frond(start, angle, length, angleY, color) {
    const fwd = v(sin(angle), 0, cos(angle)),
      across = v(cos(angle), 0, -sin(angle));
    const dx = length * (0.81 + 0.24 * r());
    const position = (t) =>
      start
        .clone()
        .addScaledVector(fwd, dx * (t * 0.94 + 0.057 * sin(PI * t)))
        .addScaledVector(v(0, 1, 0), length * (angleY * t - 0.871 * t * t));
    let a = start.clone(),
      w1 = 0.073;
    for (let j = 1; j <= 6; j++) {
      const t = j / 6,
        b = position(t),
        w = length * 0.166 * (1.24 - 0.44 * t);
      if (j <= 3) wood.line(a, b, 0.046, tint(color, 1.11), 4, 0.035, true);
      const p1 = a.clone().addScaledVector(across, w1),
        p2 = a.clone().addScaledVector(across, -w1);
      const p3 = b.clone().addScaledVector(across, -w),
        p4 = b.clone().addScaledVector(across, w);
      leaves.face(p1, p2, p3, p4, color, [0.003, (j - 1) / 6, 0.494, j / 6]);
      a = b;
      w1 = w;
    }
  }
  function palm(x, y, z, h, detailed = true) {
    const delta = (r() - 0.5) * 2.1,
      s = 0.72 + r() * 0.23;
    const trunk = (t) => v(x + delta * t * t, y + h * t, z + 0.55 * t);
    let a = trunk(0);
    const n = detailed ? 31 : 8;
    for (let j = 1; j <= n; j++) {
      const t = j / n,
        b = trunk(t);
      const radius = s * (0.46 + 0.37 * (1 - t) ** 5 + 0.19 * t ** 9);
      wood.line(a, b, radius * 1.131, tint(0x746049, 0.69 + r() * 0.41), 8, radius, true);
      a = b;
    }
    for (let j = 0; j < 12; j++) {
      const dx = 0.47 * sin((j * TAU) / 12),
        dz = 0.47 * cos((j * TAU) / 12);
      wood.rock(
        a.x + dx,
        a.y - 0.31,
        a.z + dz,
        0.37,
        1.021 + r() * 0.68,
        0.32,
        tint(0x6a512e, 0.59 + r() * 0.64),
        [dz * 0.33, 0, -dx * 0.33],
      );
    }
    const k = detailed ? 23 : 14;
    for (let j = 0; j < k; j++) {
      const t = j / k,
        c = t < 0.17 ? 0x766637 : crowns[j % crowns.length];
      frond(
        a.clone().add(v(0, t * 1.83 - 1.18, 0)),
        j * 2.39996305 + r() * 0.35,
        s * (6.4 + 2.11 * r()) * (0.77 + 0.41 * sin(t * PI)),
        -0.12 + 1.803 * t,
        tint(c, 0.64 + 0.47 * t + r() * 0.21),
      );
    }
  }
  function clump(pos, rad, col, num = 4) {
    for (let k = 0; k < num; k++) {
      const yaw = TAU * (k / num) + r() * 0.49;
      leaves.plane(
        pos.x,
        pos.y,
        pos.z,
        rad * (1.812 + 0.43 * r()),
        rad * (1.67 + 0.73 * r()),
        tint(col, 0.72 + 0.42 * r()),
        [r() * 1.77 - 0.884, yaw, r() * 1.498 - 0.741],
        [0.487, 0.988, 0.507, 0.006],
      );
    }
  }
  const day = F.sunset || F.key === 'mission',
    leafRandom = mkrng(16724 + sign);
  function tree(x, y, z, h, k) {
    const color = crowns[k % crowns.length],
      s = h / 18;
    const root = v(x, y, z),
      junction = v(x + 0.164, y + 7.47 * s, z - 0.366);
    wood.line(root, junction, 0.472 * s, 0x554836, 8, 0.262 * s, true);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.45 + (day ? leafRandom() * 0.91 : 0);
      const reach = (2.44 + r() * 1.64) * s * (j === 5 ? 0.35 : 1);
      const branch = junction
        .clone()
        .add(v(reach * sin(a), ((day ? 0.238 : 0.29) + r() * (day ? 0.258 : 0.19)) * h, reach * cos(a)));
      wood.line(
        junction.clone().add(v(0, -1.27 * r() * s, 0)),
        branch,
        0.225 * s,
        tint(0x514638, 0.65 + r() * 0.38),
        6,
        0.082 * s,
        true,
      );
      for (let m of [-1, 1]) {
        const a2 = a + m * 0.91;
        const end = branch.clone().add(v(s * 2.38 * sin(a2), s * 2.77 * r(), s * 2.21 * cos(a2)));
        wood.line(branch, end, 0.102 * s, 0x4a3f2d, 5, 0.042 * s, true);
        if (day) {
          const va = a2 + (leafRandom() - 0.5) * 1.2;
          const fork = end
            .clone()
            .add(v(s * (1.69 * sin(va) + 0.73), s * (0.26 + leafRandom() * 1.331), s * 1.66 * cos(va)));
          wood.line(end, fork, 0.052 * s, 0x4a3520, 4, 0.019 * s, true);
          const hue = tint(crowns[Math.floor(leafRandom() * crowns.length)], 0.82 + leafRandom() * 0.86);
          leaves.plane(
            fork.x,
            fork.y,
            fork.z,
            2.47 * s,
            1.94 * s,
            hue,
            [leafRandom() * 0.84 - 0.35, va, leafRandom() - 0.5],
            [0.487, 0.988, 0.507, 0.006],
          );
          leaves.plane(
            fork.x,
            fork.y + 0.36 * s,
            fork.z,
            1.88 * s,
            1.68 * s,
            hue,
            [leafRandom() * 1.12 - 0.62, va + HALF, leafRandom() - 0.5],
            [0.487, 0.988, 0.507, 0.006],
          );
        }
        clump(end, (day ? 1.5 + leafRandom() * 1.36 : 2.274) * s, tint(color, 0.94 + r() * 0.44), 3);
      }
      clump(branch, (day ? 2.16 + leafRandom() * 0.96 : 3.084) * s, tint(color, 0.56 + 0.38 * r()), 3);
    }
    clump(junction.clone().add(v(0, h * 0.54, 0)), s * 3.32, tint(color, 1.13), 6);
  }
  function planter(x, z, size, kind) {
    const y = height(z) + 0.484;
    cut.box(x, y, z, 2.991, 0.051, 3.542, 0x403626);
    for (let i of [-1, 1]) {
      cut.box(x + i * 1.554, y + 0.041, z, 0.151, 0.187, 3.612, 0x89806c);
      cut.box(x, y + 0.041, z + i * 1.742, 3.19, 0.188, 0.151, 0x89806c);
    }
    for (let k = 0; k < 5; k++) {
      const a = r() * TAU;
      clump(v(x + 1.116 * sin(a), y + 0.262, z + 1.311 * cos(a)), 0.414 + r() * 0.41, 0x778539, 3);
    }
    if (kind === 'palm') palm(x, y, z, size, Math.abs(z) < 108);
    else tree(x, y, z, size, Math.floor(r() * crowns.length));
  }
  const isMission = F.key === 'mission';
  for (let side of [-1, 1]) {
    const x = 26 + side * 23.18;
    let line = side < 0 ? 21.86 : 25.64;
    for (let k = 0; k < 7; k++) {
      if (k === 4) line = 176;
      const z = (line + 1.7 * r()) * sign;
      const p = isMission && ((k === 1 && side < 0) || k === 3 || k === 6);
      const size = p ? (k === 1 ? 17.41 : 25.37) + r() * 6 : (F.sunset ? 10 : 14) + r() * 6;
      // A small street tree at the far signal keeps the shoulders of
      // the pyramid visible above the canopy from the trench.
      const corner = F.key === 'fidi' && !F.hero && side === 1 && sign === 1 && k === 4;
      planter(x, z, corner ? size * 0.71 : size, p ? 'palm' : 'tree');
      line += 29.4 + 2 * r();
    }
  }
  wood.finish(g, kit.walls, true, true);
  leaves.finish(g, kit.foliage, true, true);
  cut.finish(g, kit.walls, false, true);
}
