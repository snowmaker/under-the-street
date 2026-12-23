// The sky and the haze meet just beyond the last block. The two sky bands
// change with the work order, while simulated time only advances the clouds.
import * as T from 'three';
import { v, mesh, rgb, clamp, group } from './geometry.js';

export function forecast(S) {
  const key = S.scKey;
  const dark = S.scene.light === 'night',
    dusk = S.scene.light === 'dusk';
  const rain = !!S.scene.rain;
  const fog = !!(S.scene.fogLook || S.scene.hard === 'fog');
  const hill = key === 'russian',
    sunset = key === 'sunset' || key === 'sunsetfog';
  let settings = dark
    ? [0x060917, 0x293349, 0xb8d4ff, 0.7, 0x8cace5, 0xe39a6b, 0.68, 0.0043]
    : dusk
      ? [0x37375e, 0xf59b60, 0xffa65c, 2.12, 0xbcc5e5, 0xc68365, 1.16, 0.00276]
      : hill
        ? [0x364b6a, 0xc7a58e, 0xffb768, 1.51, 0xbecbe2, 0xe8bd92, 1.12, 0.00319]
        : sunset
          ? [0x2984cf, 0xe1e7df, 0xffe1a6, 3.58, 0xd0eaff, 0xf6cd9d, 1.51, 0.00166]
          : [0x286eb1, 0xffe4be, 0xffd795, 4.12, 0xdfefff, 0xffc281, 1.51, 0.002035];
  if (key === 'chinatown' && !fog)
    settings = [0x070c1c, 0x292439, 0xc6d4ff, 0.66, 0x91bbff, 0xe49a68, 0.79, 0.0046];
  if (rain && dark) settings = [0x090f1e, 0x253248, 0xabc4f4, 0.52, 0x91b5ff, 0xd29161, 0.77, 0.0053];
  if (key === 'fidi' && !fog) {
    settings[1] = 0x1c2d43;
    settings[7] = 0.00365;
  }
  if (rain && !dark)
    settings = hill
      ? [0x192d49, 0x5d86a7, 0xffc489, 1.091, 0x8cb7d6, 0x9c7464, 1.173, 0.00301]
      : [0x465b77, 0xabb9c0, 0xf1f5fa, 0.96, 0xd5e7ff, 0xdcc6ae, 1.48, 0.007];
  if (dusk && rain) settings = [0x363e52, 0xd9ad8c, 0xffba83, 1.31, 0xbdc7d8, 0x9a7460, 1.14, 0.00376];
  if (fog && !dark) settings = [0x98afbc, 0xd8deda, 0xffe1b9, 1.21, 0xe1f0f9, 0xded7cd, 1.73, 0.0137];
  if (fog && dark) settings[7] = 0.011;
  const [zenith, horizon, sun, strength, sky, ground, fill, haze] = settings;
  const dir = dark
    ? v(33, 53, 18)
    : dusk
      ? v(3.1, 3.65, -48)
      : sunset
        ? v(36, 25, -26)
        : hill
          ? v(-31, 13, -44)
          : v(-33, 26, -31);
  return {
    zenith,
    horizon,
    sun,
    strength,
    sky,
    ground,
    fill,
    haze,
    dark,
    dusk,
    sunset,
    hill,
    key,
    rain,
    fog,
    dir,
  };
}

export function setLight(scene, sun, ambient, F) {
  scene.background = rgb(F.horizon);
  const haze = F.dark || F.dusk || F.hill || F.fog || F.rain ? F.horizon : F.sunset ? 0xc2dafa : 0xf5d8b3;
  scene.fog = new T.FogExp2(haze, F.haze);
  sun.position.copy(F.dir).add(sun.target.position);
  sun.color.setHex(F.sun);
  sun.intensity = F.strength;
  ambient.color.setHex(F.sky);
  ambient.groundColor.setHex(F.ground);
  ambient.intensity = F.fill;
}

export function atmosphere(parent, F, M) {
  const uniforms = {
    siteFog: { value: F.fog ? 1 : 0 },
    topColor: { value: rgb(F.zenith) },
    horizonColor: { value: rgb(F.horizon) },
    lightColor: { value: rgb(F.sun) },
    sunVec: { value: F.dir.clone().normalize() },
    cover: { value: F.rain ? 0.87 : F.fog ? 0.83 : F.dark ? 0.31 : F.dusk ? 0.44 : 0.27 },
    air: { value: F.dark || F.dusk || F.hill || F.fog || F.rain ? 0 : 1 },
    skyLightAmount: { value: F.dark ? 0.045 : F.dusk ? 0.48 : F.hill ? 0.269 : 0.98 },
    drift: { value: 0 },
    noiseTex: { value: M.earth.map },
    glare: { value: F.rain && F.dusk ? 0.285 : F.rain || F.fog ? 0.08 : F.dark ? 0.2 : 0.79 },
  };
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 dir;
      uniform vec3 topColor,horizonColor,lightColor,sunVec;
      uniform float cover,skyLightAmount,drift,glare,air,siteFog;
      uniform sampler2D noiseTex;
      float field(vec2 uv){
        return .51*texture2D(noiseTex,uv,3.1).g+.32*texture2D(noiseTex,uv*2.1+.23,2.9).g+.17*texture2D(noiseTex,uv*5.54-.13,2.26).g;
      }
      void main(){
        vec3 d=normalize(dir);
        float h=clamp(d.y,0.,1.);
        float fade=smoothstep(0.,.112,h);
        vec3 base=mix(horizonColor,topColor,1.-exp(-h*(5.4+air*5.3)));
        vec2 p=d.xz/(max(.006,h)+.058)*vec2(.018,.026);
        p+=vec2(drift*.00036,0.);
        float clouds=field(p);
        float cloudMask=smoothstep(.487-cover*.221,.698-cover*.15,clouds);
        vec3 cloudColor=lightColor*(.76+.34*clouds)*skyLightAmount;
        if(air>.5){
        float layer=field(p*.412+.635);
        float thread=field(p*vec2(.61,2.37)+.42);
        float dayCover=.622*layer+.292*clouds+.086*thread;
        cloudMask=smoothstep(.378,.576,dayCover);
        cloudColor=vec3(.689,.781,.862)*(.78+layer*.467)+lightColor*smoothstep(.382,.54,thread)*.398;
        }
        float l=clamp(dot(d,sunVec),0.,1.);
        vec3 sky=mix(base,cloudColor,cloudMask*fade*mix(.77,.39,smoothstep(.44,.84,cover)));
        sky=mix(sky,horizonColor,fade*min(.216,.34*cover));
        sky+=lightColor*glare*(.26*pow(l,6.)+1.06*pow(l,100.)+1.54*pow(l,2135.)+2.6*pow(l,15421.))*smoothstep(.002,.071,h);
        sky=mix(sky,horizonColor,siteFog*(1.-smoothstep(.165,.39,h)));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = mesh(parent, new T.BoxGeometry(2, 2, 2), material, false, false);
  sky.frustumCulled = false;
  sky.renderOrder = -99;
  return (t) => (uniforms.drift.value = t);
}
