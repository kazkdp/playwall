import { V,clamp } from './layout.js';
import { place } from './landing.js';
import { supported } from './track.js';
import { react } from './reactions.js';
import { float,leave,turnTo } from './trouble.js';

// A lock works itself loose. One of the turning pieces rattles, its button
// springs out, and it swings round with whoever stood on it. The rest wait at
// the gap. Turning it back and pressing the button is the same as building
// it, and it never locks by itself (Kas, 2027-01-01).
const TWICE=2,at=V();
const turned=f=>Math.atan2(Math.sin(f.angle-f.goal),Math.cos(f.angle-f.goal));
// A walker waiting on the final millimetres is still standing on the wheel.
const on=(s,f)=>s.folk.filter(a=>a.mode==='walk'&&!a.inset&&a.edge===f.part.edge&&
  Math.min(f.part.list.length-1,Math.floor(a.u*f.part.list.length))===f.at);
export const slip={
  fits:d=>!!d.wheels&&!d.wheels.roll||d.row?.includes('wheels'),
  step(s,t,dt){
    const w=s.track.wheels;
    if(!w){turnTo(t,'done');return}
    if(t.mode==='wait'||t.mode==='again'){
      // The middle one first, later the last. Somebody has to be on it.
      const list=w.parts[0].list,f=list[Math.min(list.length-1,(list.length>>1)+(t.count??0))];
      if(t.mode==='again'&&(t.time<2.5||s.folk.filter(a=>a.mode==='walk'&&a.p.z<f.c.z).length<2)){if(t.time>14)turnTo(t,'done');return}
      if(!w.closed||on(s,f).length<2)return;
      t.f=f;t.count=(t.count??0)+1;t.watch=t.p=f.c.clone();t.riders=[];t.creak=0;turnTo(t,'rattle');
      return;
    }
    const f=t.f;
    if(t.mode==='rattle'){
      // It shakes in its lock, harder and harder.
      f.speed+=Math.sin(t.time*46)*dt*(30+70*t.time);
      if((t.creak-=dt)<0){t.creak=.3;s.emit('creak',f.c)}
      for(const a of on(s,f)){
        a.hold=true;
        if(a.gag!=='brace')react(a,'brace',s.clock,1.5);
      }
      if(t.time<1.3)return;
      f.fixed=false;f.ready=false;f.pin=0;f.part.closed=false;w.closed=false;
      f.speed=t.dir*2.8;s.emit('boing',f.c);s.emit('snap',f.c);
      const all=on(s,f);
      // The jolt throws one of them into the air.
      if(all.length>1)float(s,all.pop(),t.dir*.25,.24,0);
      turnTo(t,'loose');
    }
    const gap=f.c.z-f.d;
    // After a long wait they use their dandelions to skip just this
    // tread. Keep the button out until a real hand sets it again.
    if(t.time>13&&!f.fixed){
      // Keep the far socket out of the rescue interval.
      // Compare progress on its own edge or they jump again on landing.
      const edge=f.part.edge,n=f.part.list.length,end=(f.at+1)/n;
      for(const a of s.folk){
        a.hold=false;
        if(a.mode==='taken'||a.mode==='walk'&&a.edge===edge&&a.u>=f.at/n-.01&&a.u<end){
          a.from.copy(a.p);a.age=a.roll=a.inset=0;a.mode='return';a.edge=edge;
          a.u=Math.min(1,end+.01);
        }
      }
      t.riders.length=0;t.watch=null;
      return;
    }
    for(const a of s.folk){
      a.hold=false;
      if(a.mode==='walk'&&a.p.z<gap&&a.p.z>gap-.05)a.hold=true;
    }
    for(const a of on(s,f)){leave(s,a,'taken');a.ride=a.u;t.riders.push(a)}
    const q=turned(f),cos=Math.cos(q),sin=Math.sin(q),shut=f.part.closed&&f.fixed;
    t.riders=t.riders.filter(a=>{
      if(a.mode!=='taken')return false;
      a.age+=dt;place(a.edge,a.ride,at);
      const x=at.x-f.c.x,z=at.z-f.c.z;
      a.p.set(f.c.x+x*cos+z*sin,at.y+.004*(f.up??0),f.c.z+z*cos-x*sin);a.yaw=q;
      // Arms out while it moves, and calling once it stands still.
      a.roll=clamp(-f.speed*.10,-.3,.3)+.05*Math.sin(s.clock*7+a.id);
      if(Math.abs(f.speed)<.3&&Math.floor((a.age+a.id*.9)/3.2)!==Math.floor((a.age+a.id*.9-dt)/3.2)){a.wave=.9;s.emit('hello',a.p,a.type)}
      if(!shut)return true;
      a.mode='walk';a.age=0;a.u=a.ride;a.roll=0;a.helped=true;a.wait=0;return false;
    });
    if(shut&&supported(f.part.edge)){
      for(const a of s.folk)a.hold=false;
      t.watch=null;turnTo(t,t.count<TWICE?'again':'done');
    }
  },
};
