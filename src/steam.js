import * as T from 'three';
import { mesh, v } from './geometry.js';
import { mkrng } from './simulation.js';

// A local volume above the casting. Sample a stationary field in rising
// coordinates. It wraps seamlessly, while advection, entrainment and
// crosswind distort it at different rates along the rising column.
export function vapor(root, x, z) {
  const N = 48,
    r = mkrng(1961),
    cells = Uint8Array.from({ length: N ** 3 }, () => Math.floor(r() * 256));
  const noise = new T.Data3DTexture(cells, N, N, N);
  noise.format = T.RedFormat;
  noise.type = T.UnsignedByteType;
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping;
  noise.unpackAlignment = 1;
  noise.needsUpdate = true;
  const u = {
    flowTime: { value: 0 },
    source: { value: v(x, 0.131, z) },
    grain: { value: noise },
    power: { value: 1 },
  };
  const m = new T.ShaderMaterial({
    uniforms: u,
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec3 world;
      uniform vec3 source;
      uniform highp sampler3D grain;
      uniform float flowTime,power;
      float wind(vec3 p){return texture(grain,p/48.).r;}
      float cloud(vec3 p){
        vec3 q=p;
        q.x-=.22*sin(p.y*1.572-flowTime*3.52)*smoothstep(.08,2.471,p.y);
        q.z+=.28*sin(p.y*1.01-flowTime*2.143);
        q.y=q.y*.881-flowTime*3.19;
        float f=wind(q*1.024);
        q+=.49*vec3(wind(q.yzx*1.348+9.),wind(q*1.076+47.),wind(q.zxy*1.197+22.));
        f+=.57*wind(q*2.587);
        f+=.37*wind(q*5.917);
        f+=.196*wind(q*11.284);
        f+=.11*wind(q*23.34);
        return f*.446;
      }
      void main(){
        vec3 ray=normalize(world-cameraPosition);
        vec3 start=cameraPosition-source;
        float dist=-start.z/ray.z;
        vec3 p=start+dist*ray;
        vec4 col=vec4(0.);
        vec3 stepDir=ray*.117;
        p-=ray*2.457;
        float jitter=fract(sin(dot(floor(gl_FragCoord.xy),vec2(.73,8.17)))*7889.);
        p+=stepDir*jitter;
        for(int i=0;i<43;i++){
          float h=p.y;
          if(h>0.&&h<10.58){
            float age=pow(clamp(h*.126,0.,1.),.66);
            float t=flowTime-h*.214;
            float cx=.171*h+.62*age*sin(t*1.824)-.179*sin(h*1.692);
            float cz=.266*age*cos(t*1.267);
            float w=.388+age*(1.303+.132*cos(4.423*t));
            vec2 p2=p.xz-vec2(cx,cz);
            float radial=dot(p2,p2)/(w*w);
            if(radial<3.39){
              float n=cloud(vec3(p.x-cx,h,p.z-cz));
              float body=smoothstep(.261,.712,n-.158*radial);
              float density=body*(.304+1.657*power*exp(-.476*h))*(1.-smoothstep(3.559,10.4,h));
              density+=.824*exp(-1.97*radial-1.14*h)*power;
              float a=1.-exp(-.211*density);
              vec3 lit=mix(vec3(.291,.309,.342),vec3(.997,.863,.742),clamp(.17+.52*n+.62*exp(-.33*h),0.,1.));
              lit*=.536+.526*n+.056*p.z+.266*exp(-h*.599);
              col.rgb+=lit*a*(1.-col.a);
              col.a+=a*(1.-col.a);
            }
          }
          p+=stepDir;
        }
        if(col.a<.002)discard;
        gl_FragColor=vec4(col.rgb/col.a,col.a);
        #include <colorspace_fragment>
      }
    `,
  });
  m.addEventListener('dispose', () => noise.dispose());
  const g = mesh(root, new T.BoxGeometry(8.77, 10.666, 6.44), m, false, false);
  g.position.set(x + 0.65, 5.464, z);
  g.renderOrder = 5;
  return {
    g,
    update(t, power = 1) {
      u.flowTime.value = t;
      u.power.value = power;
    },
  };
}
