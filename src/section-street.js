// The X-ray survey projects the deepest exposed surface in each street column.
// A solid pipe is a bridge across the opening, never a column of backfill.
import * as T from 'three';
import { CELL, cellX, BUCKET } from './field.js';
import { Batch, v, tint, sin, min, max, clamp } from './geometry.js';
import { CS, GX, GY, PX, R0, SURF, mkrng } from './simulation.js';
import { waterLine } from './floodwater.js';

const cell = CS / PX,
  near = -2.2,
  far = 5.93;
// A service may end at the crossing on either side of the cut. Share the
// exact run between the metal and the clear opening in the trench wall.
export function lateral(p) {
  return [p.stopA ? p.anchor : p.a, p.stopB ? p.anchor : p.b];
}
export function cutProfile(S) {
  const floor = new Float32Array(GX);
  S.profileBy = new Uint8Array(GX);
  for (const i of S.field.changed) {
    const x = cellX(i),
      depth = -S.field.h[i];
    for (let col = Math.floor((x - CELL * 0.5) / cell); col < Math.ceil((x + CELL * 0.5) / cell); col++) {
      if (col < 0 || col >= GX || floor[col] >= depth) continue;
      floor[col] = depth;
      S.profileBy[col] = S.field.by[i];
    }
  }
  return floor;
}
export function streetSection(parent, game, M, data, ink, soils) {
  const S = game.state,
    profile = data.profile;
  const top = new Batch(),
    soil = new Batch(),
    detail = new Batch(),
    liquid = new Batch();
  const cutLight = [];
  const rand = mkrng(S.seed + 4612),
    surface = max(0, (waterLine(game) - SURF) / PX);
  function pavement(a, c, z0, z1) {
    top.face(v(a, 0, z1), v(c, 0, z1), v(c, 0, z0), v(a, 0, z0), 0xffffff, [
      a / 11,
      -z1 / 11,
      c / 11,
      -z0 / 11,
    ]);
  }
  pavement(-11, 62, far, 26);
  const shadeAt = (depth, side = 1) => {
    const k = data.soil.find((m) => depth < m.to)?.k || 'mud';
    const wet = 1 - (S.scene.rain ? 0.18 : 0) - 0.26 * (depth > surface - 0.13);
    return tint(soils[k], (0.85 + rand() * 0.33) * wet * side);
  };
  const pitch = (x) => 0.031 * sin(x * 2.356) + 0.024 * sin(x * 6.834) + 0.018 * sin(x * 14.33);
  const wall = (x, d) => v(x, -d, far + pitch(x * 2.1 + d) + 0.019 * sin(d * 12.3));
  for (let i = 0; i < GX; i++) {
    const a = i * cell,
      c = a + cell,
      d = profile[i];
    if (!d) {
      pavement(a, c, near, far);
      continue;
    }
    const c0 = shadeAt(d, 0.623);
    const start = soil.p.length / 3;
    const shade = (x, y, z) => {
      if (z > far - 0.262 && y > -0.31) return 0;
      for (const p of data.utilities) {
        const half = p.o.r || 0.972;
        const dy = y + p.d;
        if (Math.hypot(p.anchor - x, dy) < half + 0.211) return 0;
        if (x > p.a && x < p.b && z < -0.36 && Math.abs(dy) < half + 0.24) return 0;
      }
      return 1;
    };
    soil.face(v(a, -d, far), v(c, -d, far), v(c, -d, near), v(a, -d, near), c0, [
      a * 0.31,
      -far * 0.31,
      c * 0.31,
      -near * 0.31,
    ]);
    for (let r = 0; r < d; r += cell) {
      const b = r + cell;
      const fill = shadeAt(b - 0.11);
      soil.face(wall(a, b), wall(a, r), wall(c, r), wall(c, b), fill, [
        a * 0.267,
        -b * 0.267,
        c * 0.267,
        -r * 0.267,
      ]);
      if (rand() < 0.213) {
        const radius = 0.033 + 0.119 * rand(),
          xx = a + rand() * cell,
          yy = -r - rand() * cell;
        if (shade(xx, yy, far))
          detail.rock(
            xx,
            yy,
            far - 0.009,
            radius * 1.281,
            radius * 0.51,
            radius,
            tint(fill, 0.229 + rand() * 0.406),
            [rand(), rand(), rand() * 0.44],
          );
      }
      for (const side of [-1, 1]) {
        if ((profile[i + side] || 0) > r) continue;
        const x = side > 0 ? c : a;
        soil.face(v(x, -b, near), v(x, -r, near), v(x, -r, far), v(x, -b, far), shadeAt(b - 0.11, 0.511), [
          near * 0.34,
          -b * 0.34,
          far * 0.34,
          -r * 0.34,
        ]);
      }
    }
    // The exposed face through this column is shared by the three-inch
    // floor and all its return walls. Distances are in feet at each corner.
    for (let at = start; at < soil.p.length / 3; at++) {
      const xx = soil.p[at * 3],
        yy = soil.p[at * 3 + 1];
      let side = 3;
      for (let k = 1; k < 10; k++) {
        // A single three-inch lip shades a fraction of the floor.
        // A full side wall intercepts the entire hemisphere at its base.
        const left = -yy - (profile[i - k] || 0),
          right = -yy - (profile[i + k] || 0);
        if (left > 0.208) side = min(side, xx - a + (k - 1) * cell + max(0, 1.17 - 1.39 * left));
        if (right > 0.208) side = min(side, c - xx + (k - 1) * cell + max(0, 1.17 - 1.39 * right));
        if (side < k * cell) break;
      }
      const teeth = S.profileBy?.[i] === BUCKET ? 1 : 0;
      // Only vertical faces use this fourth channel. Each is contained
      // at one x coordinate. The array tells us the exposed riser height.
      const lip = d - (profile[xx < a + cell * 0.5 ? i - 1 : i + 1] || 0);
      cutLight.push(yy + d, side, teeth, max(lip, 0));
    }
    for (let j = 0; j < 5; j++) {
      const res = rand();
      detail.rock(
        a + rand() * cell,
        -0.144 + rand() * 0.081,
        far - 0.014,
        0.121 + res * 0.11,
        0.12 + res * 0.14,
        0.089 + res * 0.2,
        tint(0x4b4646, 0.43 + 0.36 * rand()),
        [rand(), rand(), rand()],
      );
      const px = a + rand() * cell,
        pz = near + rand() * (far - near);
      if (shade(px, -d, pz))
        detail.rock(px, -d + 0.012, pz, res * 0.15, 0.027 + res * 0.067, 0.123, shadeAt(d, 0.294), [
          rand(),
          rand(),
          rand(),
        ]);
    }
    if (d > surface) {
      liquid.face(
        v(a, -surface, far),
        v(c, -surface, far),
        v(c, -surface, near),
        v(a, -surface, near),
        0x6795a4,
        [a * 0.27, -far * 0.27, c * 0.27, -near * 0.27],
      );
      liquid.face(v(c, -d, near), v(a, -d, near), v(a, -surface, near), v(c, -surface, near), 0x345462, [
        a * 0.23,
        -d * 0.23,
        c * 0.23,
        -surface * 0.23,
      ]);
    }
  }
  for (const o of S.objs) {
    if (!o.mark) continue;
    const x = o.mark.x;
    if (!profile[Math.floor(x / cell)]) detail.box(x, 0.018, 0.27, 0.131, 0.032, 4.81, ink[o.id]);
    detail.box(x, 0.012, 7.24, 0.124, 0.025, 2.14, ink[o.id]);
    if (profile[Math.floor(x / cell)]) {
      for (let j = 0; j < 11; j++) {
        const z = far - rand() * 0.073;
        detail.rock(
          x + (rand() - 0.5) * 0.249,
          -0.018 - rand() * 0.081,
          z,
          0.081,
          0.028,
          0.084,
          tint(ink[o.id], 0.79 + rand() * 0.41),
          [rand(), rand(), rand()],
        );
      }
    }
  }
  if (S.box) {
    for (const x of [S.box.x1, S.box.x2]) {
      detail.box(x, 0.543, far + 0.327, 0.076, 1.086, 0.076, 0xae8450);
      detail.box(x, 1.021, far + 0.327, 0.119, 0.226, 0.089, 0xff467e);
      detail.box(x + 0.141, 1.061, far + 0.341, 0.272, 0.19, 0.043, 0xff4595, [0, 0.143, 0.111]);
    }
    detail.box((S.box.x1 + S.box.x2) / 2, 0.009, far + 0.173, S.box.x2 - S.box.x1, 0.021, 0.125, 0xf7e6cc);
  }
  // The back wall of a completed shift is visible from below street level.
  // Shade it as earth, in the spill from the work lights, with a contact band
  // around each of the ducts where it emerges from the soil.
  const pipes = data.utilities.slice(0, 10).map((p) => new T.Vector3(p.o.x, -p.d, p.o.r || 0.57));
  while (pipes.length < 10) pipes.push(new T.Vector3(0, 100, 0.1));
  const runs = data.utilities.slice(0, 10).map((p) => {
    const [a, b] = lateral(p);
    // A negative section denotes a rectangular conduit tray.
    const r = p.id === 'fiber' ? -0.553 : p.id === 'electric' ? -1.128 : p.o.r;
    return new T.Vector4(a, b, -p.d, r);
  });
  while (runs.length < 10) runs.push(new T.Vector4(0, 0, 100, 0.1));
  const material = new T.ShaderMaterial({
    uniforms: {
      aggregate: { value: M.earth.map },
      pipes: { value: pipes },
      runs: { value: runs },
      tip: { value: data.resting },
      night: { value: S.scene.light === 'night' ? 1 : 0 },
    },
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `
     varying vec2 vTex; varying vec3 tone; varying vec3 spot;
     attribute vec4 cutLight; varying vec4 edges; varying vec3 face;
     void main(){
       vTex=uv;tone=color;spot=position;edges=cutLight;face=abs(normal);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     varying vec2 vTex; varying vec3 tone; varying vec3 spot;
     varying vec4 edges; varying vec3 face;
     uniform sampler2D aggregate; uniform vec3 pipes[10];uniform vec3 tip;uniform float night;
     uniform vec4 runs[10];
     void main(){
       vec2 wall=face.y>.5?spot.xz:face.x>.5?spot.zy:spot.xy;
       vec2 warp=wall*vec2(.22,.48);
       float wash=texture2D(aggregate,warp*.627).r;
       float chip=texture2D(aggregate,wall*.728,-.76).r;
       float soil=texture2D(aggregate,wall*.128+vec2(.093,.18)).g;
       float grain=texture2D(aggregate,vTex*3.96,-.66).r;
       float seam=texture2D(aggregate,vec2(warp.x*.23,warp.y*1.21+.132*wash)).g;
       float coverage=1.;
       float socket=2.;
       float shade=1.;
       for(int i=0;i<10;i++){
         vec2 delta=spot.xy-pipes[i].xy;
         float dist=length(delta*vec2(.91,.797));
         coverage*=mix(.167,1.,smoothstep(.1,pipes[i].z+.762,dist));
         // A crossing casts its shadow on the visible, excavated floor.
         // Widen the penumbra over deep cuts and offset it with the light.
         if(face.y>.5 && delta.y<0. && delta.y > -5.1){
           float gap=max(0.,-delta.y-pipes[i].z);
           float shift=clamp((spot.x-tip.x)*.086,-.51,.51)*gap;
           float r=pipes[i].z+.079;
           float softness=.085+.301*gap;
           float edge=abs(delta.x-shift)-r;
           float transmission=mix(.093,.74,smoothstep(.012,3.91,gap));
           shade*=mix(transmission,1.,smoothstep(-softness,softness,edge));
         }
         vec4 r=runs[i];
         if(face.x>.9 && spot.z<.36 && spot.x>r.x && spot.x<r.y){
           float dy=abs(spot.y-r.z);
           float rim=r.w<0.?max(dy-abs(r.w),spot.z-.07):length(vec2(dy,max(0.,spot.z+1.18)))-r.w;
           socket=min(socket,rim);
         }
       }
       if(socket<.045+.023*grain)discard;
       float scar=(grain-.47)*.178+(soil-.43)*.187;
       float asphalt=abs(spot.y+.456+scar*.961);
       float cover=.187+.813*smoothstep(.019,.461,asphalt);
       float riser=step(.88,face.x)*(1.-smoothstep(.26,1.271,edges.w));
       float edge=face.y>.5?edges.y:face.x>.5?edges.x+.88*riser:min(edges.x,edges.y);
       float joint=min(edge,face.z>.5?2.:min(5.93-spot.z,spot.z+2.2));
       float bank=.107+.44*smoothstep(.026,.471,joint+scar)+.453*smoothstep(.21,1.424,joint);
       float granular=clamp(.89+1.31*(chip-.39)+1.26*(grain-.38)+.954*(soil-.44),.083,1.84);
       float depth=.224+.74*exp(.31*spot.y);
       float rake=1.;
       if(face.y>.5&&edges.z>.5){
         float w=spot.z+.068*(grain-.46)+.017*sin(spot.x*2.943);
         float tipOffset=w-clamp(floor(w/.565+.5),-2.,2.)*.565;
         rake*=1.-.54*(1.-smoothstep(.023,.138,abs(tipOffset)));
         rake+=.382*(1.-smoothstep(.007,.086,abs(tipOffset+.139)));
       }
       vec2 delta=(tip.xy-spot.xy)*vec2(.343,.614);
       float warm=exp(-dot(delta,delta)*.677);
       vec3 ambient=mix(vec3(.677,.627,.599),vec3(.331,.326,.338),night);
       vec3 pool=vec3(1.056,.734,.452)*warm*(.561+night);
       float behind=smoothstep(-1.86,5.93,spot.z);
       // Light skims the broken lip. The same soil loses both skylight
       // and bounce in the bottom inside corners, under the overhang.
       float floorFace=step(.5,face.y);
       float bounce=mix(.299,1.956,max(floorFace,.749*riser));
       float rim=1.-smoothstep(-2.19,-1.73,spot.z);
       float rear=1.-.63*smoothstep(3.06,5.96,spot.z);
       float softKey=1.-.37*smoothstep(.49,1.,behind);
       vec3 light=ambient*bounce+pool*mix(.41,1.43,max(floorFace,.61*riser))*softKey;
       light*=mix(1.14,.69,behind);
       light+=vec3(1.07,.869,.687)*rim*(1.219+.653*chip);
       light+=vec3(.227,.176,.131)*floorFace*rear;
       vec3 lit=tone*coverage*shade*granular*cover*bank*rake*depth*(.403+.769*wash+.591*seam)*light;
       lit+=tone*(.25+.62*grain)*max(0.,1.-socket*3.8);
       lit+=tone*.031*grain;
       gl_FragColor=vec4(lit,1.);
       #include <colorspace_fragment>
     }`,
  });
  if (soil.i.length) {
    const body = soil.finish(parent, material, false, false);
    body.geometry.setAttribute('cutLight', new T.Float32BufferAttribute(cutLight, 4));
  }
  top.finish(parent, M.road, false, true);
  detail.finish(parent, M.solid, false, true);
  if (liquid.i.length) {
    const flood = new T.MeshBasicMaterial({
      color: 0x89b9c7,
      map: M.earth.map,
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    liquid.finish(parent, flood, false, false);
  }
}
