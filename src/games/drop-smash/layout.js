import { Matrix4, Vector3 } from 'three';

export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const stock=['paint-bottle','jug','cola','balloon','marble-jar','melon','egg-carton','mug'];
export const colors=[0xff067d,0x01dfff,0x96fa12,0xffdf00,0xff5900,0x923aff];
export const pits=['bare','nails','balloons','tower'];
export const controls=['leftWave','pit','rinse','rightWave','stairs'];
export const slope=.38, rise=.185, tread=.26, drop=3.56, far=6.05, aim=2.86;
export const wall=.025, railHeight=.54, railStart=.46;
export const railSlope=rise/tread;
export const railY=d=>railHeight-railSlope*d;
export const rackAngle=Math.PI/9;
export const gateZ=.025;

// Edges describe the deck and gates. Inner faces are shared by every
// collision solver, spill mask and shadow. The divider straddles split.
function section(left,right){
  const min=left+wall,max=right-wall;
  return {left,right,width:right-left,mid:(left+right)/2,min,max};
}
export const sectionAt=(L,x)=>x<L.split?L.pit:L.stairs;

// The origin is the discharge edge. Positive Z is the real plank, -Z the
// courtyard. Fix the stereo presentation once at entry.
export function plan({PW,PH,eye,glassZ,space={}}) {
  const floor=space.floorY??-1.35, h=clamp(eye.y-floor,.84,2.1);
  const half=PW/2, size=Math.min(1,PW/2.32), edge=half/size;
  const y=floor+clamp(h*.65-.115,.47,1.12);
  const origin=new Vector3(0,y,glassZ-.024);
  const front=.258/size, rackScale=clamp(h*.49,.65,.81);
  const angle=clamp(.949-Math.atan2(eye.y-y,Math.max(1.04,eye.z-glassZ)+.024)*.71,.39,.65);
  const dock=new Matrix4().makeScale(size,size,size).setPosition(origin);
  // Offset the vanishing point toward the pit. This keeps both drop
  // paths visible over the raised divider while leaving the sill fixed.
  const skew=.17*half;
  const matrix=new Matrix4().makeShear(0,0,0,0,skew,0).multiply(
    new Matrix4().makeRotationX(angle)).scale(new Vector3(size,size,size)).setPosition(origin);
  const steps=Array.from({length:16},(_,id)=>({id,near:id*tread,far:(id+1)*tread,y:-.055-id*rise}));
  const split=-edge+2*edge*.43;
  const pit=section(-edge,split), stairs=section(split,edge);
  const rails=[stairs.min+.019,stairs.max-.019];
  const boardWidth=pit.max-pit.min;
  const rearTop=-clamp(1.55+(angle-.54)*8,1.48,2.34);
  const deck={id:-2,y:-drop,near:0,far};
  const landing={id:-1,y:-.055-16*rise,near:16*tread,grass:far-1.28,far};
  const post=-half-.018;
  const rack=new Matrix4().makeRotationY(rackAngle).scale(new Vector3(rackScale,rackScale,rackScale))
    .setPosition(post,y+.83*rackScale,glassZ+.012);
  const slots=stock.map((type,i)=>new Vector3(i%2?-.158:-.464,.423-.392*(i>>1),.15).applyMatrix4(rack));
  const handles={}, pad=clamp((PW-.24)/12,.028,.052);
  // Include the bezel in the clearance. On very narrow walls shift the
  // entire bank to the left to preserve finger spacing.
  const rightmost=half-.184-1.15*pad;
  const pitch=Math.max(rightmost/2,pad*2.65);
  for(let i=0;i<controls.length;i++){
    handles[controls[i]]=new Vector3(rightmost-(4-i)*pitch,y+.039,glassZ+.262);
  }
  handles.leftBar=new Vector3(pit.mid*size,y+.046,origin.z+gateZ*size);
  handles.rightBar=new Vector3(Math.min(stairs.mid*size,half-.216),y+.046,origin.z+gateZ*size);
  const bottom=y-.01, top=y+clamp(h*.76,.87,1.42);
  return {PW,PH,half,skew,edge,split,pit,stairs,rails,boardWidth,rearTop,size,origin,glassZ,eye,front,angle,dock,matrix,steps,landing,deck,
    bottom,top,post,rack,rackScale,slots,handles,pad};
}
// Clip the stretched silhouette as well as the particle centre.
// Use the original launch X throughout a ballistic flight.
export function containmentGLSL(L){
  return `
    vec3 contain(vec3 p,float sourceX){
      vec2 bounds=sourceX<${L.split.toFixed(7)}
        ?vec2(${L.pit.min.toFixed(7)},${L.pit.max.toFixed(7)})
        :vec2(${L.stairs.min.toFixed(7)},${L.stairs.max.toFixed(7)});
      p.x=clamp(p.x,bounds.x,bounds.y);
      p.z=clamp(p.z,-${far.toFixed(5)},0.);
      return p;
    }`;
}
export function surface(L,x,d) {
  if(d<0 || d>far || x < -L.edge || x>L.edge) return null;
  return x<L.split ? L.deck : L.steps[Math.floor(d/tread)]??L.landing;
}
export function project(L,eye,x,y,d) {
  const p=new Vector3(x,y,-d).applyMatrix4(L.matrix);
  const t=(eye.z-L.glassZ)/(eye.z-p.z);
  return {x:eye.x+t*(p.x-eye.x),y:eye.y+t*(p.y-eye.y),t};
}
