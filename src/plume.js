// Time-parametric water and steam. A release starts at the scar recorded by
// the simulation. Replaying a particular tick gives the same trajectories
// even when no intervening frames have been drawn.
import * as T from 'three';
import { mesh, group, v, rgb, clamp, smoothstep, max } from './geometry.js';
import { mkrng, SURF, PX } from './simulation.js';
import { waterLine } from './floodwater.js';

function stream(parent, name, count, seed, uniforms, vert, frag, add = false, steps = 1) {
  const r = mkrng(seed);
  const geo = new T.InstancedBufferGeometry(),
    base = new T.PlaneGeometry(2, 2, 1, steps);
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  geo.setAttribute(
    'particle',
    new T.InstancedBufferAttribute(
      Float32Array.from({ length: count * 4 }, () => r()),
      4,
    ),
  );
  geo.instanceCount = count;
  const m = new T.ShaderMaterial({
    name,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: header + 'attribute vec4 particle;\n' + vert,
    fragmentShader: header + frag,
  });
  const o = mesh(parent, geo, m, false, false);
  o.name = name;
  o.renderOrder = add ? 6 : 5;
  o.frustumCulled = false;
  return o;
}
const header = `
  uniform float t, emergence, force, spread, density, tilt, flow, turbulence;
  uniform vec3 tint, wind;
  varying vec2 uvP;
  varying vec3 pigment;
  varying float k;
  varying vec3 uvSmoke;
`;
const rise = `
  void main(){
    float span=(1.56+particle.x*.94)*flow;
    float a=fract(t/span+particle.w);
    float age=a*span;
    float bearing=particle.z*6.283185+1.67*a;
    vec3 dir=vec3(cos(bearing),0.,sin(bearing));
    vec3 p=dir*(.087+.44*pow(a,.77))*particle.y;
    p.x+=tilt*a*(1.66-a);
    p+=wind*(.24+.76*a)*a;
    p.y+=a*(1.+.35*particle.y)*(.77+.71*(1.-a));
    p.x+=.087*sin(t*1.77+particle.y*3.7+a*6.)*a;
    p.z+=.18*a*sin(t*.78+particle.x*5.5);
    p*=force;
    p.y+=emergence;
    float radius=spread*(.16+pow(a,.75)*1.72)*(.71+.43*particle.y);
    vec4 view=modelViewMatrix*vec4(p,1.);
    view.xy+=position.xy*radius*vec2(.97,1.08);
    gl_Position=projectionMatrix*view;
    float spin=bearing+particle.x*t*.312;
    mat2 rot=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
    uvP=rot*position.xy;
    uvSmoke=vec3(particle.zw+vec2(.028,-.071)*t+uvP*(.135+.157*a),age*.207);
    pigment=tint*(.49+particle.x*.43+.24*a);
    k=step(age,t)*density*(.57+.43*particle.y)*(1.-smoothstep(.16,1.,a));
    k*=clamp(-view.z*.4,0.,1.);
  }
`;
const cloud = `
  uniform sampler2D grit;
  void main(){
    float rad=dot(uvP,uvP);
    if(rad>1.)discard;
    vec2 u=uvSmoke.xy;
    float n=texture2D(grit,u).g;
    n+=.47*texture2D(grit,2.056*u+vec2(.014,-uvSmoke.z)).g;
    float a=k*max(0.,1.-rad*1.11-(.437-n)*turbulence);
    gl_FragColor=vec4(pigment*(.77+.32*n),a*min(1.,3.7*(1.-rad)));
    #include <colorspace_fragment>
  }
`;
const spray = `
  void main(){
    float theta=particle.x*6.283185;
    float aperture=pow(particle.y,1.71);
    float thrust=(.76+.27*particle.z)*force;
    float speed=thrust*(1.-aperture*.283);
    float flight=max(.43,speed/16.087);
    float age=fract(particle.w+t/flight)*flight;
    float swirl=.25*cos(23.*(t-age));
    vec3 vel=vec3(cos(theta)*(.76+7.4*aperture)+tilt*thrust+swirl,
                  speed,sin(theta)*(.76+7.4*aperture)+.072*thrust);
    vec3 p=vel*age+vec3(.128*cos(theta),emergence-16.087*age*age,.068*sin(theta));
    vel.y-=32.174*age;
    vec4 point=modelViewMatrix*vec4(p,1.);
    vec2 along=(mat3(modelViewMatrix)*vel).xy;
    float radius=(.009+.021*particle.w)*spread;
    vec2 side=normalize(along+vec2(.001,-.001));
    float lengthFt=(.008+.008*particle.z)*length(along)+radius;
    point.xy+=vec2(side.y,-side.x)*position.x*radius+side*position.y*lengthFt;
    gl_Position=projectionMatrix*point;
    uvP=position.xy;
    float foam=.94+.52*particle.x;
    pigment=mix(tint*foam,vec3(.92,.974,1.),particle.z*.83);
    k=density*step(age,t)*(.42+.58*particle.w)*(1.-smoothstep(.55,1.,age/flight));
  }
`;
// Small sheets fold over one another close to the outlet. These share
// the velocities of the ballistic spray and break up before the apex.
const column = `
  void main(){
    float ordinal=particle.w;
    float layer=particle.x*6.283185;
    float foot=mix(.06,.174,particle.y);
    float path=.5+.5*position.y;
    float age=path*min(t,.51*force/32.174)*(.56+particle.z*.82);
    float x=sin(layer),z=cos(layer);
    float wobble=.51*cos((t-age)*23.)+.37*sin(21.*age+layer*2.);
    vec3 vel=vec3(x*.89+tilt*force+wobble,force*(.75+.25*particle.z),z*.74+.072*force);
    vec3 p=vel*age+vec3(foot*x,emergence-16.087*age*age,foot*z);
    vec4 view=modelViewMatrix*vec4(p,1.);
    view.x+=position.x*(.062+.212*path)*(.62+ordinal);
    gl_Position=projectionMatrix*view;
    uvP=vec2(position.x,path);
    uvSmoke=vec3(particle.zy,age*2.-t*1.1);
    pigment=mix(tint,vec3(1.,.97,.86),particle.w);
    k=(.47+.41*particle.z)*density;
  }
`;
const froth = `
  uniform sampler2D grit;
  void main(){
    float n=texture2D(grit,uvSmoke.xy+vec2(.107*uvP.x,uvSmoke.z)).g;
    float a=1.-smoothstep(.36,1.,uvP.y+.69*(.43-n));
    float b=1.-smoothstep(.22,1.,abs(uvP.x));
    gl_FragColor=vec4(pigment*(.69+n*.52),a*b*k);
    #include <colorspace_fragment>
  }
`;
const streak = `
  void main(){
    float a=clamp(1.-dot(uvP,uvP),0.,1.);
    gl_FragColor=vec4(pigment,k*smoothstep(.0,.71,a));
    #include <colorspace_fragment>
  }
`;
function params(map, c, wind) {
  return {
    t: { value: 0 },
    emergence: { value: 0 },
    grit: { value: map },
    force: { value: 5.7 },
    spread: { value: 1.3 },
    density: { value: 0.14 },
    tilt: { value: 0 },
    flow: { value: 1 },
    tint: { value: rgb(c) },
    wind: { value: wind },
    turbulence: { value: 0.633 },
  };
}

// Atmospheric steam from a vent. A warm low source and cooler veil can
// overlap while sharing a single, periodically sampled noise field.
export function vent(
  parent,
  M,
  {
    seed = 174,
    c = 0xeee5d8,
    origin = v(),
    wind = v(0.34, 0, -0.07),
    pressure = 5.75,
    width = 1.49,
    density = 0.147,
    flow = 1.14,
    count = 62,
  } = {},
) {
  const u = params(M.earth.map, c, wind);
  const puff = stream(parent, 'Steam', count, seed, u, rise, cloud);
  puff.position.copy(origin);
  u.force.value = pressure;
  u.spread.value = width;
  u.density.value = density;
  u.flow.value = flow;
  return {
    g: puff,
    u,
    update(t) {
      u.t.value = t + 8;
    },
  };
}
export function release(parent, M, game, o, face, reduce = false) {
  const { center, normal } = face,
    g = group(parent, center.x, center.y, 0.573);
  const wet = !!o.strike?.flood,
    steam = !!o.steam,
    gas = o.id === 'gas',
    electric = o.id === 'electric';
  const seed = (o.x * 1818) | 0;
  const mist = params(
    M.earth.map,
    steam ? 0xfff1df : wet ? 0xc4dcf0 : electric ? 0x7b8391 : 0xab906f,
    v(wet ? -0.053 : -0.288, 0, -0.13),
  );
  const pressure = wet ? (o.id === 'awss' ? 32.5 : 25.3) : steam ? 11.1 : gas ? 6.87 : 3.3;
  const cloudP = stream(g, 'Mist', wet ? 64 : 88, seed, mist, rise, cloud);
  mist.flow.value = wet ? 0.502 : gas ? 0.706 : steam ? 0.85 : 0.62;
  mist.tilt.value = normal.x * 0.27;
  const jet = params(M.earth.map, wet ? 0x679cba : 0xff974a, v());
  jet.tilt.value = normal.x * 0.19 - 0.041;
  const sprayP =
    wet || electric
      ? stream(g, wet ? 'Pressure jet' : 'Sparks', wet ? 1100 : 242, seed + 42, jet, spray, streak, electric)
      : null;
  const core = wet ? stream(g, 'Spout', 17, seed + 12, jet, column, froth, false, 15) : null;
  const lifetime = wet ? 12 : steam ? 9.65 : gas ? 3.37 : 2.15;
  function update() {
    const age = game.state.t - o.scar.time;
    g.visible = age >= 0 && age < lifetime;
    if (!g.visible) return;
    const pump = 1 - smoothstep(age, wet ? 1.02 : steam ? 2.17 : 0.32, lifetime - 0.54);
    const ripple = 0.98 + 0.021 * Math.cos(age * 19);
    const water = wet ? max(0, (SURF - waterLine(game)) / PX - center.y) : 0;
    for (const u of [mist, jet]) {
      u.t.value = age;
      u.emergence.value = water;
    }
    mist.force.value = pressure * (wet ? 0.334 : 0.87) * (0.32 + 0.68 * pump);
    mist.spread.value = (wet ? 1.681 : steam ? 2.31 : 1.76) * (0.47 + 0.53 * pump);
    mist.density.value = (wet ? 0.128 : steam ? 0.21 : 0.112) * pump;
    cloudP.visible = pump > 0.002;
    if (sprayP) {
      const power = wet ? pump : 1 - smoothstep(age, 0.044, 0.44);
      sprayP.visible = power > 0.005 && (!reduce || !electric);
      if (core) core.visible = sprayP.visible;
      jet.density.value = (wet ? 0.897 : 1.51) * power;
      jet.spread.value = wet ? 0.929 : 0.77;
      jet.force.value = wet ? pressure * (0.47 + 0.53 * power) * ripple : 19.5;
    }
  }
  return { g, update, cloud: cloudP, spray: sprayP, lifetime };
}
