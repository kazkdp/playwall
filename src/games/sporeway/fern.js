import { V,clamp,ease } from './layout.js';

// A giant fiddlehead rooted in the departure bank. Stroke or pull it out and
// it unrolls. Left alone it curls up again, until an acorn holds the tip.
export const RIBS=49;
const last=RIBS-1,steps=192,gap=.05;
const a=V();
export function fern(layout,start,end){
  const {floor,stageX,y,depth}=layout;
  const base=V(stageX,Math.max(floor+.2,y-.2),depth*.56);
  // The acorn sits beside the lane, on the side the player reaches from.
  const hold=V(end.x-layout.sign*.072,end.y+.018,end.z+.02);
  const f={start,end,hold,length:end.z-start.z,open:0,shown:0,speed:0,rest:0,load:0,shy:0,wave:9,pinned:false,centre:V(),
    x:Array.from({length:RIBS},()=>V()),lip:V(),tick:0,
    acorn:{base,pos:base.clone(),held:0,home:true,recover:false,focus:0,spin:0,node:0}};
  curl(f);
  return f;
}
export const unrolled=f=>f.length*(.1+.9*f.shown);
// Walk along the stem. Past the unrolled part, the bend tightens into a coil.
export function curl(f){
  const u=unrolled(f),d=f.length/steps,n=steps/last;
  let y=0,z=0,angle=0,cy=0,cz=0,count=0;
  for(let i=0;i<=steps;i++){
    const s=i*d;
    if(i%n===0){
      const t=s/f.length;
      f.x[i/n].set(f.start.x,f.start.y+y+(.028-.05*f.load)*Math.sin(Math.PI*t)*f.shown,f.start.z+z);
    }
    if(s<=u)f.lip.set(f.start.x,f.start.y+y,f.start.z+z);
    else{cy+=y;cz+=z;count++}
    const left=f.length-s,r=Math.sqrt(left*gap/Math.PI+.0003);
    angle+=d/r*ease((s-u)/.07);
    y+=Math.sin(angle)*d;z+=Math.cos(angle)*d;
  }
  if(count>4)f.centre.set(f.start.x,f.start.y+cy/count,f.start.z+cz/count);
  else f.centre.copy(f.x[last]);
  f.radius=Math.sqrt(Math.max(0,f.length-u)*gap/Math.PI)+.03;
}
export function sampleFern(f,u,out){
  const k=clamp(u,0,1)*last,j=Math.min(last-1,Math.floor(k));
  out.lerpVectors(f.x[j],f.x[j+1],k-j);
  return out;
}
const hum=(f,h)=>{
  a.copy(h.contact??h.p);
  return Math.max(0,a.distanceTo(f.centre)-f.radius);
};
export function unroll(s,dt){
  const f=s.track.fern,c=f.acorn,span=f.length*.9;
  f.wave+=dt;
  let drive=0,touched=false,near=0;
  for(const h of s.palms){
    if(h.held&&!h.grip){
      const it=h.held;it.held&=~h.bit;h.held=null;
      if(it===c)c.home=false;
    }
    if(!h.seen||h.locked)continue;
    if(h.press&&!h.held&&!h.passenger){
      if(!f.pinned&&h.contact.distanceTo(c.pos)<.085){
        h.held=c;c.held|=h.bit;c.home=false;h.offset.subVectors(c.pos,h.contact);h.buzz?.(.08,18);s.emit('rustle',c.pos);
      }else if(!f.pinned&&hum(f,h)<.05){
        h.held=f.grasp??={held:0,recover:false};f.grasp.held|=h.bit;
        h.pull=h.contact.z-f.lip.z;s.emit('rustle',f.lip);h.buzz?.(.08,18);
      }
    }
    if(f.pinned||h.held===c)continue;
    const close=hum(f,h);
    near=Math.max(near,ease(1-close/.16));
    if(h.held===f.grasp&&f.grasp){
      // The unrolling speed is capped, so a tracking jump needs no new grip.
      // The curl stays between the fingers and rolls along with them.
      const goal=h.contact.z-h.pull;
      // Near the far bank the curl settles fully open instead of hovering.
      drive=goal>f.end.z-.09?Math.max(.5,(1-f.open)*9):clamp((goal-f.lip.z)*13/span,-3,3);touched=true;
    }else if(!h.grip&&close<.045&&h.velocity.z>.05){
      drive=Math.max(drive,Math.min(1.6,h.velocity.z*.95/span));touched=true;
    }
  }
  if(f.pinned)f.open=Math.min(1,f.open+dt*.8);
  else{
    // Rest for a breath, then creep back like something half asleep.
    f.rest=touched?0:f.rest+dt;
    const goal=touched?drive:f.open>0&&f.rest>1.8?-.085*ease((f.rest-1.8)/1.4):0;
    f.speed+=(goal-f.speed)*(1-Math.exp(-dt*(touched?18:9)));
    f.open=clamp(f.open+f.speed*dt,0,1);
    if(f.open===0||f.open===1&&f.speed>0)f.speed=0;
    if(f.open>.955&&f.speed>=0)f.open=Math.min(1,f.open+dt*.4);
  }
  f.shy+=((f.pinned||touched?0:near)-f.shy)*(1-Math.exp(-dt*7));
  f.shown=clamp(f.open+.035*f.shy*(1-f.open)*(1+.35*Math.sin(s.clock*6)),0,1);
  const tick=Math.floor(f.shown*16);
  if(tick>f.tick)s.emit(tick===16?'flower':'rustle',f.lip);
  f.tick=tick;
  let weight=0;
  for(const b of s.folk)if(b.mode==='walk'&&b.edge.live)weight+=b.spec.mass;
  f.load+=(Math.min(1.3,weight*.24)-f.load)*(1-Math.exp(-dt*6));
  curl(f);

  c.focus+=((c.held?1:0)-c.focus)*(1-Math.exp(-dt*8));c.spin=Math.max(0,c.spin-dt*2.6);
  f.ready=!f.pinned&&f.open>(f.ready?.9:.95);
  if(f.pinned){c.pos.copy(f.hold);return}
  const h=s.palms.find(h=>h.held===c);
  if(h){
    if(c.recover){c.recover=false;h.offset.setLength(Math.min(.03,h.offset.length()))}
    if(!h.seen)return;
    a.addVectors(h.contact,h.offset);
    const d=a.distanceTo(f.hold);
    if(f.ready&&d<.16)a.lerp(f.hold,.75*ease(1-d/.16));
    c.pos.lerp(a,1-Math.exp(-dt*34));c.pos.y=Math.max(s.layout.floor+.04,c.pos.y);
    if(f.ready&&c.pos.distanceTo(f.hold)<.05){
      f.pinned=true;f.wave=0;c.spin=1;c.held=0;h.held=null;h.press=false;h.buzz?.(.6,48);
      for(const o of s.palms)if(o.held===f.grasp)o.held=null;
      s.emit('click',f.hold,3);s.emit('tight',f.lip);
      s.track.edges[0].linked=true;
    }
  }else if(!c.home){
    c.pos.lerp(c.base,1-Math.exp(-dt*5));
    if(c.pos.distanceTo(c.base)<.003){c.pos.copy(c.base);c.home=true}
  }
}
