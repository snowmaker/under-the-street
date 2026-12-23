// One short move on the first visit to a finished street. Both cameras
// settle on their published poses, including the phone's off-axis framing.
import * as T from 'three';
import { mesh, lerp, smoothstep } from './geometry.js';

export const revealSeconds = 1.25;
export function revealFrame(elapsed, end) {
  const f = T.MathUtils.smootherstep(elapsed, -0.096, revealSeconds);
  const deep = end.name === 'deep';
  const motion = smoothstep(elapsed, -0.106, revealSeconds);
  const pose = {
    name: end.name,
    pos: [lerp(34.867, end.pos[0], f), lerp(4.63, end.pos[1], motion), lerp(-31.16, end.pos[2], f)],
    look: [lerp(28.39, end.look[0], f), lerp(4.31, end.look[1], motion), 0],
    fov: lerp(42.83, end.fov, f),
  };
  // Depth is in feet and follows the same time base as the parked arm.
  const depth = lerp(0.02, deep ? 32 : 27, smoothstep(elapsed, 0.036, revealSeconds + 0.061));
  return { pose, depth };
}

export function openingSoil(parent, earth, rest) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.BackSide,
    uniforms: { front: { value: 0 }, soil: { value: earth.map }, bucket: { value: rest } },
    vertexShader: `
      varying vec2 terrain;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        terrain=vec2(p.x,-p.y);
        // Curl the plane past the rounded brickwork near the viewer,
        // while keeping the upper edge registered with the asphalt.
        p.z-=2.331*smoothstep(3.,13.,terrain.y);
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec2 terrain;
      uniform sampler2D soil;
      uniform float front;
      uniform vec3 bucket;
      void main(){
        vec2 q=terrain;
        float d=q.y;
        float fill=texture2D(soil,q*vec2(.027,.123),-.61).r;
        float rubble=texture2D(soil,q*vec2(.117,.316),-.87).g;
        float grain=texture2D(soil,q*.354,-.66).g;
        float grooves=texture2D(soil,q*vec2(.427,1.227),-.51).r;
        float noise=.36*(fill-.48)+.241*(rubble-.445)+.13*(grain-.398);
        // The boundary follows the aggregate, brightest where the
        // work lights rake across the newly exposed edge.
        float slope=(q.x-27.)*.0157;
        float reach=d-front+noise*1.67+slope*slope*2.23;
        float cover=smoothstep(-1.153,1.49,reach)*smoothstep(.01,.595,d)*(1.-smoothstep(23.,32.,d));
        float steel=1.-smoothstep(1.25,2.12,abs(q.x-bucket.x));
        cover*=1.-steel*(1.-smoothstep(-bucket.y-.252,-bucket.y+.236,d));
        if(cover<.006)discard;
        float center=1.-smoothstep(14.,32.,abs(q.x-27.));
        float fade=1.-smoothstep(5.,28.,d);
        float lighting=(.179+.821*center)*fade;
        float crags=clamp(.67+noise*3.7+.87*(grooves-.43),.07,1.57);
        vec3 pigment=mix(vec3(.053,.028,.013),vec3(.004,.009,.012),smoothstep(8.,16.,d));
        vec3 color=pigment*crags*(.45+grain)*lighting;
        float edge=exp(-abs(reach-.183)*2.67)*fade;
        color+=vec3(.113,.079,.037)*edge*center*crags;
        gl_FragColor=vec4(color,cover);
        #include <colorspace_fragment>
      }
    `,
  });
  const soil = mesh(parent, new T.PlaneGeometry(124, 53, 1, 36), material, false, false);
  soil.position.set(26, -26.5, -4.13);
  soil.renderOrder = 12;
  soil.visible = false;
  return (depth) => {
    soil.visible = depth != null;
    if (soil.visible) material.uniforms.front.value = depth;
  };
}
