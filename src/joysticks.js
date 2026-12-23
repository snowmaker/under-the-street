import * as T from 'three';
import { Batch, group, v, clamp, HALF, PI, tint, smoothstep, sin } from './geometry.js';

// In the cab, rubber and the weave of a woven sleeve are close to the lens.
// A soft bounce off the tablet and warm edge from the floodlight keep seams
// legible while the night street remains the main light source.
function gripFinish() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.81, side: T.DoubleSide });
  mat.name = 'Cab textiles and rubber';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 weave;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      weave=position;
    `,
      );
    shader.fragmentShader =
      'varying vec3 weave;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 P=fract(weave*vec3(31.43,27.35,33.48));
      P+=dot(P,P.yzx+33.33);
      float grain=.302+.348*fract((P.x+P.y)*P.z);
      float thread=sin(1420.*weave.x+510.*weave.y+630.*weave.z);
      vec3 diff=diffuseColor.rgb;
      vec3 V=normalize(vViewPosition);
      float rim=pow(1.-max(0.,dot(normal,V)),2.402);
      float spec=pow(max(0.,dot(normal,normalize(V+vec3(-sign(V.x)*.42,.94,-.51)))),6.);
      vec3 warm=vec3(1.,.616,.332);
      vec3 fill=mix(vec3(.32,.53,.76),warm,.51+.37*normal.y);
      // Small-scale grain is strongest in the worn gripping area. Fade
      // beneath a pixel so it does not shimmer when the stick deflects.
      float fingers=smoothstep(.31,.4,weave.y)*(1.-smoothstep(.58,.637,weave.y));
      vec2 uv=vec2(abs(weave.x)+weave.z*.45,weave.y-weave.z*.26);
      vec2 cell=uv*vec2(187.,231.);
      cell.x+=.24*sin(cell.y*3.141592);
      vec2 grid=fract(cell)-.5;
      float scale=1.-smoothstep(.38,1.3,length(fwidth(cell)));
      float stipple=(.3-smoothstep(.24,.48,length(grid)))*scale*fingers;
      float fabric=.813+.32*grain+.022*thread+stipple*.268;
      float bellows=1.-smoothstep(.142,.286,weave.y);
      float rib=.61+.18*cos(196.35*(weave.y-.052));
      outgoingLight*=mix(1.,rib,bellows);
      outgoingLight=outgoingLight*fabric+fill*diff*(.25+.538*grain);
      outgoingLight+=warm*(.059+grain*.064)*spec+.077*rim*fill*(.23+.85*grain);
      vec3 sideLight=mix(vec3(.327,.527,.779),warm,.34+.644*max(0.,normal.y));
      float glint=pow(1.-max(.0,dot(V,normal)),1.74);
      outgoingLight+=sideLight*glint*(.021+.061*fingers)*(.54+grain+.331*stipple);
      outgoingLight*=1.-bellows*.331;
      #include <opaque_fragment>
    `,
      );
  };
  return mat;
}
const cuff = 0xc48c15,
  cloth = 0x463e32,
  patch = 0x221f1c,
  rubber = 0x27292d,
  trim = 0x45433d,
  steel = 0x75746c;
function grip(b, s) {
  // Joints form a continuous curve from the padded wrist around the stalk.
  // The thumb sits on the near face, the fingers turn behind the grip.
  const p = (x, y, z) => v(x * s, y, z),
    chain = (pts, w, c) => {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
          r = w[i];
        if (i) b.line(pts[i - 1], a, w[i - 1], c, 12, r);
        b.oval(a.x, a.y, a.z, r * 0.999, r, r, c, null, 12, 8);
      }
    };
  const wrist = p(0.177, 0.304, 0.161),
    elbow = p(0.483, -0.133, 0.656);
  const hem = (f) => elbow.clone().lerp(wrist, f);
  b.line(elbow, wrist, 0.238, cuff, 26, 0.141);
  b.line(hem(0.47), hem(0.79), 0.199, 0xbdb6a5, 24, 0.168);
  for (const f of [0.47, 0.79, 0.934]) {
    b.line(hem(f - 0.021), hem(f), 0.245 - 0.099 * f, f > 0.8 ? 0xa47722 : 0x85857e, 22);
  }
  b.line(hem(0.81), hem(0.94), 0.174, 0xd6a62e, 24, 0.155);
  b.line(hem(0.94), hem(1.133), 0.152, patch, 20, 0.123);
  b.line(hem(0.943), hem(0.987), 0.156, trim, 20, 0.153);
  for (const at of [0.492, 0.768, 0.845, 0.871, 0.917]) {
    const radius = 0.243 - at * 0.099;
    b.line(hem(at - 0.017), hem(at + 0.006), radius, at < 0.8 ? 0x9c9278 : 0xb48422, 23, radius - 0.003);
  }
  b.line(hem(0.994), hem(1.038), 0.155, 0x211f1d, 19, 0.154);
  const palm = p(0.12, 0.426, 0.064);
  b.oval(palm.x, palm.y, palm.z, 0.133, 0.174, 0.138, cloth, [-0.31, 0.17 * s, -0.31 * s], 20, 13);
  b.oval(0.169 * s, 0.443, 0.069, 0.094, 0.136, 0.119, 0x3d3a33, [-0.26, 0.15 * s, -0.41 * s], 16, 12);
  // Rounded knuckle shield and the pad at the heel of each glove.
  b.oval(0.168 * s, 0.434, 0.143, 0.093, 0.102, 0.063, 0x36342e, [-0.19, 0.43 * s, -0.299 * s], 16, 12);
  b.oval(0.12 * s, 0.378, 0.175, 0.091, 0.067, 0.046, 0x302e2a, [-0.198, 0.22 * s, -0.44 * s], 16, 12);
  const stitch = [
    p(0.232, 0.462, 0.134),
    p(0.206, 0.448, 0.183),
    p(0.179, 0.41, 0.208),
    p(0.159, 0.376, 0.221),
    p(0.153, 0.342, 0.216),
  ];
  b.cable(stitch, 0.0032, 0x978265, 14, 5);
  for (let i = 0; i < 4; i++) {
    const y = 0.487 - i * 0.019;
    b.cable([p(0.149, y, 0.197), p(0.183, y, 0.19), p(0.21, y - 0.004, 0.177)], 0.0067, 0x242621, 6, 4);
  }
  b.cable(
    [p(0.217, 0.375, 0.154), p(0.236, 0.469, 0.108), p(0.216, 0.53, 0.031), p(0.187, 0.57, -0.023)],
    0.006,
    0x847461,
    11,
    5,
  );
  for (let j = 0; j < 4; j++) {
    let y = 0.537 - j * 0.064;
    let cut = 1 - j * 0.014;
    const joints = [
      p(0.127, y, -0.028),
      p(0.066, y + 0.014, -0.111),
      p(-0.062 * cut, y + 0.002, -0.118),
      p(-0.118 * cut, y - 0.023, -0.04),
      p(-0.101 * cut, y - 0.049, 0.009),
    ];
    chain(joints, [0.046, 0.042, 0.039, 0.034, 0.029], j < 2 ? patch : 0x232121);
    const a = joints[3];
    b.oval(a.x, a.y, a.z, 0.038, 0.029, 0.039, 0x423b33, [0.14, 0.32 * s, 0.063], 10, 6);
    b.oval(0.134 * s, y - 0.009, -0.047, 0.055, 0.043, 0.053, trim, null, 10, 7);
  }
  chain(
    [p(0.138, 0.405, 0.148), p(0.071, 0.45, 0.164), p(-0.012, 0.508, 0.133), p(-0.052, 0.526, 0.093)],
    [0.073, 0.06, 0.05, 0.042],
    0x3b3530,
  );
  b.cable(
    [p(0.15, 0.441, 0.207), p(0.074, 0.489, 0.209), p(0.015, 0.534, 0.172), p(-0.039, 0.569, 0.112)],
    0.0045,
    0x766a59,
    10,
    5,
  );
  // A doubled seam at the elastic and straight rows of reinforcement.
  for (let j = 0; j < 4; j++) {
    const f = j * 0.018;
    b.cable(
      [p(0.111, 0.339 + f, 0.209), p(0.172, 0.368 + f, 0.196), p(0.234, 0.392 + f, 0.139)],
      0.0045,
      0x262522,
      9,
      4,
    );
  }
}
function stick(base, bar, buttons, s) {
  base.round(0, -0.204, 0, 0.661, 0.416, 0.796, 0.076, 0x232628);
  base.round(0, -0.044, 0, 0.602, 0.117, 0.761, 0.038, 0x343634);
  base.cyl(0, 0.021, 0, 0.288, 0.034, 0x141516, 28);
  base.cyl(0, 0.041, 0, 0.267, 0.013, trim, 28);
  for (let i = 0; i < 5; i++) {
    const y = 0.052 + i * 0.032,
      r = 0.244 - i * 0.032;
    base.cyl(0, y, 0, r, 0.034, rubber, 30, null, r - 0.041);
    base.ring(0, y - 0.011, 0, r - 0.001, 0.009, i === 2 ? trim : 0x28282a, [HALF, 0, 0], 28, 5);
  }
  bar.cyl(0, 0.28, 0, 0.053, 0.286, steel, 18);
  bar.cyl(0, 0.234, 0, 0.088, 0.068, 0x202222, 22, null, 0.077);
  bar.cyl(0, 0.407, 0, 0.067, 0.323, rubber, 22, null, 0.089);
  bar.oval(0, 0.54, 0.003, 0.103, 0.162, 0.087, rubber, [-0.14, 0.18 * s, 0], 24, 15);
  bar.oval(0, 0.61, 0.021, 0.112, 0.104, 0.091, 0x323236, [-0.37, 0.18 * s, 0], 20, 12);
  bar.oval(0, 0.611, 0.076, 0.111, 0.077, 0.043, 0x17191c, [-0.217, 0, 0], 16, 10);
  for (const k of [-1, 1]) {
    const x = 0.044 * k;
    bar.cyl(x, 0.614, 0.108, 0.04, 0.032, 0x14171b, 16, [HALF - 0.258, 0, 0]);
    bar.cyl(x, 0.619, 0.119, 0.032, 0.016, 0x514d43, 16, [HALF - 0.258, 0, 0]);
    bar.cyl(x, 0.621, 0.128, 0.027, 0.01, k * s < 0 ? 0x423b34 : 0x242629, 16, [HALF - 0.258, 0, 0]);
    buttons.box(x, 0.623, 0.134, 0.017, 0.004, 0.005, k * s < 0 ? 0xda9640 : 0xaea898, [-0.257, 0, 0]);
  }
}
export function joysticks(glass, M) {
  const pair = [],
    material = gripFinish();
  for (const s of [-1, 1]) {
    const mount = group(glass, s * 1.073, -0.974, -1.84),
      axis = group(mount);
    const base = new Batch(),
      bar = new Batch(),
      hands = new Batch(),
      lights = new Batch();
    stick(base, bar, lights, s);
    grip(hands, s);
    base.finish(mount, material, false, false);
    bar.finish(axis, material, false, false);
    lights.finish(axis, M.lamps, false, false);
    hands.finish(axis, material, false, false);
    pair.push({ mount, axis, s });
  }
  return (S, aspect) => {
    const { x } = S.B;

    for (const { mount, axis, s } of pair) {
      const near = S.drive ? 0 : s > 0 ? smoothstep(x, 664, 789) : 1 - smoothstep(x, 318, 425);
      const compact = 1 - smoothstep(aspect, 0.8, 1.64);
      // The normalized glass grows very tall on a phone. Keep the stalks
      // below the work plane and the tops of both grips above the dash.
      const tall = 1 - smoothstep(aspect, 0.44, 1.09);
      const axial = 1 - 0.527 * tall;
      mount.position.x = s * (1.211 + 0.113 * near + 0.056 * compact - 0.17 * tall);
      mount.position.y = (-1.047 - 0.039 * near - 0.07 * compact) * axial - 0.071 * tall;
      mount.scale.set(1 + 0.142 * compact + 0.137 * tall, (1 - 0.176 * compact) * axial, 1);
      driveGrip(axis, S, s);
    }
  };
}

// Both the visible working lever and the first-person grip use this motion.
export function driveGrip(axis, S, s) {
  if (S.drive) {
    const [lx, ly, rx, ry] = S.drive.levers;
    axis.rotation.x = (s < 0 ? ly : ry) * 0.205 - 0.015;
    axis.rotation.z = -(s < 0 ? lx : rx) * 0.192 - 0.017 * s;
    return;
  }
  const { vx, vy } = S.B;
  const horizontal = clamp(vx / 144, -1, 1),
    vertical = clamp(vy / 137, -1, 1);
  const twin = S.sticks && !S.sticks.action && !S.done ? S.sticks : null;
  const push = twin ? (s < 0 ? -twin.stick : twin.boom) : s < 0 ? horizontal : -vertical;
  const roll = twin ? (s > 0 ? -twin.curl : 0) : s < 0 ? vertical : -horizontal;
  axis.rotation.x = push * 0.18 - 0.015;
  axis.rotation.z = roll * 0.111 - 0.017 * s;
}
