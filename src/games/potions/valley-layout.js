// Measurements shared by the runtime, clearance tests and Blender blockout.
// d is distance into the window, always -Z in game space. The reference eye
// sets the composition once on entry. No object follows the player's head.
import { trunkRadius } from './tree-shape.js';

const { max, min, sin, cos, abs } = Math;
export const saturate = x => min(1,max(0,x));
export function smooth(a,b,x) {
  const u=saturate((x-a)/(b-a));
  return u*u*(3-2*u);
}

export function valleyLayout(w,h) {
  const gap=w*.5-trunkRadius(w), axis=(w-gap)*.5;
  const eye=min(1.28,.87+.19*w);
  const spread=d=>1+d/eye;
  const width=d=>gap*spread(d);
  const centre=d=>axis*spread(d);
  const depth=2.68;
  const bearing=Math.atan(axis/eye);
  const scale=min((.332+.038*smooth(1.1,1.85,w))*width(depth)*cos(bearing),h*1.28,1.24);
  const yaw=bearing-.32;
  const floor=-.245*h-.035*depth/eye;
  const water=-.426*h;
  function home(x,y,z) {
    return [-centre(depth)+scale*(x*cos(yaw)+z*sin(yaw)),
      floor+y*scale,-depth+scale*(z*cos(yaw)-x*sin(yaw))];
  }

  function path(d) {
    const t=saturate(d/depth);
    return -centre(d)+width(d)*(.127*sin(t*8+.8)+.025)*smooth(.94,.68,t);
  }
  const spring=d=>centre(d)+width(d)*(.058*sin(3.4*d)+.022);
  const bank=d=>width(d)*(.285+.068*sin(4*d-.5)+.039*sin(8.9*d))*
    smooth(3.51,2.82,d);
  function ground(x,d) {
    const trail=abs(x-path(d))/width(d);
    const undulation=.44*sin(x*5+d*3)+.38*cos(d*7-x*3)+.18*sin(x*18+d*11);
    const meadow=-h*.46+(floor+h*.46)*smooth(.17,2.48,d);
    const verge=smooth(.07,.34,trail);
    const beyond=smooth(3.1,5.3,d);
    let y=meadow+verge*(.045+.075*undulation)*scale +
      beyond*h*(.35+.16*undulation);
    const apron=1-smooth(.48,.78,Math.hypot(x+centre(depth),d-depth)/scale);
    y+=(floor-y)*apron;
    // The pond is cut into the same hillside as the trail. The water plane
    // intersects this bank. The negative distance is also used for shallows.
    const shore=(abs(x-spring(d))-bank(d))/width(d);
    const bed=water+scale*(.095+.033*undulation-.26*smooth(.085,-.16,shore));
    return y+(bed-y)*smooth(.49,.14,shore)*smooth(3.83,3.02,d);
  }

  const lip=3.04, landing=2.42;
  const fallHeight=min(.69*h+scale*.69,1.8);
  const falls=(offset,rise,d)=>[spring(landing)+(d-landing)*axis/eye+offset*scale,
    water+rise*fallHeight,-d];
  const anchors={
    Door:home(0,0,0), Chimney:home(-.29,1.04,-.35),
    Lip:falls(-.054,1,lip), Shelf:falls(.04,.47,2.76), Pool:falls(.04,0,landing),
    WalkFlight:[path(1.5),ground(path(1.5),1.5)+.40*h,-1.5],
    PondFlight:[spring(1.5),water+.40*h,-1.5],
    Fence:[path(.68)-.155*width(.68),ground(path(.68)-.155*width(.68),.68),-.68],
  };
  return {w,h,gap,axis,eye,scale,depth,water,floor,spread,width,centre,home,fallHeight,
    path,spring,bank,ground,lip,landing,falls,anchors};
}

// The bakes share the wall origin and fixed depths. Fit each arch around
// its own centreline and apply the identical mapping to the moving layers.
export function valleyFit(w,h) {
  const wide=w>=1.475;
  const source=wide ? valleyLayout(1.85,1.30) : valleyLayout(1.10,.66);
  const target=valleyLayout(w,h);
  const sy=h/source.h;
  const sx=target.gap/source.gap;
  const inner=(source.w*.5-source.gap);
  const trunk=(w*.5-target.gap)/inner;
  // Limit the distortion of the building on unusually tall or short walls.
  // Keep the threshold seated on the ground and adjust the smoke with it.
  const houseY=min(1.3*sx,1.65*sy,max(.76*sx,sy));
  const shopEye=1.57+.15*smooth(.60,1.10,w);
  function xAt(x,d) {
    const u=x/source.spread(d);
    // Aim the shop down the centre of the left opening at 1.72 m.
    // Shear the whole hill together, preserving countertop width, the
    // near sill and all of the pond. Taper across the hidden trunk.
    const shift=target.axis*d*(1/target.eye-1/shopEye)*saturate(-u/inner);
    if(abs(u)<inner) return u*trunk*target.spread(d)+shift;
    return (Math.sign(x)*target.axis+(u-Math.sign(x)*source.axis)*sx)*target.spread(d)+shift;
  }
  function yAt(y,house) {
    return house ? source.floor*sy+(y-source.floor)*houseY : y*sy;
  }
  const anchors={};
  for(const [name,[x,y,z]] of Object.entries(source.anchors)) {
    anchors[name]=[xAt(x,-z),yAt(y,name==='Chimney'),z];
  }
  return {source,wide,anchors,xAt,yAt,sy,houseY};
}

// Same reference coordinates as the sculpting guides. Keep the perch and
// waterline on their fitted surfaces at every aspect ratio.
export function springPlan({source:s,xAt,yAt,sy}) {
  const at=(d,f,rise=0)=>[xAt(s.spring(d)+f*s.bank(d),d),yAt(s.water+rise,false),-d];
  const depth=1.62;
  const rootDepth=1.12;
  const rootX=s.centre(rootDepth)+.492*s.width(rootDepth);
  const nest=at(depth,.37,.31*s.h);
  const across=(xAt(rootX+.01,rootDepth)-xAt(rootX,rootDepth))*100;
  const scale=s.scale*min(1.4,across,sy**.5);
  const pads=[[.63,.14,.97],[1.24,-.37,1.09],[.91,.46,.92],
    [1.64,-.24,1.16],[1.33,.36,.89],[1.95,.06,1.08]].map(([d,f,k])=>{
    const centre=at(d,f);
    const radius=min(.119*scale*k,.36*(at(d,1)[0]-centre[0]),.36*(centre[0]-at(d,-1)[0]),.088);
    return {centre,radius};
  });
  return {nest,scale,pads,root:[xAt(rootX,rootDepth),nest[1]+.13*s.h*sy,-rootDepth]};
}
