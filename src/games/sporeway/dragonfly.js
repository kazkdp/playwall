import { Clay,TAU,group,spline } from './craft.js';
import { SHELL,TAIL,EYE,LEG,glass,lacquer,wingShape } from './insects.js';
import { V,clamp,ease } from './layout.js';
import { alarm,react } from './reactions.js';
import { busy,leave,onBridge,turnTo } from './trouble.js';

// The hunter. Its shadow comes first, over the floor and the bridge, then it
// circles down out of the room, hangs still over one of them and drops. A flat
// hand held above the mushrooms is a roof. Whoever it does catch can be pinched
// out of its legs while it circles, and a small wave sends it off.
const DIVES=3,HOVER=.27;
const goal=V(),step=V(),side=V(),legs=V();
const legPoint=(t,out)=>out.set(0,-.030,.020).applyAxisAngle(V(0,1,0),t.yaw).add(t.p);

// A hand, flat like a roof, close over somebody's head.
export function roofed(s,p){
  return s.palms.find(h=>h.seen&&!h.grip&&Math.abs(h.n.y)>.45&&h.p.y-p.y>.035&&h.p.y-p.y<.27&&
    Math.hypot(h.p.x-p.x,h.p.z-p.z)<.105);
}
function fly(s,t,dt,to,pull,most){
  step.subVectors(to,t.p).multiplyScalar(pull).addScaledVector(t.vel,-2*Math.sqrt(pull));
  const d=t.p.distanceTo(s.eye);
  if(d<.55&&d>1e-5)step.addScaledVector(goal.subVectors(t.p,s.eye),(.55-d)*60/d);
  t.vel.addScaledVector(step,dt).clampLength(0,most);
  t.p.addScaledVector(t.vel,dt);
}
function look(t,x,z,dt,k=9){
  const q=Math.atan2(x,z)-t.yaw,d=Math.atan2(Math.sin(q),Math.cos(q));
  t.yaw+=d*Math.min(1,dt*k);t.bank+=(clamp(-d*1.1,-.8,.8)-t.bank)*Math.min(1,dt*6);
}
function choose(s,t){
  // Whoever is out in the open, and never twice the same one.
  const l=s.layout,mid=l.depth/2;
  const open=onBridge(s,.02).filter(a=>!t.tried.includes(a)&&!roofed(s,a.p));
  open.sort((a,b)=>Math.abs(a.p.z-mid)-Math.abs(b.p.z-mid));
  return open[0]??null;
}
function next(s,t){
  if(t.dives>=DIVES){turnTo(t,'away');return}
  turnTo(t,'circle');t.from=1.5;
}
export const dragonfly={
  step(s,t,dt){
    const l=s.layout,mid=l.depth/2;
    if(t.mode==='wait'){
      if(!busy(s))return;
      t.dir=Math.sign(l.x-s.eye.x)||l.sign;t.yaw=0;t.bank=0;t.dives=0;t.tried=[];t.from=3.4;t.angle=0;t.dizzy=0;
      t.p=V(l.x+t.dir*1.25,l.y+1.15,mid-.5);t.vel=V(-t.dir*.5,-.1,.3);
      turnTo(t,'circle');s.emit('call',t.p);
    }
    const m=t.mode,a=t.victim;t.watch=m==='away'?null:t.p;t.buzz=m==='away'?1-ease(t.time/1.4):1;
    t.dizzy=Math.max(0,t.dizzy-dt);
    if(m==='aim'||m==='carry'||m==='circle'&&t.time>.6){
      // A wave near it is plenty, no need to hit anything.
      for(const h of s.palms)if(h.seen&&!h.grip&&h.p.distanceTo(t.p)<.25&&h.velocity.length()>.3&&h.passenger!==a){
        if(m==='carry')drop(s,t);
        t.vel.addScaledVector(step.subVectors(t.p,h.p).normalize(),.9);t.dives++;s.emit('shoo',t.p);h.buzz?.(.14,30);
        next(s,t);return;
      }
    }
    if(m==='circle'){
      // Lower with every round.
      const first=!t.dives,k=first?ease(t.time/t.from):1;
      t.angle+=dt*(2.2+.5*k)*t.dir;
      const r=.62-.27*k;
      goal.set(l.x+t.dir*.12+r*.72*Math.sin(t.angle),l.y+.86-.47*k+.05*Math.sin(t.time*3),mid+r*1.25*Math.cos(t.angle));
      fly(s,t,dt,goal,26,1.5);look(t,t.vel.x,t.vel.z,dt);
      if(first&&!t.warned&&t.time>1.1){t.warned=true;for(const q of onBridge(s,0))react(q,q.id%3?'freeze':'duck',s.clock,1.3,.1*(q.id%5))}
      if(t.time>t.from){
        t.victim=choose(s,t);
        if(t.victim){t.tried.push(t.victim);turnTo(t,'aim');s.emit('wing',t.p)}
        // Nobody left to hunt, or everybody under cover.
        else if(t.time>t.from+2.4||!onBridge(s,-.1).length){t.dives=t.time>t.from+2.4?t.dives+1:DIVES;next(s,t)}
      }
    }else if(m==='aim'){
      if(a.mode!=='walk'){t.dives++;next(s,t);return}
      goal.set(a.p.x+t.dir*.07,a.p.y+HOVER,a.p.z);
      fly(s,t,dt,goal,60,1.1);look(t,a.p.x-t.p.x,a.p.z-t.p.z+.02,dt,5);
      if(t.time>.35&&a.gag!=='hide')react(a,'hide',s.clock,1.4);
      if(t.time>1.35){turnTo(t,'dive');t.start=t.p.clone()}
    }else if(m==='dive'){
      if(a.mode!=='walk'){t.dives++;next(s,t);return}
      goal.copy(a.p);goal.y+=a.cap+.036;
      const roof=roofed(s,a.p),k=ease(t.time/.34);
      t.p.lerpVectors(t.start,goal,k);
      if(roof&&t.p.y<roof.p.y+.055){
        // Bounced off the hand, and seeing stars.
        t.p.y=roof.p.y+.055;t.vel.set(t.dir*.7,.75,.2*Math.sin(s.clock*9));t.dizzy=1.3;t.dives++;
        roof.buzz?.(.5,70);s.emit('boing',t.p);react(a,'dust',s.clock,.6);a.cheerAt=s.clock+.3;
        next(s,t);t.from=2.1;return;
      }
      if(k>=1){
        leave(s,a,'taken');t.dives++;t.vel.set(0,.55,0);
        alarm(s,a.p);
        turnTo(t,'carry');
      }
    }else if(m==='carry'){
      if(a.mode!=='taken'){
        // Plucked out of its legs: that tickles.
        t.victim=null;s.emit('shoo',t.p);t.vel.y+=.5;t.dizzy=.5;next(s,t);return;
      }
      // Heavy going: slow rounds within reach, slower all the time.
      const tired=ease(t.time/11);
      t.angle+=dt*(1.35-.8*tired)*t.dir;
      goal.set(l.x-t.dir*.02+.21*Math.sin(t.angle),Math.min(l.y+.34,s.eye.y-.08)-.10*tired+.025*Math.sin(t.time*5),mid+.30*Math.cos(t.angle));
      fly(s,t,dt,goal,14,.55);look(t,t.vel.x,t.vel.z,dt,4);
      legPoint(t,legs);a.p.set(legs.x,legs.y-a.cap-.008,legs.z);a.yaw=t.yaw;a.age+=dt;
      if(Math.floor(t.time/2.6)!==Math.floor((t.time-dt)/2.6))s.emit('hello',a.p,a.type);
      if(t.time>12){drop(s,t);next(s,t)}
    }else if(m==='away'){
      goal.set(l.x+t.dir*1.7,l.y+1.5,mid+.5);fly(s,t,dt,goal,5,1.7);look(t,t.vel.x,t.vel.z,dt);
      if(t.time>.5&&!t.glad){t.glad=true;for(const o of onBridge(s,0))react(o,'dust',s.clock,.52,.09*(o.id%4))}
      if(t.time>1.6){t.buzz=0;turnTo(t,'done')}
    }
  },
};
function drop(s,t){
  const a=t.victim;t.victim=null;
  if(a?.mode!=='taken')return;
  t.fall(s,a);
}

// Drawn in the shader (insects.js): lacquer that changes colour with the
// angle, eyes of a thousand facets, and wings of glass with every vein.
export function dragon(root,u){
  const own={call:{value:0},bend:{value:0},beat:{value:0},spread:{value:1}};
  const body=group(root),g=new Clay();
  const green=0x12b582,blue=0x1f8fe6,gold=0xf6c531,ink=0x14202b;
  // Thorax: a hump with gold stripes, then the neck and the face.
  g.tag=SHELL;
  g.grid(30,16,(q,v)=>{
    const a=q*TAU,z=.046-.066*v,r=.0192*Math.sin(Math.PI*(.10+.84*v))**.62,hump=.006*Math.sin(Math.PI*v);
    const stripe=Math.sin(a*2+1.57+v*5)>.72&&Math.cos(a)<.75;
    g.vertex(r*Math.sin(a)*.88,hump+r*1.12*Math.cos(a),z,stripe?gold:green,.9);
  });
  g.bean(0,.004,.0535,.0098,.0098,.0105,0x9fe04a,18,10,0);
  g.bean(0,-.0035,.0655,.0074,.0062,.0052,gold,16,8,0);
  for(const d of [-1,1])g.cord([V(d*.003,.0135,.061),V(d*.0045,.020,.068),V(d*.007,.024,.075)],[.0007,.0005,.0002],ink,5);
  g.tag=EYE;for(const d of [-1,1])g.bean(d*.0118,.006,.0575,.0108,.0122,.0118,0xffffff,26,16,0);
  // Ten segments of tail, pinched at the waist and flared at the end.
  g.tag=TAIL;
  g.grid(22,60,(q,v)=>{
    const a=q*TAU,z=-.012-.165*v,s=((-z)/.0165)%1;
    const r=(.0096-.0052*ease(v*2.6)+.0030*ease((v-.55)*3)-.0026*ease((v-.9)*10))*(1+.10*Math.sin(Math.PI*s))*(v>.995?.1:1);
    g.vertex(r*Math.sin(a),.004+r*Math.cos(a),z,Math.cos(a)>-.25?blue:green,1);
  });
  for(const d of [-1,1])g.cord([V(d*.002,.004,-.174),V(d*.0052,.0045,-.183),V(d*.0038,.004,-.191)],[.0017,.0013,.0003],ink,6);
  // Six bristly legs, folded into a basket.
  g.tag=LEG;
  for(const d of [-1,1])for(let i=0;i<3;i++){
    const z=.036-.013*i,q=spline([V(d*.008,-.010,z),V(d*.021,-.017,z+.006-.004*i),V(d*.017,-.033,z+.004-.006*i),V(d*.008,-.044,z+.001-.005*i)],4);
    g.cord(q,q.map((_,j)=>.0019-.0013*j/q.length),ink,6);
    for(let j=5;j<12;j++)g.cord([q[j],q[j].clone().add(V(-d*.0035,-.002,.001))],[.0004,.0001],ink,3);
  }
  g.mesh(body,lacquer(u,own,'uniform float bend;',`
    if(part==2.||part==4.&&p.z<-.15){
      float k=max(0.,-p.z-.012);p.y-=bend*k*k*9.;p.z+=bend*bend*k*k*3.;
    }`));
  const w=new Clay();wingShape(w,.026,.132,.030,.006);wingShape(w,.004,.122,.040,-.014);
  const wings=w.mesh(body,glass(u,own));
  wings.renderOrder=999;body.visible=false;
  let beat=0,last=0,bend=0;
  return s=>{
    const t=s.trouble,on=t?.kind==='dragonfly'&&t.p&&t.mode!=='done'&&s.phase!=='celebrate';
    body.visible=!!on;
    const dt=clamp(s.clock-last,0,.05);last=s.clock;
    if(!on)return;
    beat+=dt*(t.mode==='carry'?82:70);own.beat.value=beat;
    const fall=t.mode==='dive'?1:0;
    own.spread.value+=((fall?.25:1)-own.spread.value)*Math.min(1,dt*14);
    bend+=((t.mode==='aim'?.9:t.mode==='carry'?.55:.12+.1*Math.sin(s.clock*3))-bend)*Math.min(1,dt*6);own.bend.value=bend;
    own.call.value=t.mode==='aim'?.5+.5*Math.sin(t.time*16):0;
    body.position.copy(t.p);body.position.y+=.004*Math.sin(s.clock*23);
    const nose=t.mode==='aim'?.30*ease(t.time*2):fall?.95:clamp(-t.vel.y*.5,-.4,.4)+.06;
    body.rotation.set(nose,t.yaw+(t.dizzy>0?5*t.dizzy*t.dizzy:0),t.bank+(t.dizzy>0?.5*Math.sin(t.dizzy*22):0),'YXZ');
    const near=ease(t.time/.7),k=t.mode==='circle'&&!t.dives?near:t.mode==='away'?1-ease((t.time-.9)/.7):1;
    body.scale.setScalar(1.28*Math.max(.001,k));
  };
}
