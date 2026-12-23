import * as T from 'three';
import { GX, PX, SURF } from './simulation.js';

// The live field emits the boundary of every bite. Carry distances to
// neighbouring faces in its UVs and project the soil in feet in the shader.
// No auxiliary depth pass or per-step material/texture allocation is needed.
export function cutEarth(original, rear, front) {
  const material = original.clone();
  material.userData.cutEarth = true;
  const service = Array.from({ length: 10 }, () => new T.Vector4());
  const count = { value: 0 };
  // One byte across each column. Extrapolate to the faces that enclose
  // the cut so they keep a tide line after the pump has switched off.
  const heights = new Uint8Array(GX);
  const stains = new T.DataTexture(heights, GX, 1, T.RedFormat);
  stains.minFilter = stains.magFilter = T.LinearFilter;
  stains.needsUpdate = true;
  material.stainMap = stains;
  let seen = 0;
  const rain = new T.Vector4(0, 0, -30, 0);
  function damp(S, line) {
    const active = S.stainRevision > 0 || S.scene.rain;
    rain.set(
      active ? S.t : 0,
      S.scene.rain ? 1 : 0,
      line < 600 ? (SURF - line) / PX : -30,
      S.scene.light === 'night' ? 1 : 0,
    );
    if (seen === S.stainRevision) return;
    const marks = S.watermarks;
    for (let x = 0; x < GX; x++) heights[x] = marks[x] || Math.max(marks[x - 1] || 0, marks[x + 1] || 0);
    stains.needsUpdate = true;
    seen = S.stainRevision;
  }
  function locate(S) {
    count.value = 0;
    for (const o of S.objs) {
      // Hidden lines must never cast a shadow through the surface.
      if (!o.exposed || o.find || count.value === service.length) continue;
      service[count.value++].set(o.x, -o.d, o.r || o.w * 0.5, o.r || o.h * 0.5);
    }
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      banks: { value: new T.Vector2(rear, front) },
      lineCount: count,
      stains: { value: stains },
      rainOnEarth: { value: rain },
      found: { value: service },
    });
    const both = 'varying vec3 vPit; varying vec2 vCorners; varying vec3 vFace;\n';
    shader.vertexShader =
      both +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      vPit=position;
      vFace=abs(normal);
      vCorners=uv;
      vec2 axis = vFace.y>.5? vec2(position.x,-position.z)
        : vFace.z>.5? vec2(position.x,position.y) : vec2(position.z,position.y);
      vMapUv=axis*.293;
      vNormalMapUv=axis*.551;
    `,
      );
    shader.fragmentShader =
      both +
      `
      uniform vec2 banks;
      uniform int lineCount;
      uniform sampler2D stains;
      uniform vec4 rainOnEarth;
      uniform vec4 found[10];
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 q=vPit;
      vec2 proj=vMapUv;
      float scuff=texture2D(map,proj*.41+vec2(.186,.357)).g;
      float chips=texture2D(map,proj*1.958,-.39).g;
      float seams=texture2D(map,proj*vec2(.34,1.71)).r;
      float ripple=(chips-.42)*.147+(scuff-.46)*.184;
      float d=min(q.z-banks.x,banks.y-q.z);
      float nearWall=vFace.z>.5?vCorners.x:min(vCorners.x,d);
      float bottom=vFace.y>.5?8.:vCorners.y;
      float join=min(nearWall,bottom)+ripple;
      float corners=.25+.37*smoothstep(.012,.222,join)+.38*smoothstep(.072,.942,join);
      float nearPipe=6.;
      for(int i=0;i<10;i++){
        if(i>=lineCount)break;
        vec4 run=found[i];
        vec2 dist=(q.xy-run.xy)/max(run.zw,vec2(.01));
        nearPipe=min(nearPipe,(length(dist)-1.)*min(run.z,run.w));
      }
      float edge=nearPipe+ripple*.7;
      float seal=.173+.388*smoothstep(-.08,.17,edge)+.439*smoothstep(.01,.69,edge);
      outgoingLight*=corners*seal;
      float granules=clamp(1.+.93*(chips-.43)+.81*(scuff-.44),.276,1.71);
      if(vFace.y>.5){
        // vCorners.y records lateral position in the bucket at cut time.
        // The groove pattern turns with the arm, even on diagonal passes.
        float w=vCorners.y+.027*sin(q.x*5.21)+.56*ripple;
        float teeth=clamp(floor(w/.525+.5),-2.,2.);
        float rake=w-teeth*.525;
        float trail=texture2D(map,vec2(.371*q.z,1.121*q.x),-.15).r;
        float imprint=smoothstep(.232,.855,trail+chips*.582);
        float trough=1.-smoothstep(.041,.143,abs(rake));
        float ridge=1.-smoothstep(.026,.102,abs(rake+.129));
        float mark=(1.-smoothstep(1.28,1.46,abs(w)))*imprint;
        float scrape=1.+(.654*ridge-.665*trough)*mark;
        outgoingLight*=scrape*(.55+.51*granules+.27*(trail-.5));
      }else{
        float layer=abs(q.y+.481+ripple*1.376);
        float under=.24+.76*smoothstep(.016,.393,layer);
        float pocket=clamp(1.04+(scuff-.51)*1.36,.41,1.61);
        vec3 warmth=mix(vec3(.714,.725,.737),vec3(1.227,1.129,1.081),smoothstep(.18,.683,seams));
        outgoingLight*=under*warmth*granules*pocket;
      }
      // Saturated banks darken under a thin reflective skin. Drainage
      // streaks run down vertical faces. Keep the grooves and corner
      // shadows legible when the floor reappears after pumping.
      if(rainOnEarth.x>0.){
        float time=rainOnEarth.x;
        float night=rainOnEarth.w;
        float water=rainOnEarth.z;
        float high=25.5*(texture2D(stains,vec2(q.x/50.,.5)).r-1.);
        float drips=texture2D(map,proj*vec2(2.591,.243)+vec2(.078,.0024*time),-.67).g;
        float track=smoothstep(.41,.687,drips+.21*(scuff-.438))*(1.-vFace.y);
        float height=high-q.y+ripple+.23*track*(chips+.153);
        float tide=smoothstep(-.14,.036,height);
        float trace=(1.-smoothstep(.018,.132,abs(height+.04)))*smoothstep(.24,.68,seams);
        float fresh=1.-smoothstep(-.17,.31,q.y-water+ripple);
        float mud=clamp(.386*rainOnEarth.y+.497*tide+.104*track+.224*fresh+.171*(scuff-.47),0.,1.);
        float slurry=texture2D(map,proj*vec2(.617,.394)+vec2(.117,.359)).g;
        float smear=smoothstep(.441,.671,chips*.391+slurry*.73+scuff*.356-.028);
        float slickArea=smoothstep(.36,.611,slurry*.819+.237*drips+.191*chips);
        vec3 vn=normalize(inverseTransformDirection(normal,viewMatrix));
        vec3 look=normalize(cameraPosition-q);
        vec3 face=vec3(0.,1.,0.);
        if(vFace.y<.5)face=vFace*sign(vn);
        vec3 N=normalize(mix(face,vn,.542+.364*(1.-smear)));
        vec3 halfLamp=normalize(normalize(vec3(29.,10.,-7.)-q)+look);
        float key=clamp(dot(halfLamp,N),0.,1.);
        float rim=pow(1.-clamp(dot(N,look),0.,1.),3.);
        float sparkle=.019*pow(key,9.)+.123*pow(key,62.)+.384*pow(key,173.);
        float glossy=(.103+.93*smear+.25*track)*(.27+.836*mud);
        vec3 wash=mix(vec3(.071,.089,.095),vec3(.041,.046,.054),night);
        float pooled=vFace.y*(.207+.565*slickArea+.248*smear);
        float slick=smear*track*track*1.113;
        vec3 shine=wash*((.21+rim*.27)*(.14+pooled)+.79*pooled*smear+slick+fresh*.194);
        shine+=vec3(1.,.69,.363)*sparkle*glossy;
        shine+=vec3(.148,.097,.056)*trace*(.197+.854*smear);
        outgoingLight=outgoingLight*(1.-mud*(.344+.249*track+.117*smear-.086*seams))+corners*seal*shine*mud;
      }
      #include <opaque_fragment>
    `,
      );
  };
  return { material, locate, damp };
}

// The housings reflect the work lights in broken streaks along the pipe
// axis. Preserve the paint on the clean crown and soil at the sockets.
export function barrelFinish(M, scene, rear, front, vac) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.228, roughness: 0.421 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      silt: { value: M.earth.map },
      holes: { value: new T.Vector2(rear, front) },
      socket: { value: new T.Vector2(vac ? 35.87 : 37.19, 8.831) },
      wet: { value: scene.rain ? 1 : scene.light === 'night' ? 0.61 : 0.12 },
    });
    const both = 'varying vec3 vTube; varying vec3 vTubeN;\n';
    shader.vertexShader =
      both +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vTube=position;vTubeN=normal;',
      );
    shader.fragmentShader =
      both +
      `
      uniform vec2 holes;
      uniform vec2 socket;
      uniform float wet;
      uniform sampler2D silt;
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 p=vTube;
      vec3 n=normalize(vTubeN);
      vec2 surface=vec2(p.x+.406*p.y,p.z);
      float dirt=texture2D(silt,.17*surface).r;
      float iron=texture2D(silt,.893*surface,-.58).r;
      float drag=texture2D(silt,surface*vec2(3.176,.311),-.144).g;
      float fleck=clamp(.217+.843*iron+.524*drag+.5*dirt,.13,1.7);
      float margin=min(p.z-holes.x,holes.y-p.z)+.257*(dirt-.52)+.18*(iron-.431);
      float open=.153+.42*smoothstep(-.058,.406,margin)+.427*smoothstep(.051,1.364,margin);
      float rust=1.-smoothstep(.244,.433,dirt*.34+iron*.37+drag*.29+.11*open);
      vec2 eye=normalize(cameraPosition.xy-p.xy);
      vec2 source=normalize(normalize(socket-p.xy)+eye);
      vec2 reflected=normalize(normalize(vec2(24.62,12.46)-p.xy)+eye);
      float crown=.918*n.y+.166*n.x;
      float key=dot(n.xy,vec2(source.y,-source.x))+.11*(drag-.414);
      float rim=dot(n.xy,vec2(reflected.y,-reflected.x))+.092*(iron-.39);
      float roll=clamp(.37+.738*crown,.09,1.045);
      float spec=exp(-108.*key*key)+.44*exp(-211.*rim*rim);
      float shine=(.174+.283*wet)*spec*smoothstep(.01,.74,n.y)*fleck;
      vec3 enamel=outgoingLight*(.774+.39*fleck)*roll;
      vec3 worn=vec3(.047,.028,.016)*fleck;
      vec3 hot=(vec3(.821,.694,.512)+diffuseColor.rgb*.519)*shine;
      outgoingLight=mix(enamel+hot,worn,rust*.676)*open;
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}
