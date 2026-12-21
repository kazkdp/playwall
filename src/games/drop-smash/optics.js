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
      m.setMatrixAt(i,matrix.compose(p,q??flat,size.set(x,y,z)));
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
export function wet(vertex='', fragment='', opacity=.86, clipped=false, double=false) {
  const mat = new T.ShaderMaterial({
    ...(clipped ? pane : {}), transparent:opacity<1, depthWrite:opacity>=1,
    side:double?T.DoubleSide:T.FrontSide,
    vertexShader:`
      attribute vec4 params,aux;
      varying vec4 data,extra;
      varying vec3 tint,p,v,n;
      varying vec2 coord;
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
function sheetMaterial() {
  const material=wet(`
    float f=coord.x*6.2831853;
    float t=params.x, u=coord.y, seed=instanceMatrix[3].x*17.+params.z*2.71;
    float a=f+seed;
    float spread=smoothstep(.035,.76,t);
    float launch=smoothstep(.012,.32,t);
    float fall=(1.-smoothstep(.39,.97,t));
    vec2 ray=vec2(cos(f),sin(f));
    float wave=.54*sin(5.*a+2.*t)+.28*sin(9.*a+1.7)+.18*cos(13.*f+seed);
    float lobes=pow(max(0.,.57+.43*sin(8.*a+wave*4.)),5.);
    float curl=clamp((u-.84)*6.25,0.,1.);
    float radial=min(1.,u/.89);
    float rim=sin(3.14159*curl);
    float lobe=1.+.19*wave+lobes*.31;
    float r=(.9+params.z*spread*lobe)*radial;
    r+=rim*.084-curl*.114;
    float crown=launch*fall*params.y*(.44+lobes*1.72+.58*wave);
    float y=.067+(1.-radial)*(.51+.12*wave)*fall+crown*radial*radial*radial
      +.086*rim+.089*sin(radial*18.-t*15.+wave)*fall;
    float theta=u*2.86;
    float bulk=1.-smoothstep(.01,.39,t);
    r=mix(r,sin(theta)*(1.18+.048*wave),bulk);
    y=mix(y,.64+.65*cos(theta)+.053*wave*sin(theta),bulk);
    float sticky=step(.82,extra.w)*.31+step(1.25,extra.w)*.69;
    y+=sticky*(1.-radial)*fall*(.42+.39*sin(30.*radial-t*18.));
    p.xz=ray*r+extra.xy*(spread+.15*launch)*radial;
    // The curtain can flow over one nosing, under gravity, but cannot
    // tunnel through the higher step behind the impact.
    float edgeDistance=extra.z;
    float drape=smoothstep(edgeDistance,edgeDistance+.66,-p.z);
    float gravity=4.905*pow(max(0.,t-.17)*extra.w,2.)/length(instanceMatrix[1].xyz);
    p.y=max(.018,y)-drape*min(gravity,params.w);
    localNormal=normalize(vec3(ray.x,1.-radial,ray.y));
  `,`
    N=normalize(cross(dFdx(v),dFdy(v)));
    float facing=abs(dot(N,V));
    float edge=pow(1.-facing,2.);
    float sparkle=pow(abs(dot(reflect(-V,N),key)),26.);
    float thick=smoothstep(.54,.77,extra.w);
    float lip=smoothstep(.84,.99,coord.y);
    c=tint*(.61+.42*abs(dot(key,N))+.29*lip)+vec3(.77,.93,1.)*(.46*edge+sparkle+.24*lip);
    float separation=sin(coord.x*94.248+data.w+coord.y*8.)*.085;
    if (coord.y>.65 && data.x>.84+separation) discard;
    alpha=(.57+.36*thick+.26*edge+.14*lip)*(1.-smoothstep(.69,1.,data.x));
  `,.86,true,true);
  return material;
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
  alpha=data.z*data.w;
`;
export function fluidsView(root,s) {
  const sheet=instances(root,grid(56,13),sheetMaterial(),capacities.waves,'Rolling splash crowns',13);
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
  const drops=instances(root,new T.SphereGeometry(1,7,5),wet('','',.82,true),capacities.bits,'Breakaway droplets',15);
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
  `,.42,true),64,'Contact shadows',3);
  const pools=[sheet,skin,puddle,run,drops,thread,wash,shadow];
  const up=new T.Vector3(0,1,0);
  return function draw() {
    for (const pool of pools) pool.m.count=0;
    for (const a of s.fx.waves) if (a.active) {
      const {p,r,color,type,seed}=a, f=fluids[type], t=a.age/a.life;
      const step=a.ground?.id>=0;
      const edge=step?(a.ground.far+p.z)/r:100;
      sheet.put(p,null,r,r,r,color,t,f.crown*a.force,f.spread*a.force,step?s.L.rise/r:0,
        clamp(a.v.x,-2,2)*.52,clamp(a.v.z,-2,2)*.63,edge,f.time);
      if (a.tear && a.age<.089) {
        const u=a.age/.089;
        pos.copy(p); pos.y+=r*.64;
        skin.put(pos,null,r*1.24,r*.69,r*1.24,color,u,seed);
      }
    }
    for(const a of s.fx.marks) if(a.active) {
      const {p,r,age,type,ground,color}=a;
      const t=clamp(age/fluids[type].time);
      const width=r*(.19+.81*(1-(1-t)**3));
      const alpha=clamp((a.life-age)*.63);
      puddle.put(p,null,Math.min(a.across,width),1,Math.min(a.far,width),color,t,a.seed,
        type==='water' ? .47:.87,alpha);
      if (ground.id>=0 && width>ground.far+p.z && r>.065 && age<5) {
        const h=Math.min(s.L.rise,age*(type==='water' ? .65:.14));
        pos.set(p.x,p.y-h*.5,-ground.far-.006);
        run.put(pos,null,r*.31,h,.024,color,t,a.seed);
      }
    }
    for(const a of s.fx.bits) if(a.active && a.type==='drop' && a.age>=0) {
      const {r,p,v,fluid}=a;
      spin.setFromUnitVectors(up,normal.copy(v).normalize());
      drops.put(p,spin,r,r*(1+v.length()*.24),r,a.color);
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
    if (s.wash>=0) {
      const d=.68+s.wash*2.12;
      for(let i=0;i<4;i++){
        const z=-d+.063*i, g=surface(s.L,.2,-z,s.lift);
        if (!g) continue;
        for(const w of [limits.left,limits.right]) {
          pos.set(w/2,(w<0?floorY(s.L,s.lift):g.y)+.006,z);
          wash.put(pos,null,Math.abs(w),.082-i*.012,.13,i===0?0xbffcff:0x41bfdf,d*6);
        }
      }
    }
    for(const b of pools) b.finish();
  };
}
