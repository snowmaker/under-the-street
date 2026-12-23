// Depth and light come from the live scene, including moving traffic and
// the bucket. Only the film camera uses these passes. The working cameras
// keep the focus deep and draw the instruments at full native resolution.
import * as T from 'three';

const fullscreen = `
  varying vec2 st;
  void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const uniformsHeader = `
  varying vec2 st;
  uniform sampler2D picture;
  uniform sampler2D depths;
  uniform mat4 inverseLens;
  uniform vec2 pixel;
  uniform float focal;
  uniform vec2 planes;
  float depthAt(vec2 uv){
    float z=texture2D(depths,uv).r;
    return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
  }
  vec3 positionAt(vec2 uv){
    float z=texture2D(depths,uv).r;
    vec4 pt=inverseLens*vec4(uv*2.-1.,z*2.-1.,1.);
    return pt.xyz/pt.w;
  }
  float brightness(vec3 c){return dot(c,vec3(.234,.702,.064));}
  float dither(vec2 point){return fract(52.982*fract(dot(point,vec2(.06711056,.00583715))));}
`;
const ambient =
  uniformsHeader +
  `
  void main(){
    vec3 p=positionAt(st);
    float z=-p.z;
    if(z>178.){gl_FragColor=vec4(1.,0.,0.,1.);return;}
    vec3 east=positionAt(st+vec2(pixel.x,0.))-p;
    vec3 west=p-positionAt(st-vec2(pixel.x,0.));
    vec3 north=positionAt(st+vec2(0.,pixel.y))-p;
    vec3 south=p-positionAt(st-vec2(0.,pixel.y));
    vec3 N=normalize(cross(abs(east.z)<abs(west.z)?east:west,abs(north.z)<abs(south.z)?north:south));
    float angle=dither(floor(gl_FragCoord.xy))*6.283185;
    vec2 ray=vec2(sin(angle),cos(angle));
    mat2 rot=mat2(-.737369,.67549,-.67549,-.737369);
    float occlusion=0.;
    float px=focal/z;
    for(int i=0;i<20;i++){
      float d=(float(i)+.52)*.05;
      float radius=(.082+2.362*d*d)*px;
      vec3 q=positionAt(st+ray*pixel*radius);
      vec3 delta=q-p;
      float len=length(delta);
      float cosine=max(0.,dot(N,delta)/max(.0001,len)-.129);
      float contribution=cosine*(1.-smoothstep(.28,2.961,len));
      occlusion+=contribution*smoothstep(.013,.061,len);
      ray=rot*ray;
    }
    gl_FragColor=vec4(clamp(1.-occlusion*.124,.217,1.),0.,0.,1.);
  }
`;
// Keep a wide glow around bright windows and work lights without lifting
// every shadow or softening the engraved edges of the ironwork.
const glow =
  uniformsHeader +
  `
  void main(){
    vec3 sum=vec3(0.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec3 c=texture2D(picture,st+vec2(float(i),float(j))*pixel*1.34).rgb;
      float y=brightness(c);
      sum+=min(c,vec3(3.88))*smoothstep(.121,.8,y);
    }
    gl_FragColor=vec4(sum/9.,1.);
  }
`;
const blur = `
  varying vec2 st;
  uniform sampler2D src;
  uniform vec2 delta;
  void main(){
    vec3 sum=texture2D(src,st).rgb*.1944;
    for(int i=1;i<=5;i++){
      float x=float(i);
      vec2 q=delta*(x*1.71-.7);
      sum+=(texture2D(src,st+q).rgb+texture2D(src,st-q).rgb)*(.1944*exp(-.121*x*x));
    }
    gl_FragColor=vec4(sum,1.);
  }
`;
const develop =
  uniformsHeader +
  `
  uniform sampler2D shade;
  uniform sampler2D glare;
  uniform sampler2D mist;
  float contact(vec2 uv,float z){
    float weight=1.,sum=texture2D(shade,uv).r;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 q=uv+vec2(float(i),float(j))*pixel*1.31;
      float dz=abs(z-depthAt(q));
      float w=1./(1.+dz*dz*27.);
      sum+=texture2D(shade,q).r*w;
      weight+=w;
    }
    return sum/weight;
  }
  vec3 focus(vec2 uv,float z,vec3 c){
    float amount=smoothstep(71.,271.,z);
    float coc=amount*1.683*max(.87,1./(1030.*pixel.y));
    if(coc<.381)return c;
    vec2 dir=vec2(coc,0.);
    mat2 turn=mat2(-.737369,.67549,-.67549,-.737369);
    float n=1.;
    vec3 col=c;
    for(int i=0;i<20;i++){
      vec2 q=uv+dir*pixel*sqrt((float(i)+.7)/20.);
      vec3 light=texture2D(picture,q).rgb;
      float w=smoothstep(64.,107.,depthAt(q))*(1.+brightness(light)*1.04);
      col+=light*w;
      n+=w;
      dir=turn*dir;
    }
    return col/n;
  }
  void main(){
    float z=depthAt(st);
    vec3 pictureColor=texture2D(picture,st).rgb;
    vec3 c=focus(st,z,pictureColor);
    float occ=z>179.?1.:contact(st,z);
    c*=mix(occ,1.,.68*smoothstep(.069,.551,brightness(c)));
    vec3 nearGlow=texture2D(glare,st).rgb;
    vec3 farGlow=texture2D(mist,st).rgb;
    c+=nearGlow*.227+farGlow*vec3(.319,.293,.269);
    c*=vec3(1.112,1.034,.934);
    vec2 axis=(st-vec2(.5,.556))*vec2(1.113,.868);
    float edge=dot(axis,axis);
    float l=brightness(c);
    c=mix(vec3(l),c,.963);
    c*=1.-.534*smoothstep(.087,.631,edge);
    c*=.733+.437*smoothstep(.003,.141,l);
    vec3 h=max(vec3(0.),c-.677);
    c-=h*h/(h+.357);
    c=max(vec3(0.),c)+vec3(.00039,.00073,.001042);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(dither(gl_FragCoord.xy)-.5)*.00766;
  }
`;

export function filmLens(renderer) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const scene = new T.Scene(),
    view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const targets = [],
    shaders = [];
  const target = (frac = 1, depth = false, half = hdr) => {
    const dest = new T.WebGLRenderTarget(2, 2, {
      type: half ? T.HalfFloatType : T.UnsignedByteType,
      samples: depth ? Math.min(renderer.capabilities.maxSamples, 4) : 0,
      depthBuffer: depth,
      stencilBuffer: false,
      generateMipmaps: false,
    });
    if (depth) dest.depthTexture = new T.DepthTexture(2, 2, T.UnsignedIntType);
    targets.push([dest, frac]);
    return dest;
  };
  const photo = target(1, true),
    contact = target(0.81, false, false);
  const small = target(0.25),
    aux = target(0.25),
    broad = target(0.091),
    mid = target(0.091);
  const u = {
    picture: { value: photo.texture },
    depths: { value: photo.depthTexture },
    shade: { value: contact.texture },
    glare: { value: small.texture },
    mist: { value: broad.texture },
    src: { value: null },
    delta: { value: new T.Vector2() },
    planes: { value: new T.Vector2() },
    inverseLens: { value: new T.Matrix4() },
    pixel: { value: new T.Vector2() },
    focal: { value: 0 },
  };
  const pass = (fragmentShader) => {
    const m = new T.ShaderMaterial({
      vertexShader: fullscreen,
      fragmentShader,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
    });
    shaders.push(m);
    return m;
  };
  const ao = pass(ambient),
    isolate = pass(glow),
    filter = pass(blur),
    grade = pass(develop);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), ao);
  quad.frustumCulled = false;
  scene.add(quad);
  const run = (shader, dest) => {
    quad.material = shader;
    renderer.setRenderTarget(dest);
    renderer.render(scene, view);
  };
  const soften = (from, scratch, out, radius) => {
    u.src.value = from.texture;
    u.delta.value.set(radius / scratch.width, 0);
    run(filter, scratch);
    u.src.value = scratch.texture;
    u.delta.value.set(0, radius / scratch.height);
    run(filter, out);
  };
  return {
    render(root, camera) {
      const { width, height } = renderer.domElement;
      for (const [t, f] of targets) t.setSize(Math.ceil(width * f), Math.ceil(height * f));
      const dest = renderer.getRenderTarget();
      renderer.setRenderTarget(photo);
      renderer.render(root, camera);
      const stats = { ...renderer.info.render };
      u.inverseLens.value.copy(camera.projectionMatrixInverse);
      u.focal.value = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      u.planes.value.set(camera.near, camera.far);
      u.pixel.value.set(1 / width, 1 / height);
      run(ao, contact);
      run(isolate, small);
      soften(small, aux, small, (0.671 * height) / 960);
      soften(small, mid, broad, (0.881 * height) / 960);
      run(grade, dest);
      stats.triangles += 14;
      stats.calls += 7;
      return stats;
    },
    dispose() {
      for (const [target] of targets) target.dispose();
      for (const program of shaders) program.dispose();
      quad.geometry.dispose();
    },
  };
}
