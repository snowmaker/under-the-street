import * as T from 'three';
import { v, clamp } from './geometry.js';
import { PX, SURF, TANK } from './simulation.js';

// The rain pool and the spray share one water line. The cracked-main flood
// stays separate in the simulation, just as it does in the prototype.
export function waterLine(game) {
  const S = game.state;
  return Math.min(S.water > 1 ? game.waterY() : Infinity, S.flood || Infinity);
}

export function floodSurface(game, texture, mirror, grit = texture) {
  const uniforms = {
    ...mirror,
    uRoughness: { value: texture },
    uFlow: { value: 0 },
    uMud: { value: grit },
    uSlump: { value: new T.Vector4() },
    uWakeZ: { value: new T.Vector2() },
    uWake: { value: [new T.Vector4(), new T.Vector4()] },
    uDepth: { value: 0 },
    uNight: { value: 0 },
    uWork: { value: v() },
    uIntake: { value: v() },
    uRain: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    name: 'Turbid water',
    uniforms,
    transparent: true,
    vertexShader: `
      varying vec3 p;
      varying vec2 banks;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        p=pos.xyz;
        banks=uv;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uRoughness,uMirror,uMud;
      uniform vec4 uSlump,uWake[2];
      uniform vec2 uWakeZ;
      uniform float uFlow,uDepth,uNight,uRain,uMirrorOn;
      uniform mat4 uMirrorProjection;
      uniform vec3 uWork,uIntake;
      varying vec3 p;
      varying vec2 banks;
      vec3 randomDrop(vec2 cell){
        vec3 s=fract(vec3(cell.xyx)*vec3(.1256,.3987,.1439));
        s+=dot(s,s.yzx+19.19);
        return fract((s.xxy+s.yzz)*s.zyx);
      }
      vec3 rings(vec2 spot){
        vec3 r=randomDrop(floor(spot));
        vec2 d=fract(spot)-.3-.4*r.xy;
        float t=fract(uFlow*(1.395+.391*r.x)+r.z);
        float rad=length(d);
        float amp=exp(-1931.*pow(abs(rad-.29*t-.024),2.))*(1.-t);
        return vec3(d/max(rad,.001)*amp,amp)*smoothstep(.1,.49,r.x);
      }
      void main(){
        vec2 at=p.xz;
        vec2 jitter=texture2D(uRoughness,at*.079+vec2(-.003,-.041)*uFlow).xy-.5;
        vec2 wake=texture2D(uRoughness,at*.113+vec2(.026,-.087)*uFlow).xy-.5;
        vec3 wave=rings(at*.94)+rings(at*1.29+3.1);
        float wall=max(.0,min(min(banks.x,banks.y),min(p.z+2.2,5.93-p.z)));
        float age=uSlump.z;
        float fromBank=length(vec2(p.x-uSlump.x,(p.z-uSlump.y)*.73));
        float mudSlide=uSlump.w*smoothstep(.0,.229,age)*(1.-smoothstep(.618,5.74,age));
        float shock=fromBank-3.149*max(.0,age-.077)+jitter.x*.23+wake.y*.24+.073*sin(at.y*6.7+at.x*3.4);
        float pulse=mudSlide*cos(shock*8.962)*exp(-abs(shock)*2.29)*smoothstep(.056,.27,age);
        float crown=mudSlide*(1.-smoothstep(.487,1.041,age))*exp(-2.95*abs(shock));
        vec2 tip=at-uWork.xy;
        float radius=max(length(tip),.001);
        float activePump=uWork.z*exp(-radius*1.9);
        float swirl=cos((radius+jitter.x*.087+wake.y*.166)*19.+uFlow*17.);
        float power=activePump*swirl;
        vec2 noise=jitter*.216+wake*.283+wave.xy*.24*uRain;
        vec2 mouth=at-uIntake.xy;
        float pull=uIntake.z*exp(-length(mouth)*2.49);
        float wakePhase=length(mouth)*22.+uFlow*16.+jitter.y*2.;
        noise+=pull*(.366+.238*sin(wakePhase))*vec2(-mouth.x-mouth.y,mouth.x-mouth.y)/max(.141,length(mouth));
        noise+=power*vec2(tip.x-tip.y,tip.y+tip.x)*.49/radius;
        noise+=pulse*(.119*normalize(vec2(p.x-uSlump.x,p.z-uSlump.y)+.0001)+jitter*.39);
        noise+=mudSlide*exp(-fromBank*.7)*wake*.272;
        // The displaced water travels away from the cutting edge even
        // if the teeth stopped on the instant of contact. A second,
        // weaker train of waves follows the bucket up on the lift.
        float whitewater=0., eddy=0., shadow=0.;
        for(int i=0;i<2;++i){
          vec4 w=uWake[i];
          if(w.z==0.)continue;
          float t=w.y;
          float enter=step(0.,w.z);
          vec2 d=at-vec2(w.x+w.w*min(t,.58),uWakeZ[i]);
          d.x-=clamp(d.x,-.88,.88);
          d.y*=.899;
          float r=length(d);
          float front=.236+t*(3.21+.97*enter);
          float drift = .067*sin(at.x*7.1+at.y*3.17)+.044*cos(at.x*3.26-at.y*9.68);
          float rr=r-front+jitter.x*.31+wake.x*.49+drift;
          float a=abs(w.z)*smoothstep(.0,.068,t)*(1.-smoothstep(.48,1.86,t));
          float facet=clamp(.73+jitter.y*1.89+wake.x*.89,.21,1.);
          float packet=a*exp(-2.29*abs(rr+.23))*facet;
          float phase=rr*10.48;
          vec2 outward=d/max(r,.19);
          float crest=cos(phase);
          noise+=outward*packet*.393*sin(phase);
          shadow+=packet*(.5-.49*crest);
          whitewater+=packet*max(0.,crest)*(.657+.54*enter);
          float swirl=a*(1.-smoothstep(.34,1.452,t))*(1.-smoothstep(.11,front+.41,r));
          noise+=swirl*.496*vec2(wake.y-jitter.x,wake.x+jitter.y);
          eddy+=swirl;
        }
        vec2 siltUV=at*vec2(.078,.121)+noise*.24+vec2(.003,.011)*uFlow;
        float mud=texture2D(uMud,siltUV,1.02).g;
        float clay=texture2D(uMud,siltUV*2.22-noise*.42-vec2(.016,.005)*uFlow,1.67).r;
        float grit=texture2D(uMud,at*.477+noise*.149).g;
        float flake=clamp(.66*clay+.48*mud+.16*grit,.12,1.);
        float swirlEdge=fromBank+.281*sin(at.x*4.26+at.y*2.116+mud*8.)+.467*(grit-.5)+.518*(flake-.47);
        float slip=mudSlide*(1.-smoothstep(.412,1.84+.326*age,swirlEdge-.34*age));
        float nearBank=1.-smoothstep(.0,1.32,wall);
        float soil=clamp(.55*uRain+nearBank*.63+activePump*.31+slip*.76+.71*(flake-.43),0.,1.);
        vec3 n=normalize(vec3(noise.x,1.,noise.y));
        vec3 eye=normalize(cameraPosition-p),reflection=reflect(-eye,n);
        float grazing=pow(1.-clamp(dot(n,eye),0.,1.),2.);
        float depthMix=smoothstep(.08,1.27,uDepth);
        vec3 clearPool=mix(vec3(.062,.102,.109),vec3(.012,.044,.061),depthMix);
        vec3 slurry=mix(vec3(.055,.036,.021),vec3(.197,.118,.069),smoothstep(.27,.79,flake));
        vec3 water=mix(clearPool,slurry,soil);
        water*=.69+.34*grit+.28*mud;
        vec3 sky=mix(vec3(.335,.446,.537),vec3(.081,.153,.241),uNight);
        vec3 bounce=sky;
        if(uMirrorOn>.5){
          vec4 ref=uMirrorProjection*vec4(p.x,-p.y,p.z,1.);
          vec2 q=ref.xy/max(.001,ref.w)+noise*vec2(.187,.497);
          bounce=mix(sky,texture2D(uMirror,clamp(q,.023,.977)).rgb,.88);
          bounce*=.747+.24*mud;
        }
        vec3 lamp=normalize(vec3(27.,9.3,-13.)-p);
        float flare=max(0.,dot(lamp,reflection));
        vec3 specular=vec3(1.,.642,.303)*(.28*pow(flare,29.)+.83*pow(flare,177.));
        float reflectivity=(.21+.64*grazing)*(1.-.66*nearBank)*(.93+.2*flake);
        vec3 color=mix(water,bounce,reflectivity)+.066*sky*max(.0,n.y);
        float foam=wave.z*.187*uRain+activePump*abs(swirl)*.683;
        float meniscus=(1.-smoothstep(.0,.052,abs(wall-.043-.075*grit)))*smoothstep(.38,.71,grit);
        float residue=(1.-smoothstep(.0,.302*flake+.033,wall))*smoothstep(.42,.746,flake+.55*(grit-.36));
        color+=specular*(1.-nearBank*.78)+vec3(.427,.501,.511)*(foam+.153*abs(pulse)*grit);
        float floe=smoothstep(.321,.735,grit*.87+clay*.54-.071);
        vec3 silt=mix(vec3(.062,.029,.012),vec3(.304,.148,.047),clamp(floe*.54+flake*.777-.123,.013,1.));
        color=mix(color,silt,slip*(.811+.173*floe));
        color+=vec3(.547,.25,.069)*slip*(.156+.68*floe*floe)*(1.-smoothstep(.589,2.447,age));
        float broken=smoothstep(.22,.78,.27*clay+.913*grit+.292*flake);
        color+=vec3(.453,.378,.268)*crown*(.081+broken*.844);
        color*=1.-(.531-.253*grit)*nearBank;
        color+=vec3(.407,.523,.675)*(.738*meniscus+.517*residue+.25*slip*grit);
        float rim=1.-smoothstep(.02,.14+.208*grit,wall);
        color*=1.-rim*(.76-.094*clay);
        color*=.43+.57*smoothstep(.03,.32+grit*.26,wall);
        color*=1.-.39*min(1.,shadow);
        float lace=smoothstep(.289,.672,grit*.827+mud*.362);
        color=mix(color,silt,.478*min(1.,eddy)*lace);
        color+=vec3(.682,.668,.561)*(whitewater*(.092+.814*lace)+eddy*.476*smoothstep(.436,.753,grit))*(1.-rim);
        float light=1.-smoothstep(.53,4.73,-p.y)*.42;
        color*=light*(1.-.648*pull);
        color+=pull*vec3(.577,.564,.49)*smoothstep(.563,.898,sin(wakePhase)+grit*.113);
        gl_FragColor=vec4(color,.678+.31*depthMix);
        #include <colorspace_fragment>
      }
    `,
  });
  function update(intake) {
    const S = game.state;
    const y = waterLine(game);
    if (y > 600) {
      for (const w of uniforms.uWake.value) w.set(0, 0, 0, 0);
      uniforms.uWork.value.set(0, 0, 0);
      return;
    }
    uniforms.uFlow.value = S.t;
    for (const [i, w] of uniforms.uWake.value.entries()) {
      const h = S.wakes[i];
      if (!h || S.t - h.time >= 1.86) {
        w.set(0, 0, 0, 0);
        continue;
      }
      const level = (SURF - y) / PX;
      const wet = clamp(1 - Math.abs(h.height - level) * 0.56, 0, 1);
      const strength = h.strength * wet * (h.down > 0 ? 1 : -0.57);
      uniforms.uWakeZ.value.setComponent(i, h.z);
      w.set(h.x, S.t - h.time, strength, clamp(h.vx * 0.209, -2, 2));
    }
    const hit = S.slump;
    if (hit) {
      // First fragments fall under gravity before throwing up the
      // silt. Stop the front when the pump drains through their level.
      const delay = hit.delay ?? 0;
      const reaches = hit.surface >= -hit.depth && (SURF - y) / PX >= -hit.depth;
      const strength = reaches ? Math.min(1, 0.38 + hit.count * 0.038) : 0;
      uniforms.uSlump.value.set(hit.x, hit.z, S.t - hit.time - delay, strength);
    } else uniforms.uSlump.value.set(0, 0, 6, 0);
    uniforms.uNight.value = S.scene.light === 'night' ? 1 : 0;
    uniforms.uRain.value = S.scene.rain ? 1 : 0;
    uniforms.uDepth.value = Math.max(0, (S.maxDugY - y) / PX);
    const wand = game.tool === 2 && !S.done && S.wand.pumping && S.tank < TANK;
    uniforms.uIntake.value.set(intake?.x || 0, intake?.z || 0, intake && wand ? 1 : 0);
    uniforms.uWork.value.set(S.wand.x / PX, S.wand.z || 0, wand && S.wand.y + 4 > y ? 1 : 0);
  }
  return { material, update };
}
