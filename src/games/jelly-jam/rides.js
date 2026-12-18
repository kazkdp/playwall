// Coordinates in the park are measured from the glass. Positive z is the
// player's side. Both the train and the wheel use the flight clock, including
// the compression before takeoff. A moving carriage never snaps to a rider.
export const originY=1.36;
export const trackY=-.34;
export const rides=['Ferris wheel','Jelly Express','Bouncy Castle'];
export const capacity=[6,4,5];
export const total=capacity.reduce((a,b)=>a+b,0);
export const wheel={x:-1.62,y:.66,z:-1.58,r:.73};
export const pads=[
  {x:1.10,y:.41,z:-.72}, {x:1.68,y:.61,z:-.98}, {x:2.28,y:.42,z:-.72},
];
export const castle=[
  [1.19,.99],[2.19,.99],[1.44,.72],[1.94,.72],[1.69,1.12],
];
export const wheelAngle=t=>t*.54;
export const trainX=t=>.96*Math.sin(t*1.26);
export const carX=i=>(i-1.5)*.392;
export const flightTime=[1.12,.83,.62];
export const compress=[.16,.245,.105];
export function seat(ride,i,t) {
  if (ride===0) {
    const angle=wheelAngle(t)+i*Math.PI/3;
    return {x:wheel.x+wheel.r*Math.cos(angle),y:wheel.y+wheel.r*Math.sin(angle),z:wheel.z+.156};
  }
  if (ride===1) return {x:trainX(t)+carX(i),y:.525+trackY,z:-.466};
  const [x,y]=castle[i];
  return {x,y,z:-1.504};
}

export function nearestOpen(ride,row,t,aim) {
  let distance=Infinity, slot=-1;
  for(let i=0;i<row.length;i++) {
    if (row[i]) continue;
    const p=seat(ride,i,t);
    const d=ride===0 ? Math.hypot(p.x-aim,p.y-1.26) : Math.abs(p.x-aim);
    if (d<distance) { distance=d; slot=i; }
  }
  return slot;
}

// Solve a parabola through both contact points, using the chosen apex.
// Horizontal and depth velocities are constant between bumper impacts.
export function arc(a,b,apex,u) {
  const top=Math.max(a.y,b.y,apex);
  const up=Math.sqrt(top-a.y),down=Math.sqrt(top-b.y);
  return {x:a.x+(b.x-a.x)*u,y:top-(up-(up+down)*u)**2,z:a.z+(b.z-a.z)*u};
}

export const perch=[1.132,1.365,.985];
export function launcher(i,giant,z) {
  return {x:i-1,y:perch[i]+(giant?.066:0)-originY,z};
}
// The two side bumpers pop out just in front of the glass for a bank.
// Unlike a miss, a bank still takes the passenger all the way to a ride.
export function bankPoint(i,cursor) {
  return {x:i-1+Math.sign(cursor)*.65,y:.22,z:.15};
}
export function trajectory(s,start,u) {
  if (s.retry) {
    const v=4*u*(1-u);
    return {x:start.x+.34*v*Math.sign(s.cursor), y:start.y+.79*v, z:start.z*(1-.92*v)};
  }
  const from=s.from??{...start,y:start.y-.1};
  if(s.bank && s.last!==2) {
    const pad=bankPoint(s.last,s.cursor);
    return u<.41 ? arc(from,pad,.57,u/.41) :
      arc(pad,s.end,Math.max(.86,s.end.y+.08),(u-.41)/.59);
  }
  const apex=s.from ? Math.max(from.y,s.end.y)+.316 :
    [Math.max(1.09,s.end.y+.059),.925,.839][s.last];
  return arc(from,s.end,apex,u);
}
