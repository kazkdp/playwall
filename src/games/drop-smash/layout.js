import { Matrix4, Vector3 } from 'three';

export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const stock=['paint-bottle','jug','cola','balloon','marble-jar','melon','egg-carton','mug'];
export const colors=[0xff067d,0x01dfff,0x96fa12,0xffdf00,0xff5900,0x923aff];
export const pits=['bare','nails','balloons','tower'];
export const controls=['slow','leftWave','pit','rinse','rightWave','stairs'];
export const slope=.38, rise=.185, tread=.26, drop=3.56, far=5.55, aim=2.86;
export const railX=.022, railHeight=.41, railStart=.46;
export const railSlope=rise/tread;
export const railY=d=>railHeight-railSlope*d;
export const rackAngle=Math.PI/9;
export const gateZ=.025;

// The origin is the discharge edge. Positive Z is the real plank, -Z the
// courtyard. Pitch the entire rigid diorama about that edge ONCE at entry.
// This keeps stereo and the aspect of the paving intact, without moving
// either camera or tracking the player's head with the fixtures.
export function plan({PW,PH,eye,glassZ,space={}}) {
  const floor=space.floorY??-1.35, h=clamp(eye.y-floor,.84,2.1);
  const half=PW/2, size=Math.min(1,PW/2.12), lane=half/size;
  const y=floor+clamp(h*.65-.115,.47,1.12);
  const origin=new Vector3(0,y,glassZ-.024);
  const front=.258/size, rackScale=clamp(h*.54,.65,.91);
  const angle=clamp(.949-Math.atan2(eye.y-y,Math.max(1.04,eye.z-glassZ)+.024)*.71,.39,.65);
  const dock=new Matrix4().makeScale(size,size,size).setPosition(origin);
  const matrix=new Matrix4().makeRotationX(angle).scale(new Vector3(size,size,size)).setPosition(origin);
  const steps=Array.from({length:16},(_,id)=>({id,near:id*tread,far:(id+1)*tread,y:-.055-id*rise}));
  // The visible paving spans three launch widths. Keep physics, targets
  // and runoff in the same frame as the outside parapet.
  const pitWidth=3*lane, leftPitCenterX=-pitWidth/2, boardWidth=1.35*lane;
  const deck={id:-2,y:-drop,near:0,far};
  const landing={id:-1,y:-.055-16*rise,near:16*tread,far};
  const post=-half-.018;
  const rack=new Matrix4().makeRotationY(rackAngle).scale(new Vector3(rackScale,rackScale,rackScale))
    .setPosition(post,y+.47*rackScale,glassZ+.012);
  const slots=stock.map((type,i)=>new Vector3(i%2?-.158:-.464,.423-.392*(i>>1),.15).applyMatrix4(rack));
  const handles={}, inset=.23, pad=clamp((PW-.28)/12,.027,.053);
  for(let i=0;i<controls.length;i++){
    const x=-half+.061+i*(PW-inset-.061)/5;
    handles[controls[i]]=new Vector3(x,y+.039,glassZ+.234);
  }
  const barX=Math.min(half*.52,half-.216);
  handles.leftBar=new Vector3(-half*.52,y+.046,origin.z+gateZ*size);
  handles.rightBar=new Vector3(barX,y+.046,origin.z+gateZ*size);
  const bottom=y-.01, top=y+clamp(h*.76,.87,1.42);
  return {PW,PH,half,lane,pitWidth,leftPitCenterX,boardWidth,size,origin,glassZ,eye,front,angle,dock,matrix,steps,landing,deck,
    bottom,top,post,rack,rackScale,slots,handles,pad};
}
export function surface(L,x,d) {
  if(d<0 || d>far || x < -L.pitWidth || x>L.lane) return null;
  return x<0 ? L.deck : L.steps[Math.floor(d/tread)]??L.landing;
}
export function project(L,eye,x,y,d) {
  const p=new Vector3(x,y,-d).applyMatrix4(L.matrix);
  const t=(eye.z-L.glassZ)/(eye.z-p.z);
  return {x:eye.x+t*(p.x-eye.x),y:eye.y+t*(p.y-eye.y),t};
}
