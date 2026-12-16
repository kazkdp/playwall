// Front of the window. Carry the trunk past the top edge and the feet
// sideways into the roots. All sprigs grow from points on the wood.
import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { trunkRadius } from './tree-shape.js';

const {sin,cos,PI,min,max,abs}=Math, tau=2*PI;
const green=[0x397442,0x337253,0x4e873f,0x7ca73c,0x63963e,0x33704b];

export function treeGarden(w,h,home,space,xyz,uv,index,tint,grotto=false) {
  const scale=min(1.3,w/1.1,h/.66);
  const r=trunkRadius(w), half=w/2, top=h*.48;
  const lift=max(0,min(.24*scale,(space?.ceilY??1.2)-top-.123));
  const colour=new Color(), sockets=[];
  const floor=grotto ? (space?.floorY??-1.4) : -Infinity;
  const headroom=max(.001,(space?.ceilY??1.2)-top-.026);
  const west=space?.scanned ? max(.001,-space.x0-half-.02) : Infinity;
  const east=space?.scanned ? max(.001,space.x1-half-.02) : Infinity;
  // Bend the whole sprig into a tight scan. This keeps every point at a
  // shared joint together, including leaves at the ends of the crown.
  function fit(value,edge,room) {
    if(value<=edge || !Number.isFinite(room)) return value;
    const d=value-edge;
    return edge+d/(1+(d/room)**4)**.25;
  }
  let serial=0;
  function point(p,u,v,hex,k) {
    const x=p.x<0 ? -fit(-p.x,half,west) : fit(p.x,half,east);
    const low=grotto && p.y<-.45*h;
    xyz.push(x,max(floor,fit(p.y,top,headroom)),min(low?.219:.087,p.z));
    uv.push(u,v);
    colour.setHex(hex).multiplyScalar(k);
    tint.push(colour.r,colour.g,colour.b);
  }
  function grid(cols,rows,write) {
    const offset=xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      write(i/cols,j/rows);
      if(!i || !j) continue;
      const n=offset+j*(cols+1);
      index.push(n+i-cols-2,n+i-cols-1,n+i,n+i-cols-2,n+i,n+i-1);
    }
  }
  // UV.y is nonnegative for wood, -1..-2 on foliage and -3 on petals.
  // The cross section flattens against the wall, but keeps its ridges.
  function limb(knots,width,seed,twig=false) {
    const path=new CatmullRomCurve3(knots);
    const steps=twig?5:36, sides=twig?4:12;
    const length=path.getLength(), normal=new Vector3();
    const centre=new Vector3(),p=new Vector3();
    grid(sides,steps,(u,t)=>{
      if(!u) {
        path.getPointAt(t,centre);
        const d=path.getTangentAt(t);
        normal.set(-d.y,d.x,0).normalize();
      }
      const a=u*tau, bend=1.5*sin(4*t+seed)+2*t;
      const ridge=.65*cos(5*a+bend)+.35*sin(8*a-1.7*bend);
      const foot=knots[0].z<0 ? min(1,t*5) : min(1,.11+t*10);
      const taper=twig ? 1-.72*t : foot*(1-t)**.69*(1+.09*sin(19*t+seed)+.14*ridge);
      const radius=width*taper;
      p.copy(centre).addScaledVector(normal,cos(a)*radius);
      p.z+=min(width,.035)*taper*sin(a);
      if(twig) point(p,0,-3,0x65853a,.4+.35*sin(a)+.2*t);
      else point(p,t*length*1.72+seed,.5+.37*cos(a)+.031*bend,
        0xffddba,(.48+.36*sin(a)+.17*ridge+.05*cos(a))*(.63+.37*sin(PI*t)));
    });
    return path;
  }
  // Folded oval, heart and narrow leaves. Both sides are shaded and
  // the tip turns independently of the rib, so a lean reveals real depth.
  function blade(base,angle,length,id,fine=false) {
    const dir=new Vector3(sin(angle),cos(angle),.12+.24*sin(id*1.67)).normalize();
    const cross=new Vector3(dir.y,-dir.x,0).normalize().applyAxisAngle(dir,.79*sin(id*4.37));
    const shade=green[id%green.length],p=new Vector3();
    grid(fine || length<.041 ? 2 : 4,fine?4:6,(u,t)=>{
      const s=u*2-1, k=sin(PI*t);
      const radius=(fine?.211:.374)*k**.79*(1+.19*sin(t*tau)+.07*s*sin(id));
      const lobe=!fine && id%3===0 ? .158*abs(s)*sin(PI*min(1,3*t)) : 0;
      p.copy(base).addScaledVector(dir,length*(t-lobe))
        .addScaledVector(cross,length*(radius*s+.085*k*sin(id)));
      p.y-=length*.19*t*t;
      p.z+=length*k*(.17-.12*abs(s))+.004*t;
      point(p,s,-1-t,shade,(.28+.68*t+.25*k)*(.94+.18*s*sin(id)));
    });
  }
  function primrose(base,size,id) {
    const violet=id%3===1;
    const hex=violet ? 0xaa86fa : id%3 ? 0xec4589 : 0xffc457;
    const tilt=.6*sin(id*7),p=new Vector3();
    for(let i=0;i<5;i++) {
      const a=i*tau/5+id;
      grid(2,4,(u,t)=>{
        const width=(u-.5)*1.11*sin(PI*t)**.57;
        const x=t*cos(a)+width*sin(a),y=t*sin(a)-width*cos(a);
        p.set(x*cos(tilt),y,x*sin(tilt)+.34*t*t-.22*width*width+.36)
          .multiplyScalar(size).add(base);
        point(p,0,-3,hex,(.38+.65*t+.33*(u===.5))*(.92+.16*cos(a)));
      });
    }
    grid(6,2,(u,t)=>{
      p.set(.29*cos(tau*u)*(1-t),.29*sin(tau*u)*(1-t),.61*t).multiplyScalar(size).add(base);
      point(p,0,-3,0xffca3a,.66+.72*t);
    });
  }
  function spray(base,angle,size,blooms=0,depth=.014) {
    if(base.distanceTo(home)<.165+size*.43) return;
    const id=++serial*17;
    sockets.push({x:base.x,y:base.y,size});
    const branch=limb([base,base.clone().add(new Vector3(size*.35*sin(angle+.47),size*.36*cos(angle+.47),depth)),
      base.clone().add(new Vector3(size*.71*sin(angle),size*.71*cos(angle),depth+.008))],.0034*scale,id,true);
    for(let i=1;i<=5;i++) {
      const joint=branch.getPointAt(i/5);
      blade(joint,angle+(i%2?1:-1)*(1.48-.17*i+.29*sin(id+i)),
        size*(.5+.102*cos(id+2*i)-i*.03),id+i,i%3===1);
      if(i===2 || i===4) blade(joint,angle+1.49,size*.34,id+11+i,true);
      if(i>5-blooms) primrose(joint,size*(i===5?.222:.174),id+Math.floor(id/51));
    }
  }
  for(const side of [-1,1]) {
    const left=side<0, seed=left?2:7;
    const at=(x,y,z)=>new Vector3(side*x,y,z);
    const fork=limb(grotto ? [
      at(.12*r,h*(left?.04:.10),-.108),at(.46*r,h*(left?.19:.27),.003),
      at(.67*r,h*.35,.036),at(.93*r,top,.057),
      at(.238*w,top+(left?.69:.47)*lift,.051),
      at(.322*w,top+(left?.74:.64)*lift,.034),
      at(.395*w,top+(left?.96:.75)*lift,.01),
    ] : [at(.34*r,h*.065,-.151),at(.54*r,h*.20,-.081),at(.71*r,h*.327,.004),
      at(r*.91,top-.024*scale,.037),at(r*1.14,top+.46*lift,.027),
      at(.294*w,top+(left?.57:.71)*lift,.025),
      at(.367*w,top+(left?.79:.62)*lift,.016),at(.442*w,top+(left?.87:.94)*lift,.018)],
      grotto ? min(.154*scale,.62*r) : min(.088*scale,.32*r),seed);
    const arm=limb([fork.getPointAt(.55),at(.224*w,top+.035*scale,.03),
      at(.316*w,top-.009*scale,.039),at(.41*w,top+.024*scale,.03),
      at(.487*w,top-.055*scale,.027)],.039*scale,seed+1);
    const spur=limb([fork.getPointAt(.62),at(.232*w,top+.68*lift,.029),
      at((left?.149:.177)*w,top+.87*lift,.018),
      at(.114*w,top+.79*lift,.02)],.027*scale,seed+2);
    const root=limb([at(.31*r,-.16*h,-.15),at(.55*r,-.265*h,-.083),at(r*.82,-.36*h,.014),
      at(r,-.438*h,.038),at(r+.16*(half-r),-.482*h,.028),
      at(.396*w,-.478*h,.031),at(.462*w,-.439*h,.039),at(.489*w,-.32*h,.01)],
      min(.074*scale,.27*r),seed+3);
    function leafAt(path,t,angle,size,blooms=0) {
      const p=path.getPointAt(t);
      spray(p,angle*side,size*scale,blooms,.014+.017*scale);
    }
    if(grotto && lift>.061) {
      const leader=limb([at(.21*r,.29*h,-.11),at(.24*r,.43*h,-.031),
        at(.39*r,top+.11*lift,.019),at((left?.37:.57)*r,top+.53*lift,.023),
        at((left?.09:.84)*r,top+(left?.91:1.12)*lift,.016)],.068*scale,seed+17);
      for(let j=0;j<6;j++) leafAt(leader,.56+.085*j,j%2?.76:-.64,.122,j===2?1:0);
    }
    if(lift>.061) {
      const split=limb([fork.getPointAt(.74),at(.296*w,top+.76*lift,.023),
        at((left?.319:.29)*w,top+.92*lift,.041),at((left?.36:.262)*w,top+lift,.024)],
        .024*scale,seed+4);
      leafAt(split,.57,-.83,.119);
      leafAt(split,.96,.52,.128,2);
      leafAt(split,.8,1.92,.122);
      for(let j=0;j<8;j++) leafAt(fork,.57+.061*j,j%2?.82:-.48,.139+.024*sin(j+side),j===4?2:0);
      leafAt(fork,.97,1.46,.131,2);
      leafAt(fork,.88,2.19,.139);
      leafAt(fork,.78,-2.18,.111);
      leafAt(spur,.56,1.73,.143,2);
      leafAt(spur,.74,-.99,.097);
      leafAt(spur,.97,-.51,.076,1);
    }
    for(const [t,a,size,n] of [[.15,-.37,.096,0],[.32,2.74,.12,2],[.4,.86,.113,0],
      [.61,1.2,.1,0],[.81,.45,.122,2],[.92,1.33,.122,0],[1,2.54,.11,1]]) {
      leafAt(arm,t,a,size,n);
    }
    for(let j=0;j<7;j++) leafAt(root,.43+.094*j,sin(j*5+side)*1.31,.089+.019*cos(j+side),j%3===1?2:0);
    if(grotto) {
      for(let j=0;j<5;j++) {
        const y=floor+(.46+.055*j)*(h*-.44-floor);
        spray(at(w*(.255+.023*j),y,.132),side*(.45+.29*j),.136*scale,j===1?1:0);
      }
    }
    for(const y of [-.34,-.21,.19,.31,.39]) {
      spray(at((grotto?.458:.495)*w,y*h,grotto?.052:.015),side*(y<0?.57:2.81),scale*(.087+.02*sin(y*36+side)),y===.31?2:0,.044);
    }
  }
  return sockets;
}
