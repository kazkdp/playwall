import { V,clamp,ease } from './layout.js';

// Three daisies stand in the gap, each free to turn on its stalk. Only two
// petals on each are long enough to walk on, and they meet at an angle, so
// there is just one way round for every flower.
const TAU=Math.PI*2,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const a=V(),b=V();
export function wheels(layout,start,end){
  const span=end.z-start.z,d=span/6,bow=Math.min(.072,d*.3),reach=Math.hypot(d,bow);
  const first=[1.35,-2.2,-1.15];
  const list=[0,1,2].map(i=>{
    // The middle flower leans towards the player, the outer two away.
    const side=(i===1?1:-1)*-layout.sign,goal=side>0?0:Math.PI;
    return {i,c:V(start.x+side*bow,start.y,start.z+d*(2*i+1)),goal,angle:goal+first[i],speed:0,held:0,recover:false,
      fixed:false,wave:9,focus:0,rest:0,notch:0,dip:0,push:0};
  });
  const path=[start,list[0].c,V(start.x,start.y,start.z+2*d),list[1].c,V(start.x,start.y,start.z+4*d),list[2].c,end].map(p=>p.clone());
  return {start,end,d,bow,reach,list,path,closed:false,wave:9};
}
function along(w,u,out){
  const k=clamp(u,0,1)*6,j=Math.min(5,Math.floor(k));
  return out.lerpVectors(w.path[j],w.path[j+1],k-j);
}
export function samplePetals(w,u,out){
  // Round the corners at the hearts a little.
  along(w,u-.014,out);along(w,u,a);out.add(a);along(w,u+.014,a);out.add(a).multiplyScalar(1/3);
  const f=w.list[Math.min(2,Math.max(0,Math.floor(clamp(u,0,.999)*3)))];
  // The golden petals rise a little towards each heart.
  const arm=Math.abs(clamp(u,0,1)*3-f.i-.5)*2;
  out.y+=.0095*(1-arm)+.0055*Math.sin(Math.PI*arm)-f.dip*(1-.55*ease(arm));
  return out;
}
const bearing=(f,p)=>Math.atan2(p.x-f.c.x,p.z-f.c.z);
export function spin(s,dt){
  const w=s.track.wheels;w.wave+=dt;
  for(const h of s.palms){
    const f=h.held;
    if(f&&(!h.grip||h.lost>.14)){f.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||!h.press||h.held||h.passenger||w.closed)continue;
    // Any part of a flower will do, long or short petals or the heart.
    let best=w.reach+.03,found=null;
    for(const f of w.list){
      const r=Math.hypot(h.contact.x-f.c.x,h.contact.z-f.c.z);
      if(Math.abs(h.contact.y-f.c.y)<.075&&r<best){best=r;found=f}
    }
    if(!found)continue;
    h.held=found;found.held|=h.bit;h.twist=wrap(found.angle-bearing(found,h.contact));
    h.buzz?.(.1,20);s.emit('rustle',h.contact);
  }
  for(const f of w.list){
    f.wave+=dt;
    let want=0,hands=0;
    for(const h of s.palms){
      if(!h.seen||w.closed)continue;
      const x=h.p.x-f.c.x,z=h.p.z-f.c.z,r=Math.hypot(x,z);
      if(h.held===f){
        const near=Math.hypot(h.contact.x-f.c.x,h.contact.z-f.c.z);
        if(f.recover||near<.035){h.twist=wrap(f.angle-bearing(f,h.contact));continue}
        want+=wrap(bearing(f,h.contact)+h.twist-f.angle);hands++;
      }else if(!h.grip&&!f.fixed&&!f.held&&r>.05&&r<w.reach+.02&&Math.abs(h.p.y-f.c.y)<.055){
        // An open hand can flick it round. A set flower ignores passing hands.
        const v=(h.velocity.x*z-h.velocity.z*x)/(r*r);
        if(Math.abs(v)>1)f.speed+=(clamp(v,-6,6)-f.speed)*(1-Math.exp(-dt*12));
      }
    }
    f.recover=false;
    f.focus+=((f.held?1:0)-f.focus)*(1-Math.exp(-dt*8));
    f.rest=f.held||Math.abs(f.speed)>.1?0:f.rest+dt;
    const off=wrap(f.goal-f.angle);
    if(hands)want/=hands;
    if(f.fixed){
      // Set, but a firm turn still frees it until the path is whole.
      if(hands&&Math.abs(want)>.3){f.fixed=false;s.emit('creak',f.c)}
      f.speed+=(off*260+(hands?want*30:0)-f.speed*19)*dt;
    }else if(hands)f.speed+=(clamp(want*20,-7,7)-f.speed)*(1-Math.exp(-dt*24));
    else{
      f.speed*=Math.exp(-dt*1.5);
      if(Math.abs(off)<.34&&Math.abs(f.speed)<2.4)f.speed+=(off*30-f.speed*5)*dt;
    }
    const last=f.angle;
    f.angle+=f.speed*dt;
    if(!f.fixed&&!w.closed&&(!f.free||Math.abs(off)>.24)){
      f.free=false;
      const now=wrap(f.goal-f.angle),crossed=off*now<=0&&Math.abs(off)<.5;
      if((Math.abs(now)<.07||crossed)&&Math.abs(f.speed)<4.5){
        f.fixed=true;f.free=true;f.wave=0;f.angle=f.goal-now;
        for(const h of s.palms)if(h.held===f){f.held&=~h.bit;h.held=null;h.press=false;h.buzz?.(.6,48)}
        s.emit('click',f.c,w.list.filter(q=>q.fixed).length);
      }
    }
    // A soft tick for every petal that passes.
    f.notch+=Math.abs(f.angle-last);
    if(f.notch>TAU/13){f.notch=0;if(!f.fixed)s.emit('step',f.c,'puff')}
    let weight=0;
    for(const m of s.folk)if(m.mode==='walk'&&m.edge.live&&Math.min(2,Math.floor(m.u*3))===f.i)weight+=m.spec.mass;
    f.push+=((Math.min(4,weight)*.0032-f.dip)*90-f.push*9)*dt;f.dip+=f.push*dt;
  }
  if(!w.closed&&w.list.every(f=>f.fixed&&Math.abs(wrap(f.goal-f.angle))<.02)){
    w.closed=true;w.wave=0;
    for(const h of s.palms)if(w.list.includes(h.held)){h.held.held=0;h.held=null}
    s.emit('tight',w.list[1].c);s.emit('flower',w.list[1].c);
    s.track.edges[0].linked=true;
  }
}
// The short way round for a flower that still has to turn.
export const turnLeft=f=>wrap(f.goal-f.angle);
