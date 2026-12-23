import * as T from 'three';
import {
  Batch,
  mesh,
  group,
  v,
  PI,
  TAU,
  HALF,
  sin,
  cos,
  lerp,
  max,
  min,
  abs,
  rgb,
  tint,
} from './geometry.js';

const front = [0, PI, 0],
  out = [HALF, 0, 0];
// Both structures are full geometry. Their interior light comes from the
// same changing water surface, in section coordinates. No daytime sky leaks
// through the cut into the brickwork.
export function undergroundWater(parent, M, data, parts, bulbs, halo, random) {
  const walls = new Batch(),
    surface = new Batch();
  const sewer = data.pockets.find((p) => p.id === 'sewer'),
    cistern = data.pockets.find((p) => p.id === 'cistern');
  const sewerY = -sewer.d - 1.416,
    wellY = cistern ? -cistern.d - 1.073 : -100;
  const waterTint = 0x458fa8,
    flowTint = 0x43755a;
  const cn = rgb(0x426132);
  // Slightly irregular ring blocks, laid in alternating rows. Leave a
  // narrow bevel on the mouth and return the bond into the bore.
  function drain(p) {
    const x = p.x,
      y = -p.d - 0.123,
      rx = 1.942,
      ry = 2.326,
      z0 = -1.701;
    const mouth = (angle, z, ratio = 1) => {
      const shape = 1 + 0.139 * cos(angle);
      return v(x + rx * sin(angle) * shape * ratio, y + ry * cos(angle) * ratio, z);
    };
    // Coarse inner face visible through the section. The ring has its own
    // keystone and mortar bed so no holes are exposed beside the shoulder.
    const n = 33,
      da = TAU / n;
    for (let i = 0; i < n; i++) {
      const a = (i - 0.5) * da;
      const start = a + 0.007,
        end = a + da - 0.007;
      const cap = abs(cos(a + da * 0.5) - 1) < 0.003;
      const z = z0 + (random() - 0.5) * 0.05 - (cap ? 0.063 : 0);
      const r = 1.192 + (cap ? 0.039 : 0),
        base = rgb(0x9c633b).lerp(cn, 0.27 + random() * 0.31);
      const brick = tint(base, (0.72 + 0.51 * random()) * (cos(a) > 0 ? 0.94 : 0.853));
      const mortar = 0x383626;
      const band = (fr, to, j, k, at, bt, c) =>
        walls.face(mouth(fr, at, j), mouth(fr, bt, k), mouth(to, bt, k), mouth(to, at, j), c);
      band(a, a + da, 0.966, 1.378, z + 0.174, z + 0.174, mortar);
      band(a, a + da, 1.18, 1.526, z + 0.274, z + 0.987, tint(mortar, 0.531));
      band(start, end, 0.995, r, z, z, brick);
      band(start, end, 0.974, 0.995, z + 0.06, z, tint(brick, 0.759));
      band(start, end, r, 1.234, z, z + 0.771, tint(brick, 0.31));
      band(start, end, 0.974, 0.974, z + 0.061, z + 0.321, tint(brick, 0.68));
      band(
        start + 0.013,
        end - 0.013,
        r - 0.022,
        r - 0.011,
        z - 0.014,
        z - 0.014,
        tint(0xb4c454, 0.32 + random() * 0.43),
      );
      for (let row = 0; row < 15; row++) {
        const rear = z0 + 0.306 + row * 0.553;
        const shift = row % 2 ? da * 0.5 : 0;
        const c = rgb(0x925936).lerp(rgb(0x364f22), random() * 0.53 + 0.223);
        const r = 0.95 + (random() - 0.51) * 0.013;
        band(
          start + shift,
          end + shift,
          r,
          r,
          rear,
          rear + 0.503,
          tint(c, (0.72 + random() * 0.37) * Math.exp(-row * 0.334)),
        );
        band(
          start + shift,
          end + shift,
          r + 0.013,
          r,
          rear - 0.028,
          rear,
          tint(c, 1.33 * Math.exp(-row * 0.328)),
        );
        band(
          a + shift,
          a + da + shift,
          0.994,
          0.994,
          rear,
          rear + 0.556,
          tint(mortar, Math.exp(-row * 0.421)),
        );
      }
    }
    walls.oval(x, y, 5.317, rx, ry, 0.172, 0x010402);
    // Running bond on the recessed back wall and the curved returns beside it.
    const bh = 0.364,
      bw = 0.884;
    for (let i = -9; i <= 9; i++) {
      const v0 = i * bh;
      for (let j = -8; j <= 8; j++) {
        const u = (j + (i % 2) * 0.5) * bw;
        const dx = max(0, abs(u) - 0.447),
          dy = max(0, abs(v0) - 0.188);
        if ((dx / (rx * (1 + (0.139 * v0) / ry))) ** 2 + (dy / ry) ** 2 < 1.065) continue;
        if (abs(u) > (p.maxWidth ?? 5.961)) continue;
        const roll = min(1.641, max(0, abs(u) - 3.2));
        const shade = (0.31 + 0.68 * random()) * (0.917 - 0.259 * roll);
        const c = rgb(0x81613d).lerp(cn, 0.51 + 0.39 * random());
        walls.box(
          x + u,
          y + v0,
          -0.569 - 0.159 * roll * roll + random() * 0.056,
          bw - 0.027,
          bh - 0.029,
          0.48,
          tint(c, max(0.146, shade)),
          [(random() - 0.5) * 0.043, Math.sign(u) * roll * 0.27, 0],
        );
      }
    }
    // Green light reaches the recess floor and the underside of the rim.
    const poolY = sewerY;
    for (let j = 0; j < 30; j++) {
      const z = -2.64 + j * 0.251,
        fall = Math.min(0.24, max(-2.288 - z, 0) ** 2 * 1.49);
      const next = Math.min(0.24, max(-2.288 - z - 0.251, 0) ** 2 * 1.49);
      const w = 1.537 + max(0, -2.135 - z) * 0.195;
      surface.face(
        v(x - w, poolY - fall, z),
        v(x - w, poolY - next, z + 0.251),
        v(x + w, poolY - next, z + 0.251),
        v(x + w, poolY - fall, z),
        flowTint,
      );
    }
    // The moving stream curls over the stones at the section plane.
    for (let i = 0; i < 33; i++) {
      const u = (i - 16) * 0.094,
        edge = (u / 1.56) ** 2;
      const f = (d, height, z) => v(x + u + d, poolY - height, z);
      const end = poolY - (0.67 + random() * 0.291) * (0.89 - 0.531 * edge);
      surface.face(
        f(-0.051, 0.174, -2.637),
        f(0.051, 0.174, -2.637),
        v(x + u + 0.08, end, -2.798),
        v(x + u - 0.08, end, -2.798),
        tint(flowTint, 0.46 + random() * 0.62),
      );
      walls.rock(
        x + u + random() * 0.132,
        poolY - 0.891 + random() * 0.087,
        -2.69,
        0.253,
        0.109 + 0.19 * edge,
        0.274,
        tint(0x434a31, 0.21 + random() * 0.52),
        [random(), random(), random()],
      );
    }
    for (let s of [-1, 1]) {
      for (let j = 0; j < 12; j++) {
        const r = 0.115 + random() * 0.24;
        walls.rock(
          x + s * (1.48 + j * 0.287),
          y - 2.46 + random() * 0.18,
          -1.56,
          r * 1.57,
          r,
          r * 1.42,
          tint(0x536037, 0.367 + random() * 0.61),
          [random(), random(), random()],
        );
      }
    }
    halo.plane(x, y, -2.899, 10.65, 6.142, 0x5ba937, front);
  }
  function well(p) {
    const x = p.x,
      y = -p.d - 0.053,
      z = -2.043,
      r = 3.911;
    const h = 0.312,
      floor = wellY - 1.546,
      n = 16,
      inc = PI / n;
    function point(angle, rad, h) {
      return v(x + rad * cos(angle), h, z + rad * sin(angle));
    }
    for (let row = 0; row < 20; row++) {
      const level = floor + row * h;
      const rad = r - 0.036 * max(0, row - 14) ** 2;
      const scale = 0.734 + 0.167 * sin(row * 6.945);
      const shift = (row % 2) * 0.5;
      for (let i = shift ? -1 : 0; i < n; i++) {
        const a = max(0, (i + shift) * inc),
          b = min(PI, (i + shift + 1) * inc);
        const s = a + 0.004,
          e = b - 0.004,
          top = level + h - 0.019;
        const inner = rad - 0.232 + random() * 0.022,
          outer = rad + 0.215;
        const block = tint(0xa3583e, (0.592 + random() * 0.542) * scale);
        walls.face(
          point(s, inner, level),
          point(s, inner, top),
          point(e, inner, top),
          point(e, inner, level),
          block,
        );
        walls.face(
          point(s, outer, top),
          point(e, outer, top),
          point(e, inner, top),
          point(s, inner, top),
          tint(block, 0.571),
        );
        walls.face(
          point(a, inner + 0.071, level),
          point(a, inner + 0.071, level + h),
          point(b, inner + 0.071, level + h),
          point(b, inner + 0.071, level),
          0x4a3732,
        );
        if (a === 0 || b === PI) {
          const u = a === 0 ? 0 : PI;
          walls.face(
            point(u, inner, level),
            point(u, inner, top),
            point(u, outer, top),
            point(u, outer, level),
            tint(block, 1.233),
          );
        }
      }
    }
    // Seven courses of the near wall survive below the open section.
    // Their plan continues the curvature of the tank toward the viewer.
    const lip = (a, r, y) => v(x + r * cos(a), y - 0.1 * sin(a), z - 1.673 * (r / 4) * sin(a));
    const bond = 19,
      step = PI / bond;
    for (let row = 0; row < 8; row++) {
      const split = 0.5 * (row % 2),
        top = wellY - 0.077 - row * 0.298,
        bottom = top - 0.277;
      const radius = (row === 0 ? 4.227 : 4.053) - 0.075 * max(0, row - 5);
      for (let j = split ? -1 : 0; j < bond; j++) {
        const u = max(0, (j + split) * step),
          e = min(PI, (j + split + 1) * step);
        const a = u + 0.0037,
          b = e - 0.0037;
        const r = radius + 0.051 * random(),
          r0 = r - 0.579;
        const c = tint(row === 0 ? 0xb17a56 : random() > 0.61 ? 0x97472d : 0x9a624e, 0.68 + random() * 0.611);
        const face = (ra, h0, rb, h1, col) =>
          walls.face(lip(a, ra, h0), lip(b, ra, h0), lip(b, rb, h1), lip(a, rb, h1), col);
        walls.face(
          lip(u, r - 0.066, bottom - 0.03),
          lip(e, r - 0.066, bottom - 0.03),
          lip(e, r - 0.066, top),
          lip(u, r - 0.066, top),
          0x362522,
        );
        face(r, bottom, r, top - 0.017, c);
        face(r, top - 0.017, r - 0.03, top, tint(c, 1.439));
        face(r - 0.03, top, r0, top, tint(c, 1.351));
        if (row === 0) face(r0, top, r0, top - 0.448, tint(c, 0.717));
      }
    }
    // Loose soil nestles between foundation, brickwork and the lip of
    // the pit. Part of the lower bond is still buried in this bank.
    for (let j = 0; j < 126; j++) {
      const a = random() * PI,
        dist = 3.619 + random() * 0.734;
      const at = lip(a, dist, wellY - 2.313 + random() * 0.193);
      const size = (0.145 + random() ** 1.2 * 0.446) * (data.excavation ? 1 : 0.381 + 0.267 * sin(a));
      walls.rock(
        at.x,
        at.y,
        at.z - (data.excavation ? 0.14 : 0.054),
        size * 1.62,
        size * 0.87,
        size,
        tint(0x514434, 0.27 + random() * 0.756),
        [random(), random(), random()],
      );
    }
    // Stone cap, inlet standpipe, clamping bands and cast-iron mounting plate.
    const top = floor + h * 20 - 0.043;
    walls.box(x, top, z + 1.182, 6.762, 0.292, 2.624, 0x755b51);
    for (let i = -3; i <= 3; i++)
      walls.box(x + i * 0.926, top, z - 0.244, 0.91, 0.289, 0.551, tint(0x997969, 0.441 + random() * 0.26));
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 38; j++) {
        const yy = y - 3.71 + random() * 7.13;
        const u = radial(yy);
        walls.rock(
          x + sign * u,
          yy,
          z + 0.96 + random() * 0.71,
          0.51 + random() * 0.36,
          0.44 + random() * 0.49,
          0.63 + random() * 0.619,
          tint(0x42352b, 0.276 + random() * 0.47),
          [random(), random(), random()],
        );
      }
    }
    function radial(yy) {
      return 4.61 + random() * 0.15 - max(0, yy - y - 1.98) * 0.61;
    }
    const feedZ = z + 1.83;
    const feedCol = 0x2c76ae;
    parts.cyl(x, (wellY + top) * 0.5, feedZ, 0.196, top - wellY + 0.296, feedCol, 20);
    for (const yy of [top - 0.574, top - 1.826, wellY + 0.326]) {
      parts.cyl(x, yy, feedZ, 0.27, 0.293, 0x235780, 18);
      for (let sign of [-1, 1]) {
        parts.cyl(x, yy + sign * 0.117, feedZ, 0.305, 0.056, 0x566577, 18);
      }
    }
    parts.cyl(x, top - 0.202, feedZ, 0.437, 0.189, 0x505253, 20);
    // Model the water as the actual curved half-disc at the cut, not a box.
    const R = r - 0.206;
    for (let i = 0; i < 48; i++) {
      const a = (PI * i) / 48,
        b = (PI * (i + 1)) / 48;
      surface.face(
        point(a, R, wellY),
        point(b, R, wellY),
        point(b, 0.01, wellY),
        point(a, 0.01, wellY),
        waterTint,
      );
    }
    for (let i = 0; i < 48; i++) {
      const a = (PI * i) / 48,
        b = (PI * (i + 1)) / 48;
      const pointA = lip(a, 3.786, wellY + 0.048),
        pointB = lip(b, 3.786, wellY + 0.048);
      pointA.y = pointB.y = wellY;
      surface.face(v(x, wellY, z + 0.022), pointA, pointB, v(x + 0.0001, wellY, z + 0.022), waterTint);
      surface.face(
        pointA,
        pointB,
        pointB.clone().add(v(0, -0.254, 0)),
        pointA.clone().add(v(0, -0.254, 0)),
        tint(waterTint, 0.62),
      );
    }
    for (let s of [-1, 1]) {
      walls.box(x + s * 1.451, y + 0.702, z + 3.34, 0.167, 4.333, 0.205, 0x564b40);
    }
    for (let j = 0; j < 6; j++) walls.box(x, y + 2.74 - j * 0.61, z + 3.399, 2.921, 0.063, 0.109, 0x554434);
    halo.plane(x, wellY, -3.839, 9.594, 4.081, 0x208bbc, front);
  }
  drain(sewer);
  if (cistern) well(cistern);

  const uniforms = {
    soilNoise: { value: M.earth.map },
    footing: { value: rgb(data.hill ? 0xb89667 : 0x533d30) },
    shock: { value: -9 },
    time: { value: 0 },
    well: { value: v(cistern?.x || -20, wellY, -0.213) },
    drain: { value: v(sewer.x, sewerY, -1.662) },
  };
  const vertexShader = `
    varying vec3 c;
    varying vec3 p;
    varying vec3 N;
    void main(){
      p=position;
      c=color;
      N=normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `;
  const common = `
    uniform sampler2D soilNoise;
    uniform float time,shock;
    const float sectionLight=${data.excavation ? 1 : 0}.0;
    uniform vec3 well,drain;
    varying vec3 c;
    varying vec3 p;
    varying vec3 N;
    float noise(vec2 st){ return texture2D(soilNoise,st,-.33).g; }
  `;
  const mortar = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    vertexColors: true,
    side: T.DoubleSide,
    fragmentShader:
      common +
      `
      uniform vec3 footing;
      void main(){
        bool reservoir=abs(p.x-well.x)<5.;
        vec3 d=p-(reservoir?well:drain);
        vec2 uv=vec2(p.x+.615*p.z,p.y+.325*p.z);
        float rough=noise(uv*.415);
        float grains=noise(uv*1.327);
        float side=.58+.42*abs(dot(normalize(N),normalize(vec3(.2,.91,-.51))));
        float darken=exp(-.283*max(0.,p.z+.03))*(1.-.32*smoothstep(2.,5.,abs(d.x)));
        float caustic=noise((uv*.251+vec2(.041,.017)*time)*vec2(1.,1.87));
        float streaks=pow(.45+.55*max(.0,cos(uv.y*9.2+8.*caustic+time*1.67)),3.);
        vec3 lit=c*darken*side*(.18+1.85*rough)*(.441+1.07*grains);
        vec3 spill=reservoir ? vec3(.04,.522,.91) : vec3(.181,.36,.028);
        float glow=exp(-.73*abs(d.y)-.104*abs(d.z));
        if(!reservoir)glow*=1.-smoothstep(-.31,3.,p.z);
        if(reservoir){
          float rim=smoothstep(-.483,-.17,d.y)*(1.-smoothstep(.05,.36,d.y));
          lit+=vec3(.119,.061,.024)*(.4+rough*1.34)*rim;
          lit*=1.-.27*smoothstep(.16,.82,p.z);
        }
        lit+=spill*glow*(.094+.32*streaks)*(.093+rough*.38);
        lit*=.183+.839*smoothstep(-2.47,.21,d.y);
        lit*=reservoir?1.105:1.-smoothstep(.57,4.75,p.z)*.97;
        if(!reservoir && d.z>.34){
          float bounce=exp(-abs(d.z-1.935)*.674)*smoothstep(.725,1.795,abs(d.x)+.684*max(d.y,0.));
          lit+=sectionLight*vec3(.29,.791,.136)*c*bounce*(.21+.83*grains)*side;
        }
        lit*=.79+.63*grains;
        if(sectionLight<.5){
          // Warm brick catches the reflected water at the arch. The
          // curved returns disappear into the earthen sides of the cut.
          float dx=abs(d.x);
          if(!reservoir){
            vec2 span=vec2(d.x/1.942,(d.y-1.293)/2.326);
            span.x/=max(.68,1.+.139*span.y);
            float course=length(span);
            float mouth=smoothstep(.973,1.012,course)*(1.-smoothstep(1.19,1.234,course));
            float hot=exp(-10.22*abs(course-1.071))*(1.-smoothstep(.063,.416,d.z));
            float corner=smoothstep(2.867,5.326,dx+.297*abs(d.y-.64));
            float curve=1.-smoothstep(.54,2.051,p.z);
            float gloss=pow(max(0.,streaks),1.746);
            float rust=smoothstep(.086,.472,c.r+rough*.43);
            vec3 wet=vec3(.087,.231,.049)*glow*(.268+.727*gloss);
            float joints=mix(.19,1.,smoothstep(.092,.201,c.r+grains*.11));
            lit*=mix(.472,1.39,mouth)*(.998-.826*corner);
            lit+=wet*curve*grains*(.92-.579*corner);
            lit+=vec3(.126,.088,.021)*hot*joints*rust*(.43+1.13*rough);
            lit+=vec3(.137,.193,.061)*exp(-abs(course-.958)*31.)*grains*curve;
            float inner=exp(-.741*max(.0,d.z))*smoothstep(.891,.97,course);
            lit+=vec3(.172,.256,.061)*c*inner*rough;
            lit*=.557+.443*smoothstep(.064,1.115,4.55-d.y);
          }else{
            float rim=exp(-abs(d.y)*2.619);
            float shadow=1.-smoothstep(2.47,4.866,dx+.103*max(.0,d.y));
            lit*=vec3(.842,.876,.926)*(.472+.582*shadow);
            lit*=1.-.623*smoothstep(2.091,4.017,d.y);
            lit+=vec3(.032,.142,.283)*rim*grains*(.28+.639*shadow);
            float foot=1.-smoothstep(-2.41,-1.97,d.y);
            lit+=vec3(.061,.043,.032)*foot*side*(.28+rough)*grains;
            // Let the loose stones and the lowest course pick up the
            // local soil color. Retain the contact line under the brick.
            float dust=smoothstep(1.843,2.449,-d.y+dx*.049+.247*(grains-.46));
            float facing=.54+.55*side;
            float light=(.081+.501*rough)*(.274+1.426*grains)*facing;
            lit+=footing*light*dust*(.52+.41*smoothstep(1.64,3.87,dx));
          }
        }
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const wave = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    vertexColors: true,
    side: T.DoubleSide,
    fragmentShader:
      common +
      `
      void main(){
        bool reservoir=abs(p.x-well.x)<5.;
        vec3 d=p-(reservoir?well:drain);
        vec2 uv=vec2(d.x,d.z+d.y);
        float r=length(uv*vec2(.913,1.34));
        float flow=reservoir?.041:.532;
        float a=noise(uv*vec2(.171,.438)+vec2(.023,time*flow*.44));
        float b=noise(uv*vec2(.478,.619)+vec2(time*-.066,time*flow*.391));
        float f=sin(r*15.321-4.711*time+b*1.10);
        float ring=reservoir?pow(max(.0,f),7.)*exp(-r*.845):0.;
        float glint=pow(smoothstep(.21,.697,a*.536+.438*b+.041*ring),3.);
        float focus=reservoir?exp(-r*.493):pow(smoothstep(-5.38,1.019,-d.z),1.39);
        focus*=reservoir?1.:1.-.62*smoothstep(.63,1.57,abs(d.x));
        vec3 hue=reservoir?vec3(.041,.343,.508):vec3(.109,.201,.096);
        vec3 lit=hue*(.134+.638*a+.27*b)*focus;
        lit+=vec3(.673,.903,1.)*((reservoir?.973:.651)*glint+.56*ring)*focus;
        lit+=hue*exp(-r*r*2.25)*(reservoir?1.17:.12);
        if(!reservoir){
          lit*=.634+smoothstep(.47,.735,b*.75+a*.43)*.68;
          lit+=vec3(.717,.79,.766)*smoothstep(.211,.72,glint)*smoothstep(-.92,.72,-d.z)*.33;
        }
        float impulse=length(uv*vec2(.9,1.37))-shock*5.912+(b*.63+a*.392);
        float waveCrest=exp(-abs(impulse)*1.798)*pow(.5+.5*cos(impulse*11.+b*1.2),3.);
        lit+=vec3(.731,.952,1.)*waveCrest*(.21+.723*a)*(reservoir?.94:focus*.46);
        float fall=1.-abs(N.y);
        lit+=vec3(.192,.277,.226)*fall*(.12+.92*glint);
        if(fall>.54&&!reservoir)lit*=.247+1.28*b*b;
        if(reservoir)lit+=.17*vec3(.1,.5,1.)*exp(-abs(d.x)*.544);
        if(sectionLight<.5 && !reservoir){
          float curl=smoothstep(.399,.879,-d.z)*(1.-smoothstep(1.,1.233,-d.z));
          float shine=clamp(.118+glint*1.34+.316*ring,.08,1.06);
          float streak=texture2D(soilNoise,vec2(1.367*d.x,.344*d.z-.84*time)).g;
          float running=smoothstep(.27,.676,streak+.313*a);
          lit*=vec3(.744,.907,.997)*(.658+.518*running);
          lit+=vec3(.624,.723,.691)*curl*shine*running;
          lit+=vec3(.274,.452,.37)*pow(running,4.)*(.236+shine)*fall;
        }
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  walls.finish(parent, mortar, false, false);
  surface.finish(parent, wave, false, false);
  return (t, shock = -9) => {
    uniforms.time.value = t;
    uniforms.shock.value = shock;
  };
}
