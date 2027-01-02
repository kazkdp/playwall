import { InstancedMesh,Object3D } from 'three';
import { Clay,TAU,group } from './craft.js';
import { BARK,CAP,SEED,finish } from './joinery.js';
import { blade } from './parts.js';
import { V,clamp,ease } from './layout.js';
import { react } from './reactions.js';
import { beside,busy,float,ground,hang,onBridge,turnTo } from './trouble.js';

// Leaves come down, everybody looks up, and an acorn as big as a boulder lands
// behind them and rolls. They run for it, and whoever is too slow goes flying.
// A hand in its way stops it, then it topples off the side. It can also be
// picked up and dropped on the real floor, where it bounces.
const COUNT=3,SIZE=[1,.82,1.14],R=.044,PULL=4.6,CAUGHT=2;
const at=V(),next=V();
const loose=['drop','roll','stop','fall'];
function another(s,t){
  const l=s.layout;
  t.size=SIZE[t.count%3];t.r=R*t.size;t.seen=0;t.rest=0;t.caught=0;t.trips=0;t.turn=0;t.tilt=0;t.speed=.05;t.left=0;
  t.z=l.sill+l.span*.24;t.p=V(l.x-t.dir*.24,l.y+.95,t.z);t.vel=V();t.spin=V(1,0,0);t.nut={held:0,recover:false};
  turnTo(t,'warn');s.emit('rustle',t.p);
}
export const acorn={
  claim(s,t,h){
    if(!loose.includes(t.mode)||t.left||h.held||h.passenger||!beside(h,t.p,t.r+.032))return;
    h.held=t.nut;t.nut.held=h.bit;h.press=false;t.offset=t.p.clone().sub(h.contact).clampLength(0,.035);
    h.buzz?.(.35,45);turnTo(t,'held');
  },
  step(s,t,dt){
    const l=s.layout,m=t.mode;
    if(m==='wait'){
      if(!busy(s))return;
      t.count=0;another(s,t);return;
    }
    t.watch=m==='warn'||m==='drop'||m==='roll'?t.p:null;
    // Nobody walks up behind it. The ones in front stop and look up.
    for(const a of s.folk)a.hold=false;
    if(m==='warn'||m==='drop'||m==='roll'||m==='stop')for(const a of onBridge(s,-.1)){
      const ahead=a.p.z-t.z;
      if(ahead<0&&(m==='roll'||ahead>-t.r-.07))a.hold=true;
      else if(ahead>.1&&ahead<.6&&m!=='roll'&&t.time>.5&&a.gag!=='freeze')react(a,'freeze',s.clock,m==='warn'?1.7:.5,.05*(a.id%4));
    }
    if(m==='warn'){t.p.x=l.x-t.dir*.24*(1-ease(t.time/1.5));if(t.time>1.5)turnTo(t,'drop');return}
    if(m==='rest'){
      // The next one waits until there is somebody to chase.
      if(t.time<.6)return;
      if(t.count>=COUNT-1||t.time>16)turnTo(t,'done');
      else if(onBridge(s,0).filter(a=>a.p.z>l.sill+l.span*.30).length>1){t.count++;another(s,t)}
      return;
    }
    if(m==='held'){
      const h=s.palms.find(h=>h.bit===t.nut.held);
      if(h&&h.grip&&h.lost<=.14&&h.held===t.nut){
        if(h.seen){
          next.copy(h.contact).add(t.offset);at.subVectors(next,t.p).divideScalar(Math.max(dt,.008));
          t.vel.lerp(at,1-Math.exp(-dt*14));t.p.lerp(next,1-Math.exp(-dt*30));
        }
        return;
      }
      if(h?.held===t.nut)h.held=null;
      t.nut.held=0;t.vel.clampLength(0,.45);turnTo(t,'fall');
      for(const a of onBridge(s,0))a.cheerAt=s.clock+.15+.08*(a.id%6);
      return;
    }
    if(m==='drop'||m==='fall'){
      t.vel.y-=PULL*dt;t.p.addScaledVector(t.vel,dt);
      const over=Math.abs(t.p.x-l.x)<.085&&ground(s,t.p.z,at)&&t.p.y<at.y+t.r&&t.p.y>at.y-.03&&t.vel.y<0;
      if(over){
        t.p.y=at.y+t.r;s.emit('land',t.p,'brown');
        for(const a of onBridge(s,-.05))if(Math.abs(a.p.z-t.p.z)<.5)a.squash=Math.max(a.squash,.5);
        if(m==='drop'&&Math.abs(t.vel.y)<.9){t.z=t.p.z;turnTo(t,'roll');s.emit('bop',t.p,'brown');return}
        t.vel.y*=-.36;if(m==='fall')t.vel.x=-t.dir*.3;
      }
      if(t.p.y<l.floor+t.r){
        t.p.y=l.floor+t.r;t.left++;
        if(t.vel.y<-.25){s.emit('land',t.p,'brown');t.vel.y*=-.46}else t.vel.y=0;
        t.vel.x*=.8;t.vel.z*=.8;
      }
      // Rolls the way it goes, and keeps away from the player's feet.
      t.turn+=dt*(t.vel.z>=0?1:-1)*Math.hypot(t.vel.x,t.vel.z)/t.r;t.tilt+=(t.dir*-.5-t.tilt)*dt*2;
      if(t.left)t.rest+=dt;
      if(t.rest>.85||t.time>8){s.emit('pop',t.p);turnTo(t,'rest')}
      return;
    }
    // On the bridge, rolling after them or held up by a hand.
    if(!ground(s,t.z,at)){t.vel.set(0,0,.1);turnTo(t,'fall');return}
    let hand=null;
    for(const h of s.palms)if(h.seen&&!h.grip&&h.p.distanceTo(t.p)<t.r+.052)hand=h;
    if(m==='stop'){
      t.turn+=.05*Math.sin(t.time*40)*Math.max(0,.3-t.time);
      if(t.time>.55){
        // Over the side, away from whoever is holding it up.
        t.vel.set(-t.dir*.34,.55,0);turnTo(t,'fall');s.emit('boing',t.p);
        for(const a of onBridge(s,0))a.cheerAt=s.clock+.15+.08*(a.id%6);
      }
      return;
    }
    if(hand){hand.buzz?.(.5,70);s.emit('bop',t.p,'brown');turnTo(t,'stop');return}
    const ahead=onBridge(s,-.08).filter(a=>a.p.z>t.z-.01).sort((a,b)=>a.p.z-b.p.z);
    for(const a of ahead)if(a.p.z-t.z<.7&&!(a.gag==='trip'&&s.clock<a.until)&&(a.gag!=='dash'||s.clock>a.until-.1))react(a,'dash',s.clock,1.1,.04*(a.id%3));
    // There is always one who trips. That is the one to save.
    const clumsy=ahead.find(a=>a.gag!=='trip');
    if(clumsy&&t.trips<CAUGHT&&t.time>t.trips*.55+.15&&clumsy.p.z-t.z<.6){t.trips++;react(clumsy,'trip',s.clock,1.9)}
    t.speed=Math.min(.44,t.speed+dt*.2);
    const a=ahead[0];
    if(a&&a.p.z-t.z<t.r+.022){
      if(t.caught<CAUGHT){
        t.caught++;t.speed*=.45;s.emit('bop',a.p,a.type);
        // One is left dangling, the next goes up in the air.
        if((t.caught+t.count)%2)hang(s,a,t.dir);else float(s,a,t.dir*.3,.28,.15);
      }else t.speed=Math.min(t.speed,.1);
    }
    t.z+=t.speed*dt;t.turn+=t.speed*dt/t.r;t.tilt=.10*Math.sin(t.turn*.5);
    if(ground(s,t.z,at))t.p.set(at.x,at.y+t.r+.003*Math.abs(Math.sin(t.turn)),t.z);
    if(Math.floor(t.turn/1.57)!==Math.floor((t.turn-t.speed*dt/t.r)/1.57))s.emit('tread',t.p);
    if(t.z>l.depth-l.sill-.07){t.vel.set(-t.dir*.36,.7,-.08);turnTo(t,'fall');s.emit('boing',t.p)}
  },
};

export function oaknut(root,u){
  const look=finish(u),roll=group(root),nut=group(roll),g=new Clay();
  // Lying on its side across the path: cap to the left, tip to the right.
  const turn=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)];
  g.tag=CAP;
  g.grid(44,24,(q,v)=>{
    const a=q*TAU,x=-.012+.074*v,r=R*.90*Math.pow(Math.max(0,1-v**2.6),.5)*(1+.010*Math.sin(a*9))+.0014*(1-v);
    const streak=.5+.5*Math.sin(a*23+2*Math.sin(a*5));
    g.vertex(...turn(x,r,a),v>.93?0x6b3a14:v<.10?0xe3b060:streak>.72?0xa75d1e:0xc0742a,.80+.2*streak);
  });
  g.tag=BARK;
  g.cord([V(.058,0,0),V(.066,0,0),V(.071,.0010,0)],[.0058,.0030,.0004],0x4b2a10,10);
  // The cup, thatched with overlapping scales, and a stalk to hold it by.
  g.grid(36,10,(q,v)=>{const a=q*TAU,b=v*Math.PI/2;g.vertex(...turn(-.006-.034*Math.sin(b),R*Math.cos(b)**.8,a),0x5f4020,.8)});
  g.grid(36,3,(q,v)=>{const a=q*TAU;g.vertex(...turn(-.006+.004*Math.sin(v*Math.PI),R*(1-.12*v),a),0x8a6636,1)});
  g.tag=SEED;
  for(let k=0;k<7;k++){
    const b=.05+k*.205,n=Math.max(5,Math.round(25*Math.cos(b)));
    for(let i=0;i<n;i++){
      const a=(i+.5*(k%2))/n*TAU,r=R*1.012*Math.cos(b)**.8,x=-.007-.0345*Math.sin(b),s=.0066*(1-.05*k);
      const [X,Y,Z]=turn(x,r,a);g.bean(X,Y,Z,s*.95,s*.82,s*.82,(i*7+k*3)%5?0x9a7440:0xb58c52,7,4,.05);
    }
  }
  g.tag=BARK;g.cord([V(-.038,0,0),V(-.052,.002,0),V(-.063,.008,.002),V(-.069,.016,.003)],[.0062,.0042,.0040,.0052],0x6a4a22,10);
  g.mesh(nut,look.mat);
  // A few leaves first, as a warning.
  const leafs=new Clay();blade(leafs,V(0,0,0),0,.075,.034,0xc9791f,{rise:.15,fall:.3,rib:0xf0c060});
  const q=new Object3D(),leaves=new InstancedMesh(leafs.geometry(),look.mat,6);
  leaves.frustumCulled=false;root.add(leaves);
  const hide=()=>{roll.visible=false;leaves.visible=false};hide();
  return s=>{
    const t=s.trouble,on=t?.kind==='acorn'&&t.p&&t.mode!=='done'&&s.phase!=='celebrate';
    if(!on)return hide();
    const l=s.layout,since=t.mode==='warn'?t.time:t.mode==='drop'||t.mode==='roll'?t.time+1.5+(t.mode==='roll'?1:0):9;
    leaves.count=0;
    for(let i=0;i<6;i++){
      const age=since-.12*i,y=l.y+.95-.34*age+.05*Math.sin(age*4+i);
      if(age<=0||age>=4.4)continue;
      q.position.set(l.x+t.dir*(.10+.07*i)*(i%2?1:-.8)+.07*Math.sin(age*3.1+i*2),y,t.z+.05*Math.cos(i*2.1)+.06*Math.sin(age*2.3+i));
      q.rotation.set(.9*Math.sin(age*3.1+i),age*1.7+i,.8*Math.cos(age*2.7+i));q.scale.setScalar(ease(age*5)*(1-ease((age-3.7)/.6))||.001);
      q.updateMatrix();leaves.setMatrixAt(leaves.count++,q.matrix);
    }
    leaves.visible=leaves.count>0;leaves.instanceMatrix.needsUpdate=true;
    roll.visible=t.mode!=='warn'&&!(t.mode==='rest'&&t.time>.25);if(!roll.visible)return;
    roll.position.copy(t.p);roll.rotation.set(0,0,t.tilt);nut.rotation.x=t.turn;
    roll.scale.setScalar(t.size*(t.mode==='rest'?1-ease(t.time*4):1)||.001);
  };
}
