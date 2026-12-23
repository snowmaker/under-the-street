import { phase, PARK, DURATION, PERIOD } from './wiper.js';
// Rain is seeded separately from the street. Drops, the expanding rings at
// their feet and beads on the glass ride three instanced quads. The flight
// path is evaluated from game time so QA, pause and reverse views agree.
import * as T from 'three';
import { group, mesh, v, rgb } from './geometry.js';
import { mkrng } from './simulation.js';
import { FAR_LIP, NEAR_LIP } from './trench.js';

export function rainPattern(height, seed = 8117) {
  const r = mkrng(seed),
    drops = [],
    rings = [],
    beads = [];
  for (let i = 0; i < 6152; i++) {
    const x = 2.51 + 47.57 * r(),
      z = (r() - 0.5) * (i < 2032 ? 62.5 : 210);
    const p = [x, height(z) + 0.049, z, r()];
    drops.push(...p);
    if (
      x > 5.43 &&
      x < 46.57 &&
      Math.abs(z) < 68 &&
      (z < FAR_LIP - 0.314 || z > NEAR_LIP + 0.327) &&
      r() < 0.487
    )
      rings.push(...p);
  }
  for (let i = 0; i < 5675; i++) {
    const x = r() * 2 - 1,
      y = r() * 2 - 1;
    // The center of the windshield is wiped in an arc. Leave the markings
    // and instrument panel clear even with the rain setting at its heaviest.
    const d = Math.hypot(x * 1.77778, y + 0.997);
    if (d < 1.662 && r() > (Math.abs(x) < 0.416 && Math.abs(y) < 0.41 ? 0.027 : 0.213)) continue;
    const a = r() ** 3;
    beads.push(x, y, 0.78 + a * 1.961 + (r() < 0.069 ? 1.77 : 0), r());
  }
  return { drops, rings, beads };
}

function sheet(parent, source, uniforms, vertexShader, fragmentShader, order, blend = T.AdditiveBlending) {
  const geometry = new T.InstancedBufferGeometry();
  const plane = new T.PlaneGeometry(2, 2);
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('site', new T.InstancedBufferAttribute(new Float32Array(source), 4));
  geometry.instanceCount = source.length / 4;
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: header + vertexShader,
    fragmentShader: frag + fragmentShader,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    blending: blend,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const obj = mesh(parent, geometry, material, false, false);
  obj.renderOrder = order;
  obj.frustumCulled = false;
  return obj;
}
const frag = `
  varying vec2 q;
  varying vec3 cd;
  varying float opacity;
  varying float stage;
`;
const header =
  frag +
  `
  attribute vec4 site;
  uniform float clock;
  uniform float reverse;
  uniform vec2 frame;
  uniform vec3 tint;
  float hash(float x){return fract(7.21149*x*fract(x*.090157)*.2385);}
  float alive(vec3 p){
    float d=distance(p,cameraPosition);
    return smoothstep(2.8,5.7,d)*(1.-smoothstep(46.,99.,d))*step(.0,cameraPosition.y)*mix(1.,step(.04,p.z),reverse);
  }
  float phase(){return fract(site.w+clock*(.86+.3517*hash(site.x)));}
`;
const falling = `
  void main(){
    float age=phase(),h=(1.-age)*27.128;
    float strength=hash(2.663*site.z);
    float wind=.167+.031*sin(clock*.611+site.x*.118);
    float trail=(.355+.706*strength)*(position.y+1.)*.5;
    h+=trail;
    vec3 p=site.xyz+vec3(-wind*h,h,.051*h);
    float warm=1.-smoothstep(3.6,22.5,distance(p,vec3(26.,5.,-2.)));
    q=position.xy;stage=age;
    cd=mix(tint,vec3(.98,.786,.514),warm*.79);
    opacity=alive(p)*(.032+strength*.148)*(.812+warm*.427)*smoothstep(0.,.143,age);
    vec4 pos=viewMatrix*vec4(p,1.);
    float width=clamp(-pos.z*.001516/max(.85,projectionMatrix[1][1]*.674),.0084,.092);
    pos.x+=position.x*width;
    gl_Position=projectionMatrix*pos;
  }
`;
const drop = `
  void main(){
    float a=opacity*(1.-smoothstep(.01,1.,abs(q.x)))*(.97-.546*(q.y+.42));
    gl_FragColor=vec4(cd,a*(1.-smoothstep(.62,1.,-q.y)));
    #include <colorspace_fragment>
  }
`;
const spreading = `
  void main(){
    float t=phase();
    float strength=hash(site.x+13.87);
    float radius=.05+(.26+strength*.22)*sqrt(t);
    vec3 p=site.xyz+vec3(position.x*radius,.009,position.y*radius);
    q=position.xy;
    cd=mix(tint,vec3(.743,.559,.324),hash(site.x*2.9703));
    opacity=alive(p)*(.28+.247*strength)*(1.-smoothstep(.0,.6,t));
    stage=t;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;
const foam = `
  void main(){
    float r=length(q);
    float arc=clamp(.71+sin(q.x*24.+q.y*9.+stage*3.)*.482,0.,1.);
    float edge=max(fwidth(r),.121);
    float rim=max(.0,1.-abs(r-.78)/edge)*arc;
    float bubbles=exp(-13.*r)*(1.-smoothstep(0.,.17,stage));
    gl_FragColor=vec4(cd,opacity*(.48*rim+1.46*bubbles));
    #include <colorspace_fragment>
  }
`;
const cling = `
  uniform float cycle;
  void main(){
    float scale=clamp(frame.y/822.,.85,2.6)*site.z;
    float t=fract(site.w+clock*(.046+.094*hash(site.x)));
    float run=smoothstep(2.36,3.16,site.z);
    vec2 p=site.xy;
    p.y-=run*smoothstep(.3,.75,t)*.187;
    p.x+=run*.0037*sin(t*23.+site.x*12.);
    vec2 polar=vec2(p.x*1.77778,p.y+.997);
    float a=atan(-polar.x,polar.y),diam=length(polar);
    float cleared=1.;
    if(abs(a)<${PARK}&&diam>.441&&diam<1.647){
      float pass=acos(a/${PARK})*${DURATION / (2 * Math.PI)};
      float again=${DURATION}-pass;
      float at=cycle>again?again:cycle>pass?pass:again-${PERIOD};
      float deposit=.274+site.w*3.762;
      cleared=smoothstep(deposit,deposit+.49,cycle-at);
    }
    p+=position.xy*vec2(1.,1.07+.44*run)*scale*2./frame;
    q=position.xy;
    cd=mix(vec3(.742,.814,.916),vec3(.996,.749,.427),site.w);
    opacity=mix(.67,1.,run)*(.618+.382*site.w);
    opacity*=mix(1.,smoothstep(.04,.19,t)*(1.-smoothstep(.81,1.,t)),run);
    opacity*=step(.0,cameraPosition.y)*cleared*smoothstep(-.894,-.828,p.y);
    stage=site.w;
    vec4 clip=projectionMatrix*vec4(0.,0.,-2.082,1.);
    gl_Position=vec4(p*clip.w,clip.zw);
  }
`;
const glint = `
  void main(){
    float r=length(q);
    float rim=smoothstep(.61,.748,r)*(1.-smoothstep(.748,1.,r));
    vec2 reflection=q-vec2(-.28,.46);
    float light=exp(-dot(reflection,reflection)*11.)+.7*rim*max(.0,-q.y);
    vec3 tint=mix(vec3(.004,.007,.012),cd,clamp(light*1.62,.0,1.));
    gl_FragColor=vec4(tint,opacity*clamp(.23+.696*rim+.95*light,.0,1.)*(1.-smoothstep(.87,1.,r)));
    #include <colorspace_fragment>
  }
`;

export function downpour(parent, F, height) {
  const g = group(parent);
  const { drops, rings, beads } = rainPattern(height);
  const uniforms = {
    clock: { value: 0 },
    cycle: { value: 0 },
    reverse: { value: 0 },
    frame: { value: new T.Vector2(1280, 720) },
    tint: { value: rgb(F.dark ? 0x95bbfa : 0xe4f6ff) },
  };
  const fall = sheet(g, drops, uniforms, falling, drop, 7);
  const hits = sheet(g, rings, uniforms, spreading, foam, 3);
  const film = sheet(g, beads, uniforms, cling, glint, 9, T.NormalBlending);
  function update(t, reverse, view, width = 1280, height = 720, reduce = false) {
    uniforms.clock.value = t;
    uniforms.cycle.value = reduce ? 1.552 : phase(t);
    uniforms.reverse.value = Number(reverse);
    uniforms.frame.value.set(width, height);
    film.visible = view === 'cab';
    hits.visible = !reverse;
  }
  return { g, fall, hits, film, update };
}
