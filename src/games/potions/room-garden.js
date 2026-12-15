// Wall-local metres. PlayWall's pull ring rests 55 mm in front of the
// socket. The full 24 cm pull, the cord and the approaching hand need room.
const {min,max,sin,cos,hypot,PI}=Math;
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
  let reach=0;
  for(const side of ['left','right']) {
    const grip=world.player?.gripSpaces?.[side];
    if(!grip || !world.input?.xr?.getPrimaryInputSource?.(side)) continue;
    const d=grip.getWorldPosition(tmp).applyMatrix4(toWall).distanceTo(magic.home.value);
    if(Number.isFinite(d)) reach=max(reach,clamp((.55-d)/.14));
  }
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

// Each shoot joins an existing stem ring. It unfurls in a different band
// of the real room, then turns back on itself like a young fern.
export function sideShoots(w,space,side,home,crown,sill) {
  const edge=max(.41,w*.5);
  const wall=space?.scanned ? (side<0 ? -space.x0 : space.x1) : edge+.84;
  const outside=min(wall-.10,edge+.85);
  if(outside<.46) return [];
  const inside=min(outside-.025,max(.44,edge+.055));
  const far=space?.scanned ? min(1.86,space.z1-.22) : 1.14;
  const top=(space?.ceilY ?? 1.2)-.135, floor=(space?.floorY ?? -1.4)+.17;
  const shoots=[];
  for(let i=0;i<6;i++) {
    const upper=i%2===0, row=Math.floor(i/2);
    const low=upper ? max(.16,side>0 ? home.y+.245 : .16) : floor;
    const high=upper ? top : min(-.16,side>0 ? home.y-.245 : -.16);
    if(high-low<.045) continue;
    const fork=[.3125,.5,.6875][row];
    const base=(upper?crown:sill).getPointAt(fork);
    const end=far*[.64,.72,.93,.84,1,.98][i];
    if(end-base.z<.22) continue;
    const points=[[base.x,base.y,base.z]];
    const band=[.27,.69,.77,.23,.48,.47][i];
    const y=low+(high-low)*(band+side*.048*cos(i*2.3));
    const phase=side*.52+i*1.79;
    const span=outside-inside;
    for(let n=1;n<=18;n++) {
      const t=n/18, a=phase+2*PI*t*(1.08+.14*row);
      const curl=max(0,(t-.66)/.34), turn=2*PI*curl;
      const x=inside+span*(.46+.28*sin(a)+.13*sin(turn));
      const rise=y+min(.108,(high-low)*.16)*cos(a)+.073*sin(turn);
      const blend=1-(1-t)**4;
      points.push([base.x+(side*x-base.x)*blend,
        base.y+(min(high,max(low,rise))-base.y)*blend,
        base.z+(end-base.z)*t-.085*curl*(1-cos(turn))]);
    }
    const begin=i*.098+(side<0 ? .024 : 0);
    shoots.push({points,fork,upper,begin,end:begin+.354});
  }
  return shoots;
}
