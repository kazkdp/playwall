import { V,clamp,ease } from './layout.js';

// Turntables stand in the gap: flowers and toadstools that spin on their
// stalks, or logs that roll in their cradles. Each carries one stretch of
// path, and there is a single way round that joins it to its neighbours. Once
// it lines up a button rises in its heart, and pressing that locks it.
// Every joint is a ball in a socket: the path arrives as a half round tongue
// and leaves from a half round notch, both struck from the same centre, so
// they fit at any angle between two flowers.
export const WIDE=.046;
export const LOG={r:.066,axis:.047};
const TAU=Math.PI*2,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// The button stands this far up when it waits for a finger.
export const PROUD=.019;
const first=[1.35,-2.2,-1.15,2,-1.6],a=V();
// How high the path stands above its joints, 0 at the heart, 1 at a joint.
export const crest=(look,t)=>look==='log'?0:look==='toadstool'?.021*(1-t*t):look==='poppy'?.008*ease(1-t):.0105*ease(1-t);

// `parts` are the stretches to fill, each with its own edge.
export function wheels(layout,parts,{looks,roll=false,geared=false}){
  const w={roll,geared,list:[],parts:[],closed:false};
  for(const {edge,start,end} of parts){
    const span=end.z-start.z,n=clamp(Math.floor(span/.2),1,looks.length),d=span/n/2,bow=roll?0:Math.min(.05,d*.2);
    const part={edge,start,end,d,bow,list:[],closed:false,wave:9,path:[start.clone()]};
    for(let i=0;i<n;i++){
      // Alternate flowers lean towards the player and away.
      const side=(i%2?1:-1)*-layout.sign,c=V(start.x+side*bow,start.y-(roll?LOG.axis:0),start.z+d*(2*i+1));
      const f={part,i:w.list.length,at:i,side,c,d,look:looks[i],goal:0,angle:first[w.list.length%5]*(roll?1.25:1),speed:0,held:0,recover:false,
        fixed:false,ready:false,pin:0,rise:0,wave:9,focus:0,rest:0,notch:0,dip:0,push:0,up:1,reach:roll?LOG.r:Math.hypot(d,bow),bend:Math.atan2(bow,d)};
      part.list.push(f);w.list.push(f);
      part.path.push(V(c.x,start.y,c.z),V(start.x,start.y,start.z+2*d*(i+1)));
    }
    w.parts.push(part);
  }
  return w;
}
function along(part,u,out){
  const n=part.path.length-1,k=clamp(u,0,1)*n,j=Math.min(n-1,Math.floor(k));
  return out.lerpVectors(part.path[j],part.path[j+1],k-j);
}
export function samplePetals(part,u,out){
  // Round the corners at the hearts a little.
  // Only round interior corners. A wide petal must still meet its socket.
  const n=part.list.length,soft=Math.min(.042/n,clamp(u,0,1),clamp(1-u,0,1));
  along(part,u-soft,out);along(part,u,a);out.add(a);along(part,u+soft,a);out.add(a).multiplyScalar(1/3);
  const f=part.list[Math.floor(clamp(u,0,.999)*n)],arm=Math.abs(clamp(u,0,1)*n-f.at-.5)*2;
  out.y+=.003*ease(Math.min(u,1-u)*40)+crest(f.look,arm)-f.dip;
  return out;
}
// The plane each one turns in: the floor for a flower, upright for a log.
const ahead=(w,f,p)=>w.roll?p.y-f.c.y:p.z-f.c.z;
const bearing=(w,f,p)=>Math.atan2(p.x-f.c.x,ahead(w,f,p));
const off=(w,f,p)=>Math.hypot(p.x-f.c.x,ahead(w,f,p));
const beside=(w,f,p,room)=>w.roll?Math.abs(p.z-f.c.z)<f.d:Math.abs(p.y-f.c.y)<room;
// The height of the path at the heart, where the button sits.
export const heart=f=>f.part.start.y+.003+crest(f.look,0)-f.dip;
const nearPin=(f,p)=>{const up=p.y-heart(f);return up>-.035&&up<.055&&Math.hypot(p.x-f.c.x,p.z-f.c.z)<.042};
export function spin(s,dt){
  const w=s.track.wheels;
  for(const part of w.parts)part.wave+=dt;
  for(const h of s.palms){
    const f=h.held;
    if(f&&(!h.grip||h.lost>.14)){f.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||!h.press||h.held||h.passenger)continue;
    // Any part of one will do: a petal, the path or the heart.
    let best=0,found=null;
    for(const f of w.list){
      const r=off(w,f,h.contact)-f.reach-(w.roll?.045:.03);
      if(!f.fixed&&beside(w,f,h.contact,.075)&&r<best){best=r;found=f}
    }
    if(!found)continue;
    // Pinching the raised button is as good as pushing it down.
    if(found.ready&&nearPin(found,h.contact)){found.pin=1;h.press=false;continue}
    h.held=found;found.held|=h.bit;h.twist=wrap(found.angle-bearing(w,found,h.contact));
    h.buzz?.(.1,20);s.emit('rustle',h.contact);
  }
  for(const f of w.list){
    const {part}=f,closed=part.closed;
    f.wave+=dt;
    let want=0,hands=0;
    for(const h of s.palms){
      if(!h.seen||closed)continue;
      const x=h.p.x-f.c.x,z=ahead(w,f,h.p),r=Math.hypot(x,z);
      if(h.held===f){
        if(f.recover||off(w,f,h.contact)<.035){h.twist=wrap(f.angle-bearing(w,f,h.contact));continue}
        want+=wrap(bearing(w,f,h.contact)+h.twist-f.angle);hands++;
      }else if(!h.grip&&!f.fixed&&!f.held&&!(w.roll&&(f.ready||Math.abs(h.velocity.z)>.15))&&r>.05&&r<f.reach+(w.roll?.04:.02)&&beside(w,f,h.p,.055)){
        // An open hand can flick it round. A set one ignores passing hands.
        const v=(h.velocity.x*z-(w.roll?h.velocity.y:h.velocity.z)*x)/(r*r);
        if(Math.abs(v)>1)f.speed+=(clamp(v,-6,6)-f.speed)*(1-Math.exp(-dt*12));
      }
    }
    f.recover=false;
    f.focus+=((f.held?1:0)-f.focus)*(1-Math.exp(-dt*8));
    f.rest=f.held||Math.abs(f.speed)>.1?0:f.rest+dt;
    const left=wrap(f.goal-f.angle);
    if(hands)want/=hands;
    if(f.fixed)f.speed+=(left*260-f.speed*19)*dt;
    else if(hands){
      // It leans into place under the fingers, so the spot is easy to feel.
      const pull=Math.abs(left)<.2&&Math.abs(want)<.3?left*.8:0;
      f.speed+=(clamp((want+pull)*20,-7,7)-f.speed)*(1-Math.exp(-dt*24));
      // Geared flowers push their neighbours round the other way.
      if(w.geared)for(const o of part.list)if(Math.abs(o.at-f.at)===1&&!o.fixed&&!o.held)o.speed+=(-f.speed*.85-o.speed)*(1-Math.exp(-dt*14));
    }else{
      f.speed*=Math.exp(-dt*1.5);
      if(Math.abs(left)<.34&&Math.abs(f.speed)<2.4)f.speed+=(left*30-f.speed*5)*dt;
    }
    const last=f.angle;
    f.angle+=f.speed*dt;
    const level=!f.fixed&&Math.abs(wrap(f.goal-f.angle))<(f.ready?.16:.07)&&Math.abs(f.speed)<(f.ready?3:1.1);
    if(level&&!f.ready){s.emit('lean',f.c);for(const h of s.palms)if(h.held===f)h.buzz?.(.3,26)}
    f.ready=level;
    // Push the button down with a finger, a palm or a fist.
    if(f.ready){
      for(const h of s.palms)if(h.seen&&!h.locked&&h.velocity.y<-.03&&[h.contact,h.tip,h.p].some(p=>p&&nearPin(f,p)))f.pin+=-h.velocity.y*dt/PROUD;
      if(f.pin>=.9){
        f.fixed=true;f.ready=false;f.wave=0;
        for(const h of s.palms){
          const on=h.held===f;if(on){f.held&=~h.bit;h.held=null;h.press=false}
          if(on||h.seen&&nearPin(f,h.p))h.buzz?.(.6,48);
        }
        s.emit('click',f.c,w.list.filter(q=>q.fixed).length);
      }
    }
    if(f.fixed)f.pin=1;else f.pin=clamp(f.pin,0,1)*Math.exp(-dt*3);
    f.rise+=((f.ready?1:0)-f.rise)*(1-Math.exp(-dt*(f.fixed?40:13)));
    // Loose ones float a little above their sockets and drop in with a knock.
    f.up+=((f.fixed?0:1)-f.up)*(1-Math.exp(-dt*(f.fixed?26:9)));
    // A soft tick for every petal that passes.
    f.notch+=Math.abs(f.angle-last);
    if(f.notch>TAU/13){f.notch=0;if(!f.fixed)s.emit('step',f.c,w.roll?'brown':'puff')}
    let weight=0;
    for(const m of s.folk)if(m.mode==='walk'&&m.edge===part.edge&&Math.min(part.list.length-1,Math.floor(m.u*part.list.length))===f.at)weight+=m.spec.mass;
    f.push+=((Math.min(4,weight)*(w.roll?.0005:.0008)-f.dip)*90-f.push*9)*dt;f.dip+=f.push*dt;
  }
  for(const part of w.parts)if(!part.closed&&part.list.every(f=>f.fixed&&Math.abs(wrap(f.goal-f.angle))<.02)){
    const mid=part.list[part.list.length>>1].c;
    part.closed=true;part.wave=0;part.edge.linked=true;
    for(const h of s.palms)if(part.list.includes(h.held)){h.held.held=0;h.held=null}
    s.emit('tight',mid);s.emit('flower',mid);
  }
  w.closed=w.parts.every(part=>part.closed);
}
// The short way round for one that still has to turn.
export const turnLeft=f=>wrap(f.goal-f.angle);
