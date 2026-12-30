import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, surface } from './layout.js';

// How the loose fillings look, the same inside the vessel and out of it, and
// how each one lies, rolls or tumbles once it is out. All are built with a
// radius of one.
const up=new T.Vector3(0,1,0), axis=new T.Vector3(), other=new T.Quaternion(), rest=new T.Quaternion();

// IcosahedronGeometry is triangle soup. Weld its UV seams for untextured
// glossy spheres: the same 80 faces now share 42 vertices instead of 240.
export function sphere(detail=1){
  const raw=new T.IcosahedronGeometry(1,detail);
  raw.deleteAttribute('uv');
  const g=mergeVertices(raw);
  raw.dispose();
  return g;
}
// Which part a vertex belongs to: 0 body, 1 beak, 2 eye.
function duckGeometry(){
  const parts=[[10,7,.8,.6,.98,0,-.34,-.04,0],[9,7,.5,.48,.5,0,.42,.36,0],[6,4,.24,.1,.27,0,.35,.86,1],
    [6,4,.3,.26,.36,0,-.02,-.86,0],[5,4,.09,.11,.07,.2,.55,.76,2],[5,4,.09,.11,.07,-.2,.55,.76,2]];
  const list=parts.map(([w,h,a,b,c,x,y,z,facet])=>{
    const g=new T.SphereGeometry(1,w,h);
    if(z<-.5)g.rotateX(.7);
    g.scale(a,b,c).translate(x,y,z).computeVertexNormals();
    g.setAttribute('facet',new T.Float32BufferAttribute(new Array(g.attributes.position.count).fill(facet),1));
    return g;
  });
  const g=mergeGeometries(list);
  for(const a of list)a.dispose();
  return g;
}
// A squeeze along `params.yzw`, as long as that vector.
const squeeze=`
  float tight=length(params.yzw);
  if(tight>.001){vec3 k=params.yzw/tight;p*=1.+.5*tight;p-=k*dot(p,k)*1.5*tight;}`;

export const glint=`
  float sun=pow(max(0.,dot(key,R)),72.);
  c=tint*(.46+.75*max(0.,light))+vec3(.44,.74,1.)*pow(max(0.,R.y),5.)
    +vec3(.12,.07,.035)*max(0.,-R.y)+sun*2.+fres*.55;
`;

export const looks={
  marble:{geometry:()=>sphere(),shade:glint+`
    if(abs(sin(4.*p.y+2.*p.x*p.z+data.x))<.19)c=mix(c,vec3(1.,.96,.84),.86);
    c+=vec3(1.2*spec);`},
  sweet:{geometry:()=>new T.SphereGeometry(1,8,5),shade:'c=tint*(.6+.5*max(0.,light))+.55*spec+.12*fres;'},
  // Rubber with a swirl of a second colour. No sharp reflections.
  ball:{geometry:()=>sphere(2),vertex:squeeze,shade:`
    float swirl=sin(2.*atan(p.z,p.x)+5.*p.y+data.x);
    vec3 second=mix(vec3(1.,.95,.85),tint.gbr,step(3.2,mod(data.x,6.28)));
    c=mix(tint,second,smoothstep(-.06,.06,swirl-.25))*(.55+.55*max(0.,light)+.16*max(0.,N.y))+.16*fres+.4*spec;`},
  // Vinyl. extra.y is how wet it is and extra.z in what: a floating duck is
  // painted up to the waterline.
  duck:{geometry:duckGeometry,functions:'attribute float facet;',vertex:'extra.x=facet;',shade:`
    vec3 skin=extra.x>1.5?vec3(.015):extra.x>.5?vec3(1.,.27,.01):tint;
    if(extra.y>.02 && p.y<-.72+.5*extra.y+.06*sin(9.*p.x+7.*p.z)){
      vec3 dye=vec3(floor(extra.z/1024.),mod(floor(extra.z/32.),32.),mod(extra.z,32.))/31.;
      skin=dye*dye;
    }
    c=skin*(.6+.5*max(0.,light)+.14*max(0.,N.y))+.5*spec+.1*fres+.12*arc;`},
  coin:{geometry:()=>new T.CylinderGeometry(1,1,2,18),shade:`
    float r=length(p.xz), face=step(.97,abs(p.y)), t=atan(p.x,p.z);
    // A raised rim, a beaded ring and a star.
    float k=abs(mod(t+.6283,1.2566)-.6283), star=.0935/(.6*sin(k)+.265*sin(.6283-k)), raised=smoothstep(.83,.87,r)+1.-smoothstep(star,star+.05,r);
    float edge=face*(smoothstep(.79,.83,r)*(1.-smoothstep(.86,.9,r))+smoothstep(star,star+.03,r)*(1.-smoothstep(star+.05,star+.1,r)));
    vec3 sky=mix(vec3(.3,.15,.02),vec3(1.35,1.02,.55),smoothstep(-.25,.75,R.y+.12*sin(7.*R.x)));
    c=tint*(.3+.5*max(0.,light))+tint*sky*.75+vec3(1.,.9,.6)*spec*1.6;
    c*=mix(1.-.18*step(.5,fract(t*9.)),.86+.2*clamp(raised,0.,1.)-.4*edge,face);`},
};
const packing=new T.Color();
// Five bits a channel fit in one float without rounding on the way across a
// triangle. Square root spends them where the eye does.
export function packed15(hex){
  packing.set(hex);
  const five=v=>Math.round(31*Math.sqrt(clamp(v)));
  return five(packing.r)*1024+five(packing.g)*32+five(packing.b);
}
// Places one loose grain. `pos` holds its middle and may be moved. Returns
// what to draw, and how high it is off the ground for its shade.
const out={q:null,x:0,y:0,z:0,color:0,data:[0,0,0,0,0,0,0],h:0};
export function pose(L,load,i,pos){
  const {spec}=load, k=3*i, life=load.life[i], r=spec.r*life, size=(spec.size??spec.r)*life;
  const vx=load.vel[k], vy=load.vel[k+1], vz=load.vel[k+2], g=surface(L,-pos.z), h=out.h=Math.max(0,pos.y-g.y-r);
  const {data}=out;
  data.fill(0);data[0]=i*1.7;
  out.x=out.y=out.z=size;out.q=null;out.color=load.color[i];
  if(spec.name==='marble')return out;
  const turn=load.turn[i];
  axis.set(Math.sin(i),0,Math.cos(i));
  other.setFromAxisAngle(axis,turn);
  out.q=other;
  if(spec.name==='ball'){
    // It flattens as it meets the step and stretches a little in flight.
    const near=clamp(1-h/(.7*r)), much=.2*clamp(Math.abs(vy)/2.2)*near;
    if(much>.004){
      axis.copy(up).applyQuaternion(rest.copy(other).invert()).multiplyScalar(much);
      data[1]=axis.x;data[2]=axis.y;data[3]=axis.z;
      pos.y-=much*r;
    }
    return out;
  }
  // Tumbling in the air, lying as it should once it is still.
  const loose=clamp(3*Math.hypot(vx,vz)+12*h)*(1-load.sink[i]);
  if(spec.name==='duck'){
    rest.setFromAxisAngle(up,i*2.4+turn*.5);
    pos.y-=load.sink[i]*(.38*r-.0025*Math.sin(turn*9)*clamp(3*load.drift));
    data[5]=load.coat[i];data[6]=load.coat[i]>.02?packed15(load.dye[i]):0;
    other.slerp(rest,1-loose);
    return out;
  }
  out.y=size*spec.flat;
  if(load.lean[i]>0){
    // On its edge, then round and round and down, like any dropped coin.
    const a=load.lean[i]*Math.PI/2, w=load.way[i];
    axis.set(Math.cos(w)*Math.sin(a),Math.cos(a),Math.sin(w)*Math.sin(a));
    rest.setFromAxisAngle(up,turn);
    other.setFromUnitVectors(up,axis).multiply(rest);
    pos.y+=size*Math.sin(a)+out.y*Math.cos(a)-r;
    return out;
  }
  // Coins lie a little askew on one another.
  if(spec.edge)rest.setFromEuler(euler.set(.09*Math.sin(i*2.1),i,.09*Math.cos(i*3.7)));else rest.identity();
  other.slerp(rest,1-loose);
  pos.y-=(r-out.y-(spec.edge?.0009*(i%6):0))*(1-loose);
  return out;
}
const euler=new T.Euler();
