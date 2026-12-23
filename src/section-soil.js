import * as T from 'three';

// Signed distance lives in feet. The line is the illuminated lip of the cut,
// so its thickness can be kept consistent on a small screen. Use a separate
// projection along each face inside the recess to keep the aggregate in scale.
export function sediment(earth, film = false, dunes = false) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    defines: { CUT_SCENE: film ? 1 : 0, DUNES: dunes ? 1 : 0 },
    vertexColors: true,
    uniforms: { earth: { value: earth.map } },
    vertexShader: `
      attribute vec3 lightSpill;
      #if DUNES
      attribute float dune;
      varying float sandBed;
      #endif
      varying vec2 shape;
      varying vec3 dirt, tint, p;
      void main(){
        p=position;
        shape=uv;
        dirt=color;
        tint=lightSpill;
        #if DUNES
        sandBed=dune;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: `
      varying vec2 shape;
      varying vec3 dirt,tint,p;
      uniform sampler2D earth;
      #if DUNES
      varying float sandBed;
      #endif

      float sand(vec2 xy){
        return texture2D(earth,xy,-.67).g;
      }
      void main(){
        vec3 dpdy=dFdy(p),dpdx=dFdx(p);
        vec3 n=normalize(cross(dpdx,dpdy));
        vec3 U=abs(n);
        vec3 w=U*U;
        w*=w;
        w/=max(.01,dot(w,vec3(1.)));
        vec2 axis=vec2(p.x,-p.y);
        mat2 theta=mat2(.703,.711,-.711,.703);
        float strata=sand(axis*vec2(.0211,.0789));
        vec2 warped=axis+vec2(strata,sin(axis.x*.729+strata))*.15;
        float flakes=sand(theta*warped*.1734);
        float ash=sand(warped*vec2(.111,.527));
        float face=sand(axis*.4111);
        float across=sand(p.xz*.44);
        float flank=sand(p.zy*.44);
        float stone=dot(w,vec3(flank,across,face));
        float sharp=clamp((stone-.43)*2.44+.45,.027,1.64);
        float grain=sand(warped*1.341);
        float broken=clamp(.61+1.21*(flakes-.41)+.89*(grain-.407)+.63*(ash-.41),.11,1.421);
        float relief=.742+.323*n.y+.12*n.x;
        float darken=1.-.43*smoothstep(0.,2.86,p.z+2.22);
        vec3 pigment=mix(vec3(.811,.768,.7),vec3(1.09,1.022,.962),strata);
        vec3 lit=dirt*pigment*relief*darken*(.61+sharp)*broken*(.7+.54*ash);
        float pebbles=smoothstep(.46,.86,flakes+.32*(sharp-.52));
        lit+=vec3(.098,.083,.065)*pebbles*grain*shape.y;
        float d=shape.x;
        #if CUT_SCENE
        float err=clamp(fwidth(d),.018,.187);
        float edge=d-.088+(grain-.44)*.055;
        float inner=smoothstep(-.7,.039,d);
        float slit=1.-smoothstep(.005,.017+err*.68,abs(edge));
        float ledge=exp(-abs(d+.151)*4.7)*.153;
        float lightFalloff=.189*exp(-abs(edge)*2.57);
        float ao=mix(.23,1.,smoothstep(.015,.43,d));
        lit*=ao;
        vec3 bloom=tint*(lightFalloff*.58+ledge)*(.22+sharp*1.45)*(.34+.81*broken);
        bloom+=tint*slit*(.22+sharp*.89)*(.62+.38*inner);
        lit+=bloom;
        #else
        // Thin, darker laminae interrupt the warm fill as it passes into
        // the oxidized band. The pipe light catches the lip of the cut.
        float zone=sand(warped*vec2(.047,.168));
        float plane=axis.y+.074*(flakes-.48)+.264*(strata-.48)+.067*sin(axis.x*1.811);
        float laminae=sand(vec2(.025*axis.x,.486*plane));
        float channel=smoothstep(.41,.643,laminae+.169*zone);
        float incline=smoothstep(-.37,.74,texture2D(earth,warped*vec2(.212,.921)).g);
        float deposits=.68+.382*channel+.18*incline;
        float bank=.26+.74*smoothstep(.07,.768,zone+.07*grain);
        float grit=clamp(.21+grain+flakes*.67+.354*sharp,.12,1.56);
        float room=1.-.61*smoothstep(11.,25.,abs(axis.x-27.));
        vec3 cooler=mix(vec3(.604,.729,.822),vec3(.958,.917,.812),smoothstep(.061,.611,zone));
        vec3 compound=mix(lit,dirt*grit*(.66+.751*stone),.448);
        // Diffuse spill on the rough side banks, where the exposed
        // material turns out of the survey plane toward the viewer.
        float wing=smoothstep(.16,3.727,-2.21-p.z);
        float infill=smoothstep(.096,.78,d);
        vec3 toKey=normalize(vec3((27.34-p.x)*.41,6.04,-4.83-p.z));
        float slope=clamp(dot(n,toKey),-.82,.91);
        float scatter=clamp(.824+.249*slope+.401*(sharp-.43)+.29*(grain-.47),.09,1.71);
        float lipShade=1.-.54*smoothstep(.059,.502,axis.y)*(1.-smoothstep(.62,1.44,axis.y));
        float falloff=(1.-.377*wing)*(.772+.262*infill);
        lit=compound*deposits*cooler*bank*room*scatter*falloff*lipShade;
        #if DUNES
        // Windblown sand has fine, oblique beds. Successive sets dip at
        // different angles and break off along the lower contact.
        float delta=axis.x-23.;
        float trough=axis.y+.083*delta+.581*sin(.363*axis.x)+.355*(zone-.49);
        float swale=trough*.41+.093*sin(.621*trough+delta*.21);
        float angle=mix(-.26,.24,smoothstep(.12,.72,fract(swale)));
        float run=axis.y+.37*sin(.511*delta+trough*.81)+angle*1.67+
                  .064*(grain-.44)+.113*(flakes-.37);
        float ripple=sand(vec2(.0218*delta,run*.754));
        float streak=smoothstep(.429,.66,ripple)+.34*smoothstep(.528,.642,laminae);
        float seam=smoothstep(.059,.141,abs(fract(swale)-.167));
        vec3 ochre=mix(vec3(.76,.623,.443),vec3(1.22,1.169,1.082),.471+.538*streak);
        float drift=(.57+.28*seam+.22*streak)*(.48+.71*grain+.57*stone);
        vec3 quartz=ochre*dirt*drift*room*falloff*lipShade*scatter*(.62+.733*zone);
        lit=mix(lit,quartz,.67*sandBed);
        lit*=1.-.786*smoothstep(12.,22.,axis.y)*sandBed;
        #endif
        float err=clamp(fwidth(d)*.589,.011,.125);
        float edge=d-.062+(grain-.414)*.045;
        float bevel=exp(-abs(edge)*4.81);
        float soffit=clamp(.73+.464*n.y+.131*abs(n.x),.421,1.29);
        float inside=1.-smoothstep(-.528,.049,d);
        float socket=mix(.25,.98,smoothstep(.011,.29,d));
        float rim=1.-smoothstep(.006,.028+err*.867,abs(edge));
        float light=exp(-abs(edge+.176)*6.51)*.184+.049*bevel;
        light+=.068*inside;
        float edgeWear=clamp(.218+1.123*stone+.747*grain+.342*(flakes-.49),.315,1.326);
        float flecks=clamp(.049+.739*grain+.563*ash+.371*stone,.148,1.375);
        vec3 bounce=tint*(.304*rim+light*soffit)*flecks*edgeWear*(.637+.468*broken);
        vec3 dust=vec3(.024,.016,.009)*inside*edgeWear*grit*shape.y;
        lit=lit*socket+bounce+dust;
        #endif
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}
