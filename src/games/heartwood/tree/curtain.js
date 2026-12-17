// The crown turns over the sides of the room, then back behind the player.
// Offshoots inherit a real ring on the supporting wood. All distances are
// in wall metres, including the clearance for a fully unfurled blade.
import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { placeTree } from './shape.js';
import { crownDistance } from '../crown.js';

const {abs,cos,hypot,max,min,PI,sin}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
export const LOWEST=1.15;
const viewAngle=40*PI/180;
const tipTint=new Color(0xbac549);
const leaves=[0x26765a,0x608e37,0x3b8846,0x649c36,0x338559,0x95ac39];

export function roomCanopy(crown,space,eye,home,fruitDistance) {
  const floor=space?.floorY??-1.4, high=(space?.ceilY??floor+2.6)-.14;
  const left=space?.x0??-3,right=space?.x1??3,far=space?.z1??3.5;
  const x=eye?.x??0,z=min(1.6,max(.9,eye?.z??1.2));
  const {base}=placeTree(space);
  const facing=Math.atan2(base.x-x,base.z-z);
  const branches=[],trails=[],blades=[];
  // Signed clearance from the view cone, the floor and the full reach
  // of a pendant. Behind the player the cone ends at their position.
  function clearance(p) {
    const dx=p.x-x,dz=p.z-z,r=hypot(dx,dz);
    const angle=Math.atan2(dx,dz)-facing;
    const off=abs(Math.atan2(sin(angle),cos(angle)));
    return min(r*sin(min(.5*PI,off-viewAngle)),r-.62,
      p.x-left,right-p.x,p.z,far-p.z,high+.14-p.y,p.y-floor-LOWEST,
      fruitDistance(p)-.10,hypot(p.x-home.x,p.y-home.y,max(0,p.z-.36))-.33);
  }
  // A stem is solid before any daughter opens. Reuse the same flex and
  // arc length as its parent, including when the room compresses one side.
  function child(parent,ring,points,kind,radius,rings,finish,flex,seed) {
    const fork=ring/parent.rings,origin=parent.curve.getPointAt(fork);
    const start=parent.start(fork)+.036, initial=parent.flex(fork);
    const curve=new CatmullRomCurve3([origin,...points]);
    return {curve,kind,radius,rings,parent,fork,side:parent.side,seed,count:0,
      start:t=>mix(start,finish,t),flex:t=>mix(initial,flex,t)};
  }

  function foliage(stem) {
    const {rings,side,seed,curve}=stem;
    for(let i=2;i<=rings;i++) {
      const t=i/rings, joint=curve.getPointAt(t), flex=stem.flex(t);
      const id=seed+13*i,phase=seed+i*2.39;
      // Shorten a whole whorl, including its curled tip and the gust
      // envelope. The tip leaves are still pale and partly furled.
      const room=(clearance(joint)-.075)/1.12;
      const n=i===rings?3:i%4===1?1:2;
      const young=t*t*t;
      for(let j=0;j<n;j++) {
        const a=phase+j*2*PI/n+.26*sin(id+j);
        const length=min(room,(.163-.066*young)*(.86+.19*sin(id*1.7+j)+.09*cos(seed)));
        if(length<.042) continue;
        const axis=new Vector3(cos(a),-.48-.52*young+.35*sin(id+j*3.7),sin(a)).normalize();
        // Alternating leaves turn to catch light on both sides of the stem.
        const across=new Vector3(-axis.z,0,axis.x).normalize().applyAxisAngle(axis,.71*sin(3*a));
        const tint=new Color(leaves[(id+j)%leaves.length]);
        tint.lerp(tipTint,young*.65).multiplyScalar(.89+.19*sin(phase));
        const start=stem.start(t)+.019+.006*j;
        blades.push({joint,axis:axis.multiplyScalar(length),across:across.multiplyScalar(length),
          tint,start,flex,phase:a,side,metres:crownDistance(stem,t)});
      }
    }
  }
  function trail(parent,ring,seed,reach,turn) {
    const t=ring/parent.rings,top=parent.curve.getPointAt(t);
    if(clearance(top)<.106 || parent.start(t)>.831) return;
    const length=min(1.46,top.y-floor-LOWEST-.18)*reach;
    if(length<.23) return;
    const a=seed*2.39, side=parent.side;
    const knots=[];
    // The shoot reaches sideways, hangs under its weight and curls back
    // at the tip. Prune the whole shoot if even a bend crosses a vial.
    for(let i=1;i<=6;i++) {
      const u=i/6;
      const bend=turn*sin(u*2.2)+.047*sin(u*6.28);
      const wobble=.049*(sin(u*7.3+a)-sin(a));
      knots.push(new Vector3(top.x+side*(bend*cos(a)+wobble*sin(a)),
        top.y-length*u*(.79+.21*u),top.z+bend*sin(a)-wobble*cos(a)));
    }
    const rings=max(6,Math.ceil(length/.076));
    const finish=min(.915,parent.start(t)+.156+.12*reach);
    const stem=child(parent,ring,knots,'trail',.0058,rings,finish,.95,seed);
    if(stem.curve.getSpacedPoints(2*rings).some(p=>clearance(p)<.1)) return;
    trails.push(stem);
    foliage(stem);
  }

  for(const side of [-1,1]) {
    const width=min(side<0?-left:right,1.98+side*.09)-.24;
    const depth=min(far-.24,z+1.59+.12*side);
    if(width<.47 || depth<.55) continue;
    const leader=crown.find(s=>s.side===side && s.kind==='arm');
    // In a low room wait for the wider sweep along the wall. A short
    // return along one wall is better than crossing the approach.
    const support=leader??crown.find(s=>s.side===side && s.kind==='sweep');
    if(!support) continue;
    const ring=leader ? (side<0?21:23) : 23;
    const anchor=support.curve.getPointAt(ring/support.rings);
    if(anchor.z>depth-.21) continue;
    const outer=width*(side<0?.94:.99);
    const back=depth-z>.67 && high>floor+2.33;
    const end=back ? min(.17,outer*.32) : outer*.83;
    const point=(x,drop,f)=>new Vector3(side*x,high-drop,mix(anchor.z,depth,f));
    const knots=[
      point(mix(side*anchor.x,outer,.43),.012,.076),
      point(outer*.92,.074+.026*side,.21),
      point(outer,.017,.43),
      point(outer*.93,.09,.69),
      point(mix(outer,end,.34),.021,.92),
      point(end,.056,.99),
    ];
    const arch=child(support,ring,knots,'arch',.013,64,.805+.014*side,.54,side<0?120:216);
    function safe(p) {
      return min(p.x-left,right-p.x,far-p.z,high+.14-p.y,fruitDistance(p)-.057)>.086
        && (p.z<.23 || p.y>floor+2.21 || (abs(p.x)>.61 && hypot(p.x-x,p.z-z)>.8));
    }
    if(!arch.curve.getSpacedPoints(128).every(safe)) continue;
    branches.push(arch);
    // Uneven groups leave windows between the larger falls. A smaller
    // fork carries a second layer at a different depth under each arch.
    for(let i=0;i<7;i++) {
      const seed=arch.seed+23*i;
      const joint=[17,22,32,37,46,52,61][i]+(side<0?0:2);
      const t=joint/arch.rings;
      const p=arch.curve.getPointAt(t);
      const long=(i+(side>0?1:0))%3;
      trail(arch,joint,seed,long?.84+.15*cos(seed):.42,.065);
      trail(arch,joint+1,seed+3,long?.39:.77,-.18);
      if(i%2===0 || p.y<floor+2.29) continue;
      const theta=side*(.64+i*1.39);
      const dx=-side*.36*abs(cos(theta)),dz=.31*sin(theta);
      const fork=child(arch,joint,[p.clone().add(new Vector3(dx*.48,.027,dz*.28)),
        p.clone().add(new Vector3(dx,-.038,dz))],'sprig',.006,9,arch.start(t)+.133,.74,seed+7);
      if(!fork.curve.getSpacedPoints(18).every(safe)) continue;
      branches.push(fork);
      trail(fork,8,seed+8,.52+.19*sin(seed),.053);
    }
  }
  return {branches,trails,blades:blades.sort((a,b)=>a.start-b.start)};
}
