import * as T from 'three';
import { pane } from './stage.js';
import { fluids, capacities } from './debris.js';
import { limits, floorY, clamp, surface } from './layout.js';

const matrix=new T.Matrix4(), color=new T.Color(), size=new T.Vector3(), flat=new T.Quaternion();
const pos=new T.Vector3(), normal=new T.Vector3(), spin=new T.Quaternion();

// A batch owns its geometry (including per-instance animation channels).
export function instances(parent,geometry,material,limit,name,order=0) {
  const m=new T.InstancedMesh(geometry,material,limit);
  const attr=()=>new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  const a=attr(), b=attr();
  geometry.setAttribute('params',a);
  geometry.setAttribute('aux',b);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.name=name; m.frustumCulled=false; m.renderOrder=order;
  m.setColorAt(0,color.set(0xffffff)); // prewarm the instanced colour variant
  m.count=0;
  parent.add(m);
  return {
    m,
    put(p,q,x,y,z,c,f=0,g=0,h=0,k=0,l=0,o=0,r=0,t=0) {
      if (m.count===limit) return;
      const i=m.count++;
      matrix.compose(p,q??flat,size.set(x,y,z));
      if(this.transfer) matrix.premultiply(this.transfer);
      m.setMatrixAt(i,matrix);
      m.setColorAt(i,color.set(c));
      a.setXYZW(i,f,g,h,k);
      b.setXYZW(i,l,o,r,t);
    },
    finish(){
      m.visible=!!m.count;
      if (m.count) {
        for (const value of [m.instanceMatrix,m.instanceColor,a,b]) {
          value.clearUpdateRanges(); value.addUpdateRange(0,m.count*value.itemSize); value.needsUpdate=true;
        }
      }
    },
  };
}

// The two cream rectangles are reflections of sunlit archways. The dark
// cobalt horizon and thin rim give transparent shells thickness over any room.
export function wet(vertex='', fragment='', opacity=.86, clipped=false, double=false, vertexFunctions='') {
  const mat = new T.ShaderMaterial({
    ...(clipped ? pane : {}), transparent:opacity<1, depthWrite:opacity>=1,
    side:double?T.DoubleSide:T.FrontSide,
    vertexShader:`
      attribute vec4 params,aux;
      varying vec4 data,extra;
      varying vec3 tint,p,v,n;
      varying vec2 coord;
      ${vertexFunctions}
      void main(){
        data=params; extra=aux; tint=instanceColor; coord=uv;
        p=position;
        vec3 localNormal=normal;
        ${vertex}
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
        n=normalMatrix*mat3(instanceMatrix)*localNormal;
        v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 data,extra;
      varying vec3 tint,p,v,n;
      varying vec2 coord;
      float sq(float f){return f*f;}
      void main(){
        vec3 V=normalize(v);
        vec3 N=normalize(n);
        if (!gl_FrontFacing) N=-N;
        vec3 key=mat3(viewMatrix)*normalize(vec3(-.54,.83,.29));
        vec3 R=reflect(-V,N);
        float fres=pow(max(0.,1.-abs(dot(N,V))),2.4);
        float light=dot(key,N);
        float spec=pow(max(dot(key,R),0.),72.);
        float arc=(1.-smoothstep(.13,.155,abs(R.x+.42))) * smoothstep(.0,.046,R.y-.065)
          * (1.-smoothstep(.21,.27,abs(R.y-.315))) * smoothstep(.27,.49,R.z);
        float rim=pow(max(0.,R.y),9.)*.52 + smoothstep(.965,1.,abs(R.x))*.36;
        float gloss=spec*.97+arc*.53+rim+fres*.36;
        vec3 c=tint*(.48+max(light,0.)*.61+fres*.35)+vec3(.85,.94,1.)*gloss;
        float alpha=${opacity.toFixed(3)};
        ${fragment}
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`,
  });
  mat.forceSinglePass=true;
  return mat;
}

export function balloonMaterial(inside) {
  return wet(`
    float rest=params.y;
    vec3 u=normalize(aux.xyz);
    float indentation=smoothstep(.54,1.,dot(normalize(p),u))*aux.w;
    float ripple=params.z*.064*sin(16.*p.y-params.z*10.);
    float bulge=1.-.106*p.y+.037*(1.-p.y*p.y)+ripple;
    p.xz*=bulge;
    p-=u*indentation;
    localNormal=normalize(normal+u*indentation*1.65+vec3(0.,.1-ripple*4.,0.));
    // Apply vertical compression after rolling. Widen the equator with
    // the inverse square root to keep displaced volume approximately fixed.
    mat3 M=mat3(instanceMatrix);
    vec3 vertical=normalize(vec3(M[0].y,M[1].y,M[2].y));
    float along=dot(p,vertical);
    float sy=1.+params.x;
    p=(p-vertical*along)*inversesqrt(sy)+vertical*(max(-.88,along)*sy+rest);
    localNormal+=vertical*(dot(localNormal,vertical)*(1./sy-1.));
  `,`
    float edge=pow(abs(dot(N,V)),.72);
    c=tint*(.32+.58*edge+.48*max(light,0.)+.25*max(-light,0.))
      +vec3(.83,.95,1.)*(gloss+.018);
    c+=tint*.42*exp(-52.*sq(light+.61));
    alpha=.87+.126*fres;
  `,.92,inside);
}

// A meridional cut through an expanding liquid lamella. The last rings
// roll outward then back under the sheet to make a distinct wet lip.
function grid(slices,rows) {
  const g=new T.PlaneGeometry(1,1,slices,rows);
  return g;
}
// Sample the same continuous surface for the mesh and its tangent frame.
// Circular harmonics meet at the UV seam. Pack the phase in the spare
// channel of the travelling sheet, independently of the velocity.
function sheetMaterial() {
  const surface=`
    attribute float phase;
    vec3 sheetPoint(float f, float u) {
      float t=params.x;
      float a=f+phase;
      float spread=1.-pow(1.-smoothstep(.025,.89,t),1.65);
      float fall=1.-smoothstep(.33,.93,t);
      float launch=smoothstep(.045,.36,t)*fall;
      float wave=.48*sin(3.*a+t*3.)+.31*cos(5.*a-2.*t)+.21*sin(9.*f+phase);
      float tongues=.5+.25*sin(6.*a+2.*wave-t*4.)+.25*cos(9.*a+phase+t*2.);
      float fingers=tongues*tongues*tongues;
      vec2 ray=vec2(cos(f),sin(f));
      // The radius eases to a stop, then curls back around the meniscus.
      float radial=sin(1.57*u);
      float lip=smoothstep(.68,1.,u);
      float rim=smoothstep(.89,1.,u);
      float radius=(1.+params.z*spread*(.93+.17*wave+.18*fingers))*radial;
      radius+=launch*lip*(.16+.43*fingers)-.105*rim;
      float ripple=sin(21.*radial-16.*t+wave);
      float height=.055+fall*(.37*(1.-radial)+.048*ripple*radial);
      height+=launch*params.y*lip*(.64+.34*wave+1.18*fingers);
      height+=fall*(.079*sin(3.14159*rim)-.055*rim);
      float bulk=1.-smoothstep(.02,.32,t);
      float theta=u*2.91;
      radius=mix(radius,sin(theta)*(1.18+.036*wave),bulk);
      height=mix(height,.65+.64*cos(theta)+.049*wave*sin(theta),bulk);
      float sticky=step(.82,extra.w)*.31+step(1.25,extra.w)*.69;
      height+=sticky*(1.-radial)*fall*(.42+.39*sin(30.*radial-t*18.));
      vec2 horizontal=ray*radius+extra.xy*(spread+.15*launch)*radial;
      float drape=smoothstep(extra.z,extra.z+.66,-horizontal.y);
      float seconds=max(0.,t-.17)*extra.w;
      float gravity=4.905*seconds*seconds/length(instanceMatrix[1].xyz);
      height=max(.018,height)-drape*min(gravity,params.w);
      return vec3(horizontal.x,height,horizontal.y);
    }
  `;
  return wet(`
    float f=coord.x*6.2831853;
    float u=coord.y;
    p=sheetPoint(f,u);
    vec3 angular=sheetPoint(f+.014,u)-p;
    vec3 radial=sheetPoint(f,u+.006)-p;
    localNormal=u<.001 ? vec3(0.,1.,0.) : normalize(cross(angular,radial));
  `,`
    float lip=smoothstep(.87,.99,coord.y);
    float thick=smoothstep(.54,.77,extra.w);
    float body=1.-smoothstep(.03,.36,data.x);
    // A thin film transmits the slate, while the curled edge reflects
    // bright sky and the narrow sunlit band above the arcade.
    float sky=dot(R,mat3(viewMatrix)*vec3(0.,1.,0.));
    float band=exp(-140.*sq(sky-.24));
    float glint=pow(max(0.,dot(R,key)),48.);
    float reflectance=.09+.78*fres;
    vec3 environment=mix(vec3(.034,.085,.14),vec3(.55,.84,1.),smoothstep(.05,.53,sky));
    vec3 water=mix(tint*vec3(.47,.69,.82),environment,reflectance);
    float shine=.58*band+.97*glint+.24*arc+.33*lip;
    water+=vec3(.84,.96,1.)*shine;
    c=mix(water,c,thick);
    float fade=1.-smoothstep(.62,.97,data.x);
    float opacity=.24+.41*body+.46*fres+.28*lip+.52*shine;
    alpha=mix(min(.94,opacity),.94,thick)*fade;
  `,.86,true,true,surface);
}

const filmFrag=`
  vec2 p2=coord*2.-1.;
  float a=atan(p2.y,p2.x)+data.y;
  float r=length(p2);
  float limit=.82+.072*sin(a*5.)+.056*cos(a*9.+.7)+.045*sin(16.*a);
  if(r>limit) discard;
  float wetRim=smoothstep(limit-.038,limit,r);
  float rings=sin(34.*r-data.x*17.)*(1.-data.x);
  c=tint*(.92+.14*rings)+vec3(.82,.92,1.)*(wetRim*.48+.08*max(0.,rings)+gloss*.61);
  if(extra.x>.5){
    float ripple=exp(-190.*sq(r-.86*data.x))*(1.-data.x);
    float sky=dot(R,mat3(viewMatrix)*vec3(0.,1.,0.));
    float reflection=.38*fres+.13*smoothstep(.12,.72,sky)+.42*wetRim+.33*ripple;
    c=tint*.064+vec3(.61,.84,1.)*reflection;
  }
  alpha=data.z*data.w;
`;
export function fluidsView(root,s) {
  const sheet=instances(root,grid(96,20),sheetMaterial(),capacities.waves,'Rolling splash crowns',13);
  const phase=new T.InstancedBufferAttribute(new Float32Array(capacities.waves),1);
  sheet.m.geometry.setAttribute('phase',phase);
  const skin=instances(root,new T.SphereGeometry(1,28,16),wet('',`
    float tear=dot(normalize(p),normalize(vec3(sin(data.y),.29,cos(data.y))));
    if(tear>1.-data.x*2.17+.073*sin(24.*p.y)) discard;
  `,.95,true,true),capacities.waves,'Retracting membranes',14);
  const puddle=instances(root,new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
    wet('',filmFrag,.81,true),capacities.marks,'Surface film',4);
  const run=instances(root,grid(5,10),wet(`
    p.x*=.72+.18*cos(8.*coord.y+params.y);
    p.z=.24*sin(coord.y*2.8)*sin(params.y);
  `,'',.81,true,true),96,'Edge drips',6);
  const drops=instances(root,new T.SphereGeometry(1,10,7),wet('',`
    if(data.x>.5){
      c=tint*.44+vec3(.78,.94,1.)*(gloss+.45*fres+.22*max(-light,0.));
      alpha=.49+.47*fres;
    }
  `,.82,true),capacities.bits,'Breakaway droplets',15);
  const thread=instances(root,new T.CylinderGeometry(1,1,1,7,10),wet(`
    p.xz*=.41+2.*p.y*p.y;
    float coil=coord.y*13.-params.x;
    p.x+=sin(coil)*sin(coord.y*3.1416);
    p.z+=cos(coil)*sin(coord.y*3.1416)*params.y;
  `,'',.84,true),90,'Viscous strands',14);
  const wash=instances(root,grid(36,6).rotateX(-Math.PI/2),wet(`
    p.z+=.07*sin(p.x*21.+params.x);
    p.y+=sin(coord.y*3.14159)*(.78+.19*sin(39.*coord.x+params.x));
  `,`c+=vec3(.42)*smoothstep(.65,.95,coord.y);`,.8,true,true),8,'Rinse wave',18);
  const shadow=instances(root,new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),wet('',`
    float d=length(coord-.5)*2.;
    c=vec3(.066,.032,.075);
    alpha=(1.-smoothstep(.04,1.,d))*data.x;
  `,.42,true),64+capacities.cargo,'Contact shadows',3);
  const pools=[sheet,skin,puddle,run,drops,thread,wash,shadow];
  const up=new T.Vector3(0,1,0);
  return function draw() {
    for (const pool of pools) pool.m.count=0;
    for (const a of s.fx.waves) if (a.active) {
      const {p,r,color,type,seed}=a, f=fluids[type], t=a.age/a.life;
      const step=a.ground?.id>=0;
      const edge=step?(a.ground.far+p.z)/r:100;
      phase.setX(sheet.m.count,seed);
      sheet.put(p,null,r,r,r,color,t,f.crown*a.force,f.spread*a.force,step?s.L.rise/r:0,
        clamp(a.v.x,-2,2)*.52,clamp(a.v.z,-2,2)*.63,edge,f.time);
      if (a.tear && a.age<.089) {
        const u=a.age/.089;
        pos.copy(p); pos.y+=r*.64;
        skin.put(pos,null,r*1.24,r*.69,r*1.24,color,u,seed);
      }
    }
    if(sheet.m.count) phase.needsUpdate=true;
    for(const a of s.fx.marks) if(a.active) {
      const {p,r,age,type,ground,color}=a;
      const t=clamp(age/fluids[type].time);
      const width=r*(.19+.81*(1-(1-t)**3));
      const alpha=clamp((a.life-age)*.63);
      puddle.put(p,null,Math.min(a.across,width),1,Math.min(a.far,width),color,t,a.seed,
        type==='water' ? .57:.87,alpha,type==='water'?1:0);
      if (ground.id>=0 && width>ground.far+p.z && r>.065 && age<5) {
        const h=Math.min(s.L.rise,age*(type==='water' ? .65:.14));
        pos.set(p.x,p.y-h*.5,-ground.far-.006);
        run.put(pos,null,r*.31,h,.024,color,t,a.seed);
      }
    }
    for(const a of s.fx.bits) if(a.active && a.type==='drop' && a.age>=0) {
      const {r,p,v,fluid}=a;
      spin.setFromUnitVectors(up,normal.copy(v).normalize());
      drops.put(p,spin,r,r*(1+v.length()*.24),r,a.color,fluid==='water'?1:0);
      if (fluid==='honey'||fluid==='dye'||fluid==='white') {
        const length=Math.min(fluid==='honey' ? .34:.14,v.length()*a.age*.83);
        pos.copy(p).addScaledVector(normal,-length*.5);
        thread.put(pos,spin,r*.72,length,r*.72,a.color,a.age*11,fluid==='honey'?1.4:.12);
      }
    }
    for(const b of s.pool) if (b.mode==='free') {
      const {p,m:{r}}=b, g=surface(s.L,p.x,-p.z,s.lift);
      if (!g) continue;
      const height=clamp(p.y-g.y-r);
      const scale=r*(1.22+height);
      pos.set(p.x+height*.07,g.y+.002,p.z);
      shadow.put(pos,null,scale,1,scale,0xffffff,.52*(1-height));
    }
    for(const a of s.fx.cargo) if(a.active && a.ground) {
      const {p,r,ground:g}=a;
      const height=clamp((p.y-g.y-r)*4);
      const width=r*(1.32+height)*clamp((a.life-a.age)*2);
      pos.set(p.x,g.y+.002,p.z);
      shadow.put(pos,null,width,1,Math.min(width,Math.max(.001,Math.min(g.far+p.z,-p.z-g.near))),0xffffff,.71*(1-height));
    }
    if (s.wash>=0) {
      const d=.68+s.wash*2.12;
      for(let i=0;i<4;i++){
        const z=-d+.063*i, g=surface(s.L,.2,-z,s.lift);
        if (!g) continue;
        for(const w of [limits.left,limits.right]) {
          const edge=w<0 ? limits.liftEdge:0;
          pos.set((w+edge)/2,(w<0?floorY(s.L,s.lift):g.y)+.006,z);
          wash.put(pos,null,Math.abs(w-edge),.082-i*.012,.13,i===0?0xbffcff:0x41bfdf,d*6);
        }
      }
    }
    for(const b of pools) b.finish();
  };
}
