import { Batch, v, PI, TAU, sin, cos } from './geometry.js';

// The operator is seen from the next seat. Give the work clothes short
// broken highlights in the weave. The band on the back of the vest has
// a much broader, nearly white return toward the cab lights.
export function workwear(original, plastic = false) {
  const material = original.clone();
  material.userData.workwear = true;
  material.name = plastic
    ? 'Operator · helmet and hearing protection'
    : 'Operator · canvas and reflective tape';
  material.customProgramCacheKey = () => (plastic ? 'hardhat' : 'stitching');
  material.onBeforeCompile = (shader) => {
    const world = 'varying vec3 vCut;\n';
    shader.vertexShader =
      world +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vCut=position;
    `,
      );
    shader.fragmentShader =
      world +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 V=normalize(vViewPosition);
      vec3 base=diffuseColor.rgb;
      vec3 p=fract(vCut*vec3(7.39,9.37,5.79));
      p+=dot(p,p.zxy+37.79);
      float speck=fract(p.x*(p.y+p.z));
      vec3 clothLight=mix(vec3(.62,.69,.84),vec3(1.,.793,.59),smoothstep(-.61,.91,normal.y+.44*normal.x));
      float rim=pow(1.-max(0.,dot(normal,V)),2.18);
      float gleam=pow(max(0.,dot(normal,normalize(vec3(.75,.67,.23)))),4.);
      // Small amounts of warm roadway bounce and cool glass reflection
      // keep the near silhouette visible while the boom crosses the sun.
      ${
        plastic
          ? `
        float shell=smoothstep(.47,.71,base.b);
        float lower=1.-smoothstep(.127,.427,vCut.y);
        float fleck=1.-.77*smoothstep(.956,1.,speck)*shell*(.4+.6*lower);
        float ridge=pow(max(0.,dot(normal,normalize(vec3(.561,.72,.407)))),17.);
        outgoingLight*=fleck*(.935+.11*speck);
        outgoingLight+=clothLight*(vec3(.009+.069*rim+.025*gleam+.093*ridge)+.072*base);
      `
          : `
        float hi=smoothstep(.185,.359,base.r);
        float tape=hi*smoothstep(.159,.322,base.b);
        vec2 grain=vCut.xy+vec2(.71,.18)*vCut.z;
        float thread=cos(503.*grain.y+165.*grain.x)*sin(417.*grain.x-143.*grain.y);
        float fold=sin(83.2*vCut.y+26.*vCut.z+7.*sin(4.023*vCut.x+3.17*vCut.y))*.36;
        float skin=step(.17,base.r)*step(base.r,.36)*step(1.63*base.g,base.r)*step(.038,base.b);
        float fleck=mix(.881+.211*speck+.031*thread+.031*fold,.986+.026*speck,skin);
        float dust=.5+.27*sin(21.31*grain.y+sin(30.231*grain.x))+.16*cos(84.1*grain.x+sin(74.13*grain.y));
        vec3 weather=vec3(.109,.088,.067)*dust;
        outgoingLight+=clothLight*(.148*base+.009+.039*rim+.039*gleam+weather*(1.-hi)*.107);
        outgoingLight+=vec3(.15,.153,.128)*tape*(.44+.56*max(0.,dot(normal,V)));
        outgoingLight*=fleck*mix(1.,.93+.115*dust,hi);
        outgoingLight*=1.-.12*skin;
      `
      }
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

// The front of the collar gathers inside the helmet. On the back it
// hangs low between the two shoulder straps, with an inset second fold.
export function sweatshirt(b, loft) {
  const rows = [
    [1.004, 0.191, 0.039, 0.321],
    [1.057, 0.258, 0.096, 0.304],
    [1.131, 0.357, 0.112, 0.292],
    [1.177, 0.392, 0.152, 0.276],
    [1.206, 0.415, 0.162, 0.271],
    [1.227, 0.421, 0.144, 0.269],
    [1.255, 0.441, 0.152, 0.263],
    [1.291, 0.487, 0.202, 0.224],
    [1.339, 0.512, 0.226, 0.206],
    [1.372, 0.523, 0.215, 0.197],
    [1.409, 0.533, 0.219, 0.18],
    [1.471, 0.55, 0.253, 0.16],
    [1.526, 0.561, 0.285, 0.157],
    [1.548, 0.566, 0.279, 0.132],
    [1.59, 0.57, 0.317, 0.103],
    [1.641, 0.554, 0.327, 0.102],
    [1.685, 0.512, 0.299, 0.099],
    [1.704, 0.482, 0.252, 0.091],
    [1.744, 0.441, 0.223, 0.066],
    [1.778, 0.342, 0.189, 0.048],
    [1.702, 0.271, 0.192, -0.031],
  ];
  const cloth = 0x424141;
  const hood = loft(rows, 44, 0.031);
  const p = hood.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = Math.min(1, Math.max(0, z * 3));
    const delta = -0.079 * Math.cos(3.14 * x) * k + 0.025 * Math.sin(x * 9 + y * 4.51);
    p.setY(i, y + delta);
    p.setZ(i, z + 0.036 * k * Math.sin(4 * x + 4.1 * y + 0.9 * Math.sin(8 * y + x * 4)));
  }
  hood.computeVertexNormals();
  b.add(
    hood,
    cloth,
    0,
    0,
    0,
    1,
    1,
    1,
    null,
    null,
    (p, n) => 0.815 + 0.261 * n.y + 0.171 * Math.cos(25 * p.y + 4 * p.x),
  );
  const edge = (row, offset = 0) => {
    const q = [];
    for (let i = 12; i <= 32; i++) {
      const at = row * 45 + i;
      q.push(v(p.getX(at), p.getY(at) + offset, p.getZ(at) + 0.006));
    }
    return q;
  };
  b.cable(edge(15), 0.014, 0x272727, 22, 5);
  b.cable(edge(15, 0.012), 0.006, 0x797368, 20, 5);
  const seam = [];
  for (let i = 1; i <= 16; i++) {
    const at = i * 45 + 22;
    seam.push(v(p.getX(at), p.getY(at), p.getZ(at) + 0.003));
  }
  b.cable(seam, 0.008, 0x302f2d, 24, 5);
}

export function ratchet(b) {
  b.round(0, 0.093, 0.464, 0.191, 0.116, 0.067, 0.028, 0x262529);
  b.cyl(0, 0.092, 0.526, 0.065, 0.062, 0x404241, 20, [PI / 2, 0, 0]);
  for (let i = 0; i < 14; i++) {
    const a = (TAU * i) / 14;
    b.box(0.064 * sin(a), 0.092 + 0.064 * cos(a), 0.53, 0.011, 0.008, 0.046, 0x70695f, [0, 0, -a]);
  }
  b.cyl(0, 0.092, 0.56, 0.039, 0.009, 0x242629, 12, [PI / 2, 0, 0]);
  for (const sign of [-1, 1]) {
    b.box(sign * 0.133, 0.094, 0.448, 0.036, 0.04, 0.021, 0x999785);
    // Hinge on the ear defender, plus a molded relief on the cup.
    b.cyl(sign * 0.521, -0.026, 0.047, 0.086, 0.012, 0x1b1b1a, 20, [0, 0, PI / 2]);
    b.cyl(sign * 0.53, -0.026, 0.047, 0.057, 0.023, 0x373837, 18, [0, 0, PI / 2]);
    b.cyl(sign * 0.544, -0.026, 0.047, 0.019, 0.013, 0x82766a, 6, [0, 0, PI / 2]);
    for (let j = 0; j < 4; j++) {
      const x = sign * (0.23 + 0.038 * j);
      b.box(x, 0.166, 0.352 - 0.048 * j, 0.029, 0.018, 0.044, 0x938e83, [0, sign * 0.65, 0]);
    }
  }
}

// Sleeves use the same cross-section function as the hood. Along each
// segment the shoulder and cuff move on separate transforms. Gathering
// the rings around the elbow avoids the hard joint of two cylinders.
export function jacketSleeve(g, material, fore, side, loft) {
  const b = new Batch();
  const column = fore
    ? [
        [-0.2, 0.049],
        [-0.147, 0.135],
        [-0.073, 0.185],
        [0.03, 0.208],
        [0.125, 0.22],
        [0.188, 0.205],
        [0.23, 0.189],
        [0.284, 0.199],
        [0.348, 0.188],
        [0.43, 0.184],
        [0.51, 0.176],
        [0.63, 0.168],
        [0.71, 0.163],
        [0.738, 0.168],
        [0.781, 0.155],
        [0.822, 0.161],
        [0.888, 0.152],
        [0.933, 0.112],
      ]
    : [
        [-0.292, 0.014],
        [-0.259, 0.115],
        [-0.194, 0.196],
        [-0.11, 0.242],
        [0, 0.261],
        [0.122, 0.258],
        [0.245, 0.244],
        [0.421, 0.227],
        [0.526, 0.217],
        [0.628, 0.205],
        [0.703, 0.212],
        [0.733, 0.202],
        [0.762, 0.186],
        [0.793, 0.194],
        [0.818, 0.19],
        [0.852, 0.203],
        [0.9, 0.209],
        [0.955, 0.207],
        [1.021, 0.196],
        [1.103, 0.174],
        [1.164, 0.123],
        [1.206, 0.06],
      ];
  const n = 24;
  const sleeve = loft(
    column.map(([y, r]) => [y, r * 0.965, r]),
    n,
    0.013,
  );
  const p = sleeve.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const q = fore ? 1 - y : y;
    const drape = 0.005 * sin(26 * x + 6 * y - 12 * z) + 0.012 * q * q * sin(5 * x - 13 * z + y * 21);
    const f = 1 + drape;
    p.setXYZ(i, x * f, y + 0.026 * sin(7 * x + 9 * z + 5 * y), z * f);
  }
  sleeve.computeVertexNormals();
  b.add(
    sleeve,
    0x403f3e,
    0,
    0,
    0,
    1,
    1,
    1,
    null,
    null,
    (p, n) => 0.904 + 0.08 * sin(p.y * 26 + p.z * 9) + 0.121 * n.z,
  );
  if (fore) {
    b.cyl(0, 0.912, 0, 0.147, 0.153, 0x272829, 22, null, 0.141);
    for (let i = 0; i < 4; i++) b.cyl(0, 0.865 + 0.027 * i, 0, 0.148, 0.012, 0x333536, 22);
  } else {
    const points = [];
    for (let i = 2; i < 14; i++) {
      const j = i * (n + 1) + (side < 0 ? 18 : 6);
      points.push(v(p.getX(j) + side * 0.003, p.getY(j), p.getZ(j)));
    }
    b.cable(points, 0.0068, 0x2a2929, 16, 5);
    b.cable(
      points.map((q) => v(q.x, q.y, q.z + 0.01)),
      0.0028,
      0x767068,
      16,
      5,
    );
  }
  return b.finish(g, material);
}
