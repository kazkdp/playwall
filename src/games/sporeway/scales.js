import { V,clamp,ease } from './layout.js';
import { nextUp,hopIn,hopOut,ride } from './boat.js';

// A pair of scales with acorn caps for cups. The mushrooms sit in one, the
// acorns go in the other, and the heavier cup sinks. From the top a ladder
// of twigs leads down to the far bank.
const LIFT=.24;
export const HOOK=.3,ARM=.21,TILT=Math.asin(LIFT/2/ARM);
// Two acorns never lift a full cup, three always do. An empty cup still
// weighs enough to sink again once the other one is cleared.
const CUP=.8,NUT=1.35,a=V(),b=V();
export function scales(layout,start,top){
  const inward=-layout.sign,room=top.z-start.z,radius=(room-.02)/2,z=start.z+room/2;
  const seats=radius>.088?3:radius>.06?2:1;
  const pivot=V(start.x+inward*ARM*Math.cos(TILT),start.y+LIFT/2+HOOK,z);
  const w={inward,radius,seats,pivot,top,start,tilt:-TILT,speed:0,held:0,recover:false,focus:0,wave:9,pause:0,at:-1,creak:0,rest:0,
    cups:[V(),V()],knob:V(),glow:0,
    nuts:[0,1,2].map(i=>{
      const base=V(start.x+inward*.43,Math.max(layout.floor+.2,start.y-.13),z+(.15+i*.17)*Math.min(1,layout.span/.99));
      return {i,base,pos:base.clone(),vel:V(),held:0,home:true,recover:false,focus:0,spin:0,slot:-1};
    })};
  hang(w);
  return w;
}
// Cup 0 carries the mushrooms, cup 1 the acorns. `cups` holds the floors.
function hang(w){
  const c=Math.cos(w.tilt)*ARM,n=Math.sin(w.tilt)*ARM;
  w.cups[0].set(w.pivot.x-w.inward*c,w.pivot.y+n-HOOK,w.pivot.z);
  w.cups[1].set(w.pivot.x+w.inward*c,w.pivot.y-n-HOOK,w.pivot.z);
  w.knob.copy(w.cups[0]);w.knob.y-=.105;w.knob.x+=w.inward*.03;
}
const seat=(w,i,out)=>{
  const q=i*Math.PI*2/w.seats+Math.PI,r=w.seats>1?w.radius*.47:0;
  return out.set(w.cups[0].x+r*Math.sin(q),w.cups[0].y+.002,w.cups[0].z+r*Math.cos(q));
};
export const slot=(w,i,out)=>{
  const q=i*Math.PI*2/3+.5,r=w.radius*.44;
  return out.set(w.cups[1].x+r*Math.sin(q),w.cups[1].y+.036,w.cups[1].z+r*Math.cos(q));
};
const load=w=>w.nuts.filter(n=>n.slot>=0).length;
export function weigh(s,dt){
  const w=s.track.scales,old=w.tilt,riders=s.folk.filter(m=>m.mode==='ride');
  w.wave+=dt;w.pause-=dt;
  let pull=null;
  for(const h of s.palms){
    if(h.held&&(!h.grip||h.lost>.14)){
      const it=h.held;it.held&=~h.bit;h.held=null;
      if(it!==w){it.home=false;it.vel.copy(h.velocity).clampLength(0,.7)}
    }
    if(!h.seen||h.locked)continue;
    if(h.press&&!h.held&&!h.passenger){
      let best=.075,found=null;
      for(const n of w.nuts){const d=h.contact.distanceTo(n.pos);if(!n.held&&d<best){best=d;found=n}}
      if(found){
        found.home=false;h.offset.subVectors(found.pos,h.contact).clampLength(0,.03);
        found.fresh=found.slot<0;found.slot=-1;
      }else{
        // The hanging knob, or either rim, moves the scales directly.
        for(const [i,p] of [[0,w.knob],[0,w.cups[0]],[1,w.cups[1]]]){
          const flat=Math.hypot(h.contact.x-p.x,h.contact.z-p.z),rim=p===w.knob?h.contact.distanceTo(p):Math.max(Math.abs(flat-w.radius),Math.abs(h.contact.y-p.y-.01));
          if(rim<.055){found=w;h.side0=i;h.pull=h.contact.y-w.cups[i].y;break}
        }
      }
      if(found){h.held=found;found.held|=h.bit;h.buzz?.(.1,20);s.emit('rustle',h.contact)}
    }
    if(h.held===w){
      if(w.recover){w.recover=false;h.pull=h.contact.y-w.cups[h.side0].y}
      const y=clamp(h.contact.y-h.pull-w.pivot.y+HOOK,-LIFT/2,LIFT/2)*(h.side0?-1:1);
      pull=Math.asin(clamp(y/ARM,-1,1));
    }
  }
  w.focus+=((w.held?1:0)-w.focus)*(1-Math.exp(-dt*8));
  // Weights: seated mushrooms against the acorns that have come to rest.
  const near=CUP+riders.reduce((n,m)=>n+(m.sat?m.spec.mass:0),0),far=load(w)*NUT;
  if(pull!==null)w.speed+=(clamp((pull-w.tilt)*18,-4,4)-w.speed)*(1-Math.exp(-dt*22));
  else w.speed+=(clamp((far-near)*34/(1.2+far+near),-4,4)-w.speed*2)*dt;
  w.tilt+=w.speed*dt;
  if(Math.abs(w.tilt)>TILT){
    w.tilt=clamp(w.tilt,-TILT,TILT);
    if(Math.abs(w.speed)>.5){s.emit('bop',w.cups[w.tilt>0?1:0]);w.speed*=-.24}else w.speed=0;
  }
  hang(w);
  w.creak+=Math.abs(w.tilt-old);
  if(w.creak>.3){w.creak=0;s.emit('creak',w.pivot)}
  w.rest=w.held||Math.abs(w.speed)>.05||w.nuts.some(n=>n.held)?0:w.rest+dt;
  const at=Math.abs(w.speed)<.12?w.tilt>TILT*.96?1:w.tilt<-TILT*.96?-1:0:0;
  if(at===1&&w.at!==1&&riders.length){w.wave=0;s.emit('click',w.cups[0],3);for(const m of riders)m.wave=.5+.1*m.seat}
  w.at=at;
  w.boarding=at<0&&w.pause<=0&&riders.length<w.seats;
  if(w.boarding){
    const m=nextUp(s);
    if(m){const taken=riders.map(r=>r.seat);let i=0;while(taken.includes(i))i++;hopIn(s,m,i);w.pause=.42;riders.push(m)}
  }
  if(at>0&&w.pause<=0&&riders.length){
    const m=riders.sort((x,y)=>y.p.z-x.p.z)[0];
    if(hopOut(s,m,s.track.edges[1]))w.pause=.36;
  }
  for(const m of riders)if(m.mode==='ride'){
    if(ride(s,m,seat(w,m.seat,b),dt)&&!w.held)w.speed-=.12;
    m.u=.5;m.balance+=(clamp(w.speed*.5,-.7,.7)-m.balance)*Math.min(1,dt*8);
  }
  for(const n of w.nuts){
    n.focus+=((n.held?1:0)-n.focus)*(1-Math.exp(-dt*8));n.spin=Math.max(0,n.spin-dt*2.6);
    const h=s.palms.find(h=>h.held===n);
    let free=0;while(w.nuts.some(o=>o.slot===free))free++;
    if(n.slot>=0){n.pos.lerp(slot(w,n.slot,a),1-Math.exp(-dt*40));continue}
    slot(w,free,b);
    const over=Math.hypot(n.pos.x-w.cups[1].x,n.pos.z-w.cups[1].z)<w.radius*1.05&&n.pos.y>w.cups[1].y-.01;
    if(h){
      if(!h.seen)continue;
      if(n.recover){n.recover=false;h.offset.setLength(Math.min(.02,h.offset.length()))}
      a.addVectors(h.contact,h.offset);
      const d=a.distanceTo(b);
      // Lifting one out must not snap it straight back in.
      if(d>.13)n.fresh=true;
      if(n.fresh&&d<.12)a.lerp(b,.72*ease(1-d/.12));
      n.pos.lerp(a,1-Math.exp(-dt*34));
      if(n.fresh&&n.pos.distanceTo(b)<.04){h.held=null;h.press=false;h.buzz?.(.6,48);settle(s,w,n,free)}
      continue;
    }
    if(n.held||n.home)continue;
    if(over||n.vel.y<0&&n.falling){
      // Dropped over the cup: it falls in.
      n.falling=over;n.vel.y-=5*dt;n.vel.x*=.9;n.vel.z*=.9;n.pos.addScaledVector(n.vel,dt);
      if(over&&n.pos.y<b.y+.02)settle(s,w,n,free);
    }else{
      n.falling=false;n.vel.setScalar(0);
      n.pos.lerp(n.base,1-Math.exp(-dt*5));
      if(n.pos.distanceTo(n.base)<.003){n.pos.copy(n.base);n.home=true}
    }
  }
}
function settle(s,w,n,i){
  n.slot=i;n.held=0;n.home=false;n.falling=false;n.spin=1;n.vel.setScalar(0);w.speed+=.35;w.glow=1;
  s.emit('click',n.pos,load(w));
}
// What would help now: 'nut' to add an acorn, 'cup' to pull the cup down.
export function hintFor(s){
  const w=s.track.scales,riders=s.folk.filter(m=>m.mode==='ride').length;
  const waiting=s.folk.some(m=>m.mode==='walk'&&(m.edge===s.track.entry||m.edge===s.track.lead));
  if(w.at>0&&!riders&&waiting)return 'cup';
  if(w.at<0&&riders&&(riders===w.seats||!waiting)&&load(w)<3)return 'nut';
  return '';
}
