// Wall-local metres. PlayWall's pull ring rests 55 mm in front of the
// socket. The full 24 cm pull, the cord and the approaching hand need room.
const {min,max,sin,cos,hypot,abs,PI}=Math;
const clamp=x=>min(1,max(0,x));
export const gardenStage=level=>clamp((level-1)/9);

export function homeClearance(p,eye,home,reach=0) {
  const dx=p.x-eye.x, dy=p.y-eye.y, dz=p.z-eye.z;
  const x=home.x-eye.x, y=home.y-eye.y, z=home.z-eye.z;
  // The occluder is usually nearer than the ring, so the ray must
  // continue beyond the fragment to the plane of the handle.
  const t=max(0,(x*dx+y*dy+z*dz)/max(.0001,dx*dx+dy*dy+dz*dz));
  const sight=hypot(x-t*dx,y-t*dy,z-t*dz);
  const lane=hypot(p.x-home.x,p.y-home.y,max(0,p.z-.36,-p.z));
  return clamp(min(sight-.139-.21*reach,lane-.16-.17*reach)/.09);
}

// PlayWall reserves nearby hands for Home. Use only the existing SDK grip
// distance to widen the visual gap. No input is passed on to gameplay.
export function updateHomeView(magic,world,toWall,tmp,dt) {
  let reach=0,best=.29;
  const pull=magic.homePull?.value, socket=magic.home.value;
  let following=false;
  for(const side of ['left','right']) {
    const grip=world.player?.gripSpaces?.[side];
    if(!grip || !world.input?.xr?.getPrimaryInputSource?.(side)) continue;
    const d=grip.getWorldPosition(tmp).applyMatrix4(toWall).distanceTo(magic.home.value);
    if(!Number.isFinite(d)) continue;
    reach=max(reach,clamp((.55-d)/.14));
    // Acquire the gap at the socket and follow it continuously. Reaching
    // directly for a neighbouring bottle must not cut a hole in its glass.
    if(pull && d<best && tmp.z>0 && tmp.distanceTo(pull)<.117
        && tmp.distanceTo(magic.left.value)>.095
        && tmp.distanceTo(magic.right.value)>.095) {
      pull.copy(tmp).sub(socket).clampLength(0,.24).add(socket);
      best=d;
      following=true;
    }
  }
  if(!following) pull?.copy(socket);
  magic.homeReach.value=max(reach,magic.homeReach.value*Math.exp(-dt*3));
}

// Evaluate the actual view ray per eye, including the edges of large leaves.
// The CPU fades mobile objects sooner so they disappear as whole silhouettes.
export const HOME_VERTEX=`
  uniform vec3 home;
  varying vec3 toRing, toFragment;
  vec4 gardenProjection(vec4 viewPoint) {
    toRing=(modelViewMatrix*vec4(home,1.)).xyz;
    toFragment=viewPoint.xyz;
    return projectionMatrix*viewPoint;
  }
`;
export const HOME_FRAGMENT=`
  uniform float homeReach;
  varying vec3 toRing, toFragment;
  bool inHomeView() {
    float u=max(0.,dot(toRing,toFragment)/max(.0001,dot(toFragment,toFragment)));
    vec3 d=toRing-u*toFragment;
    float r=.089+.223*homeReach;
    return dot(d,d)<r*r;
  }
`;

export { heartSeat } from './wall-fit.js';

export const STEM_REACH=.128;
export const VINES_PER_SIDE=4;
export const VINE_COUNT=VINES_PER_SIDE*2;

// Four pendants per side carry fruit. Two lighter flowering sprays
// remain for hummingbirds and insects. In a low room the
// inward sweep stays at the sides, well outside the player's head.
export function sideShoots(w,space,side,home,crown,grotto=false) {
  const edge=max(.41,w*.5);
  const bound=space?.scanned ? (side<0 ? -space.x0 : space.x1) : edge+.92;
  const outside=min(bound-(grotto ? .129 : .09),edge+.88);
  const far=space?.scanned ? min(1.97,space.z1-(grotto ? .239 : .18)) : 1.29;
  const top=(space?.ceilY??1.2)-.126;
  const safe=(space?.floorY??-1.4)+2.13;
  const low=max(.10,side>0 ? home.y+.35 : .10);
  const shallow=grotto && space?.scanned && far<.62;
  const near=shallow ? .212 : .14;
  const shoots=[];
  if(far<.35 || outside<.45 || top<(grotto ? low+.058 : .21)) return shoots;
  for(let i=0;i<6;i++) {
    const fork=[.3125,.5,.6875,.421875,.59375,.78125][i];
    const base=crown.getPointAt(fork);
    const arch=(i===2 || i===5) && top>safe+.24 && far>.78;
    let z=far*[.46,.69,.85,.84,.60,.99][i];
    let reach=arch ? (i===2 ? .33 : .085) :
      min(outside,max(grotto ? .50 : .48,edge+[.37,.66,.13,.78,.03,.36][i]));
    if(shallow && !i) z=near;
    const lowEnd=arch ? safe+(grotto ? .213 : .18) : min(top-.06,low);
    const height=lowEnd+max(0,top-lowEnd)*[.065,.46,.29,.13,.77,.55][i];
    let endY=min(top-.044,height+side*.024*sin(i*5+1));
    if(arch && grotto) endY=max(safe+.21,endY);
    // Adjacent drops can coincide when the scan clamps their width.
    // Keep their original sweep and stagger the tips vertically/in depth.
    if(!arch && i>0 && i<VINES_PER_SIDE) {
      const gap=(x,y,d)=>min(...shoots.map(({points})=>{
        const [px,py,pz]=points.at(-1);
        const dz=abs(pz-d);
        return hypot(px-side*x,py-y,grotto && space?.scanned ? max(0,dz-STEM_REACH) : dz);
      }));
      if(gap(reach,endY,z)<.225) {
        let best=-Infinity, bestX=reach, bestY=endY, bestZ=z;
        // A narrow side scan may stack two fruit on the same stem
        // line. Use a second column if there is lateral room for it.
        const columns=[reach];
        if(grotto && space?.scanned) {
          const inner=max(.425,edge-.015,reach-.161);
          if(reach-inner>.078) columns.push(inner);
        }
        for(const x of columns) for(let a=0;a<=6;a++) for(let b=0;b<=8;b++) {
          const y=lowEnd+(top-.05-lowEnd)*a/6;
          const d=near+(far-near)*b/8;
          // Prefer distinct hanging lines. A low tip directly below a
          // high one would put its descending stem through the glass.
          let column=shallow ? .137 : 0;
          if(shallow) for(const {points} of shoots) {
            const [px,,pz]=points.at(-1);
            column=min(column,hypot(px-side*x,max(0,abs(pz-d)-STEM_REACH)));
          }
          const score=min(.225,gap(x,y,d))+2*column-.065*hypot(x-reach,y-endY,d-z);
          if(score>best) { best=score; bestX=x; bestY=y; bestZ=d; }
        }
        // In a shallow scan a safe vertical stagger alone cannot clear
        // the presenting glass. Reuse a free tip via orchard.reserve().
        if(shallow && best<.368) continue;
        reach=bestX;
        endY=bestY;
        z=bestZ;
      }
    }
    const points=[[base.x,base.y,base.z]];
    const phase=1.76*i+side*.49;
    const bend=.055*side*cos(1.76*i);
    const shoulderAt=grotto ? 1.39+.19*sin(phase) : 1.44;
    for(let j=1;j<=24;j++) {
      const t=j/24, a=t*PI*2, u=min(1,t*shoulderAt), k=u*u*(3-2*u);
      const arc=sin(PI*t);
      const shoulder=arch ? min(.17,reach*.28) : .104;
      const x=Math.abs(base.x)+(reach-Math.abs(base.x))*k
        +arc*(shoulder*sin(a*1.24+i)+bend)+.022*sin(3*a)*t;
      const rise=1-(1-t)**3;
      const crest=top-(.039+.038*cos(i+side))*(1-cos(a));
      const knee=grotto ? .53+.09*sin(phase+1) : .54;
      const hang=max(0,(t-knee)/(1-knee));
      const y=base.y+(crest-base.y)*rise+(endY-top)*hang*hang;
      const inRoom=base.z+(z-base.z)*(1-(1-t)**2.1)+.034*sin(a*1.5)*arc
        +(grotto ? .076*arc*cos(phase+.69*a) : 0);
      // Sweep inward only after clearing the head, including the fruit's drop.
      const allow=arch ? .425-.36*clamp((y-safe-.1)/.087) : .425;
      points.push([side*min(outside,max(allow,x)),min(top,max(min(base.y,endY),y)),min(far,inRoom)]);
    }
    if(grotto && i>=VINES_PER_SIDE) {
      // Bend purely ornamental arches above nearby hanging glass.
      // Leave each shared fork, fruit route and its arrival time fixed.
      for(let j=1;j<points.length;j++) {
        const p=points[j];
        for(const fruit of shoots) if(fruit.slot>=0) {
          const [fx,fy,fz]=fruit.points.at(-1);
          const gap=hypot(p[0]-fx,max(0,fz-p[2],p[2]-fz-STEM_REACH));
          if(gap>.19 || p[1]<fy-.34) continue;
          const k=clamp((.19-gap)/.116)*clamp((p[1]-fy+.34)/.12)*clamp(j/4);
          p[1]+=k*k*(3-2*k)*max(0,min(top,fy+.03)-p[1]);
        }
      }
    }
    const begin=i*.105+(side<0?.018:0);
    shoots.push({points,fork,upper:i%2===0,begin,end:begin+.342,
      slot:i<VINES_PER_SIDE ? i*2+Number(side>0) : -1});
  }
  return shoots;
}

// Size a complete organ at its parent before tessellating. Allow the
// projected extent of the cup, rolled blade or tendril in each axis.
// Reserve brush + wind even for leaves pointing along a scan boundary.
export function roomSpread(space,home) {
  if(!space?.scanned) return (_,size)=>size;
  return (p,size,flex,dir)=>{
    const margin=.009+.062*flex;
    const width=Math.min(p.x-space.x0,space.x1-p.x)-margin;
    const head=p.z>.23 && Math.abs(p.x)<.42 ? p.y-space.floorY-2.13-margin : Infinity;
    const lane=hypot(p.x-home.x,p.y-home.y,max(0,p.z-.36))-.145-margin;
    const height=space.ceilY-p.y-margin,depth=space.z1-p.z-margin;
    const span=dir ? min(width/(.51+Math.abs(dir.x)),height/(.52+max(0,dir.y)),
      depth/(.51+max(0,dir.z))) : min(width,height,depth)*.79;
    return max(0,min(size,span,head*.74,lane*.74));
  };
}
