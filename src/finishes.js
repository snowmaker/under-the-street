import * as T from 'three';
import { v, canvas, texture, rgb, TAU, PI, sin, cos, clamp, lerp } from './geometry.js';
import { mkrng } from './simulation.js';

// A tile of repaired pavement, oil, tire tracks and branching sealant.
// The color map on the actual excavated polygons is the fine aggregate.
function repairs() {
  const r = mkrng(30722);
  return texture(
    canvas(2048, 2048, (g, w, h) => {
      g.fillStyle = '#b8b8b8';
      g.fillRect(0, 0, w, h);
      g.save();
      for (let j = 0; j < 28; j++) {
        g.save();
        const x = r() * w,
          y = r() * h,
          ww = 81 + r() * 410,
          hh = 90 + r() * 501;
        g.translate(x, y);
        g.rotate(r() * 0.15 - 0.075);
        g.fillStyle = r() < 0.63 ? '#00000015' : '#ffffff18';
        g.fillRect(-ww / 2, -hh / 2, ww, hh);
        g.strokeStyle = '#00000028';
        g.lineWidth = 2 + r() * 3;
        g.strokeRect(-ww / 2, -hh / 2, ww, hh);
        for (let i = 0; i < 230; i++) {
          g.fillStyle = r() < 0.5 ? '#ffffff0e' : '#00000014';
          g.fillRect((r() - 0.5) * ww, (r() - 0.5) * hh, 2 + r() * 5, 1 + r() * 13);
        }
        g.restore();
      }
      for (let j = 0; j < 19; j++) {
        const x = r() * w,
          y = r() * h,
          radius = 12 + r() * 50;
        g.fillStyle = '#17151434';
        g.beginPath();
        for (let k = 0; k < 20; k++) {
          const a = (k * TAU) / 20;
          g.lineTo(x + radius * (0.51 + r() * 0.45) * cos(a), y + radius * (1 + r() * 0.77) * sin(a));
        }
        g.fill();
        for (let i = 0; i < 12; i++) {
          const f = r() * 3;
          g.beginPath();
          g.arc(x + (r() - 0.5) * radius * 3, y + (r() - 0.5) * radius * 4, r() * f * 3 + 0.5, 0, TAU);
          g.fill();
        }
      }
      for (let i = 0; i < 8; i++) {
        let x0 = [296, 513, 656, 884, 1163, 1408, 1516, 1775][i];
        for (let j = 0; j < 72; j++) {
          const x = x0 + (r() - 0.5) * 42,
            y = r() * h;
          g.fillStyle = r() < 0.75 ? '#0e0d0a0c' : '#edeeca09';
          g.fillRect(x, y, 0.4 + 5 * r(), 70 + r() * 271);
        }
      }
      g.lineCap = 'round';
      g.lineJoin = 'round';
      function crack(x, y, dir, size, len, n) {
        const p = new Path2D();
        p.moveTo(x, y);
        let a = dir;
        for (let k = 0; k < len; k++) {
          const span = 1.87 + 13 * r();
          a = 0.73 * a + 0.27 * dir + (r() - 0.5) * 1.41;
          x += span * cos(a);
          y += span * sin(a);
          p.lineTo(x, y);
          if (n > 0 && r() < 0.046)
            crack(x, y, a + (r() - 0.5) * 3.66, size * 0.53, 7 + len * r() * 0.54, n - 1);
        }
        g.strokeStyle = '#0000001b';
        g.lineWidth = size * 2.4;
        g.stroke(p);
        g.strokeStyle = '#25231f83';
        g.lineWidth = size;
        g.stroke(p);
        g.strokeStyle = '#e1dfcd36';
        g.lineWidth = size * 0.213;
        g.stroke(p);
      }
      for (let i = 0; i < 92; i++)
        crack(r() * w, r() * h, r() * TAU, 0.76 + r() ** 2 * 3.21, 4 + 72 * r(), 2);
      g.restore();
    }),
    { repeat: true, data: true, aniso: 8 },
  );
}

// A low-resolution reflection strip. Dark alternating cornices and warm
// windows are reflected as the painted arm and chrome cylinders swivel.
function reflectedStreet() {
  const r = mkrng(4318);
  return texture(
    canvas(1024, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      for (const [y, c] of [
        [0, '#6798c0'],
        [0.26, '#bed4e9'],
        [0.46, '#ffebc9'],
        [0.52, '#cfa87f'],
        [0.61, '#8d7963'],
        [1, '#464039'],
      ])
        grad.addColorStop(y, c);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 27; i++) {
        const x = i * 38,
          y = 62 + r() * 56;
        g.fillStyle = ['#3b3e45', '#616562', '#585952', '#6e6c5e'][i % 4];
        g.fillRect(x, y, 39, 148 - y);
        g.fillStyle = '#302c2a';
        g.fillRect(x - 1, y - 1, 41, 3);
        for (let j = 0; j < 6; j++)
          for (let k = 0; k < 3; k++) {
            if (y + 16 + 11 * j > 146) continue;
            g.fillStyle = r() < 0.28 ? '#ffcd7d' : r() < 0.54 ? '#7a8794' : '#2e373c';
            g.fillRect(x + 4 + k * 11, y + 6 + j * 11, 8, 7);
          }
      }
      for (let j = 0; j < 13; j++) {
        const x = 1024 * r();
        g.fillStyle = '#3a3532';
        g.fillRect(x, 48, 1.69, 101);
        g.fillRect(x - 9, 51, 20, 2.6);
        g.fillStyle = '#fff5d7';
        g.fillRect(x - 8, 58, 5, 4);
      }
    }),
    { repeat: true },
  );
}

function equipment(material, noise, strip, ambient, kind) {
  const gloss =
    kind === 'chrome'
      ? 0.53
      : kind === 'vehicle'
        ? 0.138
        : kind === 'site'
          ? 0.018
          : kind === 'fabric'
            ? 0.004
            : 0.104;
  const wear = kind === 'vehicle' ? 0.108 : kind === 'chrome' ? 0.12 : kind === 'fabric' ? 0.57 : 0.77;
  material.customProgramCacheKey = () => kind + '-finish';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uPatina: { value: noise },
      uReflected: { value: strip },
      uSkyTint: ambient,
    });
    shader.vertexShader =
      'varying vec3 vGrainP;varying vec3 vGrainN;varying vec2 vPanel;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vGrainP=position;
      vGrainN=normal;vPanel=uv;
    `,
      );
    shader.fragmentShader =
      'varying vec3 vGrainP;varying vec3 vGrainN;varying vec2 vPanel;uniform sampler2D uPatina;uniform sampler2D uReflected;uniform vec3 uSkyTint;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 orient=abs(vGrainN);
        vec2 gp=orient.x>max(orient.y,orient.z)?vGrainP.zy:orient.y>orient.z?vGrainP.xz:vGrainP.xy;
        gp+=vec2(.071,.153)*vGrainP.z;
        float scaleDirt=texture2D(uPatina,gp*.231).r;
        float detailDirt=texture2D(uPatina,gp*1.614).g;
        float paintMask=clamp((scaleDirt+.1)*.71+detailDirt*.51,0.,1.);
        float chip=(1.-smoothstep(.198,.296,paintMask))*${wear};
        diffuseColor.rgb*=mix(1.,.669+paintMask*.54,${wear});
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.12+vec3(.051,.034,.022),chip);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+chip*.23+(detailDirt-.41)*.217,.13,.97);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 reflectDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 ruv=vec2(.5+atan(reflectDir.x,reflectDir.z)*.159155,.5+reflectDir.y*.477);
        float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.81);
        vec3 glitter=texture2D(uReflected,ruv,1.61).rgb*uSkyTint;
        outgoingLight+=glitter*${gloss}*(.31+1.38*grazing)*(1.-chip);
        ${
          kind === 'metal'
            ? `
          if(abs(vPanel.x+8.)<.01){
            // Painted pressure vessel, weld discoloration and the first few
            // inches of the dump box. Grime follows local steel coordinates.
            vec3 p=vGrainP;
            float tank=1.-step(1.5,vPanel.y);
            float yard=p.y-.61*vGrainN.x-.19*vGrainN.z;
            float sky=reflectDir.y;
            float streak=texture2D(uPatina,vec2(p.z*.427,yard*.055),-1.15).g;
            float grit=texture2D(uPatina,gp*.82,-1.216).g;
            float dust=clamp(.834-.696*streak-.657*grit,0.,1.);
            float belly=1.-smoothstep(3.796,mix(5.311,7.012,tank),p.y);
            float stroke=exp(-18.*abs(sky-.15));
            float fill=exp(-4.2*abs(sky-.54));
            float roof=smoothstep(.116,.42,sky);
            float shoulder=exp(-4.86*abs(sky+.11));
            float shade=.64+.19*grit+.342*streak+.11*roof-.221*belly;
            vec3 glint=glitter*(.091+.19*roof+.245*fill);
            glint+=uSkyTint*vec3(.145,.134,.11)*stroke;
            glint+=uSkyTint*vec3(.064,.077,.111)*fill;
            outgoingLight*=shade*(1.-tank*.277*shoulder);
            outgoingLight+=glint*tank*(1.-.63*dust);
            vec3 silt=outgoingLight*vec3(.64,.535,.432)+vec3(.026,.021,.013)*uSkyTint;
            outgoingLight=mix(outgoingLight,silt,dust*(.221+.594*belly));
            if(tank<.5){
              // Diagonal streaks and rubbed braces where the gravel hits.
              float rubbed=texture2D(uPatina,vec2(.187*p.z+.164*p.y,1.89*p.y),-1.53).r;
              float dark=1.-smoothstep(.154,.32,grit*.551+streak*.449);
              float scratch=smoothstep(.64,.86,rubbed*.674+.432*grit);
              outgoingLight=outgoingLight*(.791+.51*grit-.158*dark);
              outgoingLight+=vec3(.082,.073,.059)*scratch*uSkyTint;
              outgoingLight+=vec3(.019,.011,.007)*dark*uSkyTint;
            }
          }
          if(abs(vPanel.x+12.)<.01){
            vec3 p=vGrainP;
            float boom=1.-step(1.5,vPanel.y);
            float barrel=step(2.5,vPanel.y);
            float dark=1.-smoothstep(.152,.452,diffuseColor.r);
            float edgeLength=min(abs(.151*p.x-.356-p.y),abs(.246*p.x+.434-p.y));
            float seam=(1.-smoothstep(.0,.124,edgeLength))*boom*step(p.x,6.9);
            float pin=distance(p.xy,vec2(7.3,.78));
            float ring=exp(-12.43*abs(pin-.529))*boom;
            float corner=smoothstep(.966,1.,abs(vGrainN.z));
            vec2 grain=vec2(.912*p.x+.277*p.y,1.512*p.y-.301*p.x+1.631*p.z);
            grain=mix(grain,vec2(4.*p.y,3.*(p.z-p.x)),barrel);
            float oil=texture2D(uPatina,grain*vec2(.188,1.183),-1.39).g;
            float fine=texture2D(uPatina,grain,-1.634).r;
            float gouge=texture2D(uPatina,grain*vec2(.277,1.879),-1.32).g;
            float rubbed=(1.-smoothstep(.213,.363,.36*gouge+.46*oil+.18*fine));
            float strip=.153+.763*seam+.167*barrel+.353*ring+.257*(1.-corner);
            float wear=clamp(rubbed*strip+(1.-smoothstep(.094,.241,fine))*.321,0.,1.);
            float dust=1.-smoothstep(.124,.66,oil*.61+scaleDirt*.39);
            float leak=boom*exp(-8.1*abs(p.y-.703-.17*(p.x-7.3)))*smoothstep(5.38,6.784,p.x)*(1.-smoothstep(7.1,7.61,p.x));
            float shade=1.-.454*ring-.193*seam-.403*leak*dust-.27*barrel*smoothstep(.86,.976,p.y);
            outgoingLight*=shade*(.879+.257*fine+.094*oil-.149*dust);
            vec3 under=outgoingLight*vec3(.132,.166,.24)+vec3(.057,.039,.023)*uSkyTint;
            outgoingLight=mix(outgoingLight,under,wear*(.927-.577*dark));
            float buff=smoothstep(.621,.87,gouge)*(.46*seam+ring+.193*(1.-corner));
            outgoingLight+=uSkyTint*vec3(.267,.219,.139)*buff;
            // Roll off the near work lamp without losing the streaks
            // in the paint as the lift passes beneath it.
            float hot=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
            float high=max(hot-.556,0.);
            float highlight=high/(.427+high);
            outgoingLight*=(hot-high+.422*highlight)/max(.0001,hot);
            outgoingLight*=1.-highlight*(.146+.211*dust+.38*wear-.182*fine);
            outgoingLight+=highlight*vec3(.022,.071,.044);
          }
        `
            : kind === 'chrome'
              ? `
          if(abs(vPanel.x+12.)<.01){
            // A broad reflection of the glass and a narrow one of the
            // sunlit street follow the actual angle of the cylinder.
            float facing=dot(reflectDir,normalize(vec3(.422,.279,.67)));
            float line=exp(-13.62*abs(facing-.551));
            float cab=exp(-4.21*abs(facing+.413));
            float band=1.-smoothstep(.062,.357,abs(facing-.247));
            float oil=texture2D(uPatina,vec2(2.94*vGrainP.x+5.94*vGrainP.z,vGrainP.y),-.57).g;
            float shine=.25+.58*cab+.727*line;
            vec3 reflection=uSkyTint*(.481*cab*vec3(.783,.823,1.)+line*vec3(.743,.666,.521));
            outgoingLight=(outgoingLight*(.725-.492*band)+reflection+glitter*shine)*(.869+.236*oil);
          }
        `
              : ''
        }
        ${
          kind === 'metal' || kind === 'chrome'
            ? `
          if(vPanel.x < -17.){
            vec3 p=vGrainP;
            // The four scoured flanks are sampled in a fixed local frame.
            // Grit and scrapes stay attached to the metal as the wrist rolls.
            float mottling=texture2D(uPatina,gp*.584,-1.18).g;
            float chips=texture2D(uPatina,gp*1.79,-1.82).g;
            if(vPanel.x> -25.){
              float runner=abs(fract(p.z/.519+.5)-.5)*.519;
              float studs=1.-smoothstep(.072,.129,runner);
              float sand=texture2D(uPatina,vec2(p.x*.398,p.z*2.173),-.71).g;
              float gouge=texture2D(uPatina,vec2(p.x+.12*p.z,.116*p.y+3.53*p.z),-1.48).g;
              float polished=studs*(1.-smoothstep(.057,.169,p.y));
              polished=max(polished,1.-smoothstep(.113,.521,p.x));
              float debris=smoothstep(.213,.55,mottling*.722+chips*.278+.062*p.y);
              float dirt=(1.-polished)*(.23+.61*debris);
              float crease=1.-.55*exp(-abs(runner-.128)*12.)*(1.-smoothstep(.13,.378,p.y));
              outgoingLight*=.711+.435*chips+.153*sand;
              outgoingLight*=crease;
              vec3 stain=outgoingLight*vec3(.51,.419,.344)+vec3(.029,.017,.008)*chips;
              outgoingLight=mix(outgoingLight,stain,dirt);
              float scuff=smoothstep(.361,.879,.671*gouge+.432*sand)*polished;
              outgoingLight+=vec3(.253,.212,.163)*scuff*(.272+.724*mottling);
              outgoingLight+=vec3(.133,.121,.093)*smoothstep(.796,1.,chips)*polished;
            }else{
              float chain=smoothstep(-5.292,-4.97,p.z);
              float bottom=smoothstep(.01,.65,p.y);
              float shine=smoothstep(.126,.269,diffuseColor.r)*bottom;
              vec3 tread=outgoingLight*(.421+.68*bottom)*(.69+.74*chips);
              tread+=vec3(.047,.045,.042)*(.47+.54*mottling)*shine;
              outgoingLight=tread*mix(1.,.592,chain);
            }
          }
        `
            : ''
        }
        ${
          kind === 'metal'
            ? `
          float peak=max(max(outgoingLight.x,outgoingLight.y),outgoingLight.z);
          float over=max(.0,peak-.648);
          outgoingLight*=(peak-over+.403*over/(.403+over))/max(.0001,peak);
        `
            : ''
        }
        ${
          kind === 'vehicle'
            ? `
        if(vPanel.x< -2.9) {
          vec2 glassUV=vec2(vPanel.x+4.,vPanel.y);
          float edge=min(min(glassUV.x,1.-glassUV.x),min(glassUV.y,1.-glassUV.y));
          vec2 windowUV=vec2(ruv.x*.84+.027*glassUV.x+.019*glassUV.y, .472+.251*reflectDir.y+.052*glassUV.y);
          vec3 streak=texture2D(uReflected,windowUV,-.47).rgb;
          float night=1.-smoothstep(.21,.59,uSkyTint.r);
          vec3 litWindows=mix(streak,streak*streak*vec3(.8,.59,.48),night);
          vec3 cityLights=litWindows*(.143+.314*grazing);
          // Above the roofline, retain the gradient across the glass and
          // a second, fainter reflection of the opposite block.
          float band=clamp(.38+glassUV.y*.67+.16*reflectDir.y,0.,1.);
          vec2 opposite=vec2(.928*windowUV.x+.31,.394+.181*band+.046*glassUV.x);
          vec3 cornice=texture2D(uReflected,opposite,.76).rgb;
          cityLights=mix(cityLights,cityLights*(.284+.422*band)+cornice*uSkyTint*.101,
                        (1.-night)*smoothstep(.42,.54,windowUV.y));
          float skyBand=smoothstep(.43,.655,windowUV.y);
          vec3 panes=vec3(.007,.013,.024)*mix(1.,.481,night)+cityLights;
          panes+=skyBand*band*vec3(.004,.013,.027)*uSkyTint;
          panes+=vec3(.088,.079,.062)*exp(-abs(windowUV.y-.491)*350.)*uSkyTint;
          float edgeDark=smoothstep(.0,.057,edge);
          outgoingLight=mix(vec3(.006,.007,.009),panes,edgeDark);
        } else if(vPanel.x>1.91) {
          float y=vPanel.y;
          vec2 street=vec2(ruv.x*.922+.017*vPanel.x, .348+.237*y*y+.051*reflectDir.y);
          vec3 enamel=texture2D(uReflected,street,1.29).rgb*uSkyTint;
          float facing=.44+.555*grazing;
          float trim=.044*exp(-78.*abs(y-.861))+.039*exp(-108.*abs(y-.312));
          outgoingLight=outgoingLight*(.682+.305*smoothstep(.16,.84,y));
          outgoingLight+=(.057+.196*y)*enamel*facing+trim*vec3(.984,.967,.874)*uSkyTint;
          outgoingLight*=.75+.25*smoothstep(.032,.44,y);
        }
        `
            : ''
        }
        #include <opaque_fragment>
      `,
        );
  };
}

export function finishes(M, mirror) {
  const strip = reflectedStreet(),
    patches = repairs();
  const headlamp = { value: new T.Vector3(0, -100, 0) };
  const ambient = { value: rgb(0xfff4db) },
    wet = { value: 0 },
    time = { value: 0 };
  for (const key of ['metal', 'vehicle', 'site', 'chrome', 'fabric'])
    equipment(M[key], M.earth.map, strip, ambient, key);
  M.brick.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uCarLamp: headlamp,
      uWet: wet,
      uBump: M.road.normalMap ? { value: M.road.normalMap } : null,
    });
    shader.vertexShader =
      'varying vec3 vBrick;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBrick=position;');
    shader.fragmentShader =
      'varying vec3 vBrick;uniform vec3 uCarLamp;uniform float uWet;uniform sampler2D uBump;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 grain=texture2D(uBump,vBrick.xz*.521).xy-.5;
      outgoingLight*=.818+.427*grain.x;
      if(uWet>.1 && uCarLamp.y>0.){
        vec3 eye=normalize(cameraPosition-vBrick);
        vec3 inc=normalize(uCarLamp-vBrick);
        vec3 h=normalize(eye+inc);
        vec2 micro=h.xz+grain*vec2(.38,.59);
        float fire=exp(-dot(micro,micro)*20.);
        float trail=1.-smoothstep(.014,.179,length(inc.xz+eye.xz)+grain.x*.052);
        float edge=clamp(vBrick.y*237.-.172,.12,1.);
        outgoingLight*=.861;
        outgoingLight+=vec3(.077,.082,.112)*pow(1.-abs(eye.y),2.13)*uWet;
        outgoingLight+=vec3(1.,.621,.279)*(.074+fire*2.147)*trail*edge*uWet;
      }
      #include <opaque_fragment>`,
      );
  };
  M.road.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mirror, {
      uCarLamp: headlamp,
      uPatches: { value: patches },
      uStreetSky: ambient,
      uPuddle: wet,
      uAsphaltTime: time,
      uReflection: { value: strip },
    });
    shader.vertexShader =
      'uniform mat4 uMirrorProjection;varying vec4 vMirrorCoords;varying vec3 vPavement;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 streetPosition=modelMatrix*vec4(position,1.);
        vPavement=streetPosition.xyz;
        vMirrorCoords=uMirrorProjection*streetPosition;`,
      );
    shader.fragmentShader =
      'uniform vec3 uCarLamp;uniform sampler2D uMirror;uniform float uMirrorOn;varying vec4 vMirrorCoords;varying vec3 vPavement;uniform sampler2D uPatches;uniform sampler2D uReflection;uniform vec3 uStreetSky;uniform float uPuddle;uniform float uAsphaltTime;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec2 tarmac=vPavement.xz;
        float patchTone=texture2D(uPatches,tarmac/52.).r;
        float crown=texture2D(map,tarmac*.0241+vec2(.171,.692)).g;
        float wetArea=uPuddle*clamp(.27+.91*smoothstep(.033,.124,crown),0.,1.);
        float workCenter=1.-smoothstep(6.,15.,abs(tarmac.y+1.));
        workCenter*=1.-smoothstep(10.,16.,abs(tarmac.x-27.));
        wetArea*=1.-(.71-.51*smoothstep(.77,1.,uPuddle))*workCenter;
        float lane=abs(tarmac.x-26.);
        float gutter=1.-smoothstep(17.5,21.,lane);
        float tracks=smoothstep(.13,1.42,min(abs(lane-3.36),abs(lane-10.23)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.071,.07,.067),.337);
        diffuseColor.rgb*=pow(max(patchTone,.12)*1.36,1.23)*(.84+.16*tracks)*(.58+.42*gutter);
        diffuseColor.rgb*=1.-.64*wetArea;
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.763+patchTone*.11,.16,wetArea);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        if(uPuddle>.01){
          vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          vec2 uvR=vec2(.5+atan(R.x,R.z)*.159155,.5+R.y*.432);
          float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.7);
          vec3 streetLight=texture2D(uReflection,uvR,.41).rgb*uStreetSky;
          outgoingLight+=streetLight*(.018+.029*grazing)*wetArea;
          if(uMirrorOn>.5 && vMirrorCoords.w>0.){
            vec2 p=vMirrorCoords.xy/vMirrorCoords.w;
            float mask=smoothstep(0.,.054,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
            vec3 normalDetail=texture2D(normalMap,tarmac*.178).rgb-.5;
            vec2 smallWaves=texture2D(uPatches,tarmac*.0411).rg-.5;
            vec2 scatter=(normalDetail.xy+smallWaves*.27)*vec2(.018,.084);
            vec2 offset=vec2(.0009,.0034+abs(normalDetail.y)*.0079);
            // A dry road picks up a soft wash of colored light under the
            // market. It only resolves the lamp shapes in standing water.
            float dry=1.-smoothstep(.78,.99,uPuddle);
            offset*=1.+3.4*dry;
            vec2 q=p+scatter*(1.+.74*dry);
            vec3 lightTrail=texture2D(uMirror,q).rgb*.34;
            lightTrail+=.21*(texture2D(uMirror,q+offset).rgb+texture2D(uMirror,q-offset).rgb);
            lightTrail+=.12*(texture2D(uMirror,q+offset*2.87).rgb+texture2D(uMirror,q-offset*2.87).rgb);
            float slope=clamp((cameraPosition.y-vPavement.y)/length(cameraPosition-vPavement),0.,1.);
            float shine=.151+.779*pow(1.-slope,2.34);
            float pavementMask=mask*wetArea*shine*(1.-.541*dry);
            outgoingLight=mix(outgoingLight,lightTrail*1.04,pavementMask);
            if(uCarLamp.y>vPavement.y+.03){
              // Sparse wet specular highlights. Preserve the brightness
              // of the single tram lamp beyond the LDR reflection target.
              vec3 incoming=normalize(uCarLamp-vPavement);
              vec3 eye=normalize(cameraPosition-vPavement);
              vec3 H=normalize(incoming+eye);
              vec2 spark=H.xz + normalDetail.xy*vec2(.45,.85)+smallWaves*.113;
              float fleck=exp(-dot(spark,spark)*24.);
              float grazing=1.-smoothstep(.01,.17,length(incoming.xz+eye.xz)+.061*normalDetail.x);
              float striation=grazing*(.061+fleck*3.3);
              outgoingLight+=vec3(1.,.61,.253)*striation*wetArea*shine;
            }
          }
        }
        #include <opaque_fragment>
      `,
        );
  };
  return {
    light(F) {
      ambient.value.setHex(F.dark ? 0x849dca : F.dusk ? 0xffb675 : F.rain ? 0xb6cae8 : 0xfff4e6);
      wet.value = F.rain ? 1 : F.dark ? 0.374 : 0;
    },
    time(t, lamp) {
      time.value = t;
      if (lamp) headlamp.value.copy(lamp);
      else headlamp.value.set(0, -100, 0);
    },
  };
}
