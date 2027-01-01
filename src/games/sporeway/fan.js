import { V,clamp,ease } from './layout.js';

// A great folding fan stands in the gap, shut. Sweep the tassel on its end
// down to a bank and both halves open together, a tread on the tip of every
// rib. It stays where it is left, and the hand that brings it home hooks it.
export const RIBS=15,mid=RIBS>>1;
const a=V();
// Even when shut the ribs are not quite on top of each other.
const SHUT=.085;
export function fan(layout,start,end){
  const half=(end.z-start.z)/2,deep=Math.min(.62,start.y-layout.floor-.16),hub=V(start.x,start.y-deep,start.z+half);
  const rise=Math.min(.055,half*.09),f={start,end,hub,half,deep,rise,inward:-layout.sign,open:0,speed:0,held:0,recover:false,
    fixed:false,focus:0,wave:9,rest:0,tick:0,near:0,angle:[],long:[],tilt:[],dip:new Float32Array(RIBS),push:new Float32Array(RIBS),
    bend:new Float32Array(RIBS),knob:[V(),V()],sway:0};
  for(let i=0;i<RIBS;i++){
    const z=(i-mid)/mid*half*(1-.5/RIBS),y=deep+rise*(1-(z/half)**2);
    f.angle.push(Math.atan2(z,y));f.long.push(Math.hypot(z,y));f.tilt.push(Math.atan2(-2*rise*z/half/half,1));
  }
  place(f);return f;
}
export const turnOf=(f,i)=>f.angle[i]*(SHUT+(1-SHUT)*f.open);
function tip(f,i,out,extra=0){
  const q=turnOf(f,i),l=f.long[i]-f.dip[i]+extra;
  return out.set(f.hub.x,f.hub.y+l*Math.cos(q),f.hub.z+l*Math.sin(q));
}
function place(f){
  for(const k of [0,1]){tip(f,k?RIBS-1:0,f.knob[k],-.005);f.knob[k].x+=f.inward*.085}
}
export function sampleFan(f,u,out){
  out.lerpVectors(f.start,f.end,u);
  const z=(u*2-1),k=clamp(u,0,1)*(RIBS-1),i=Math.round(k);
  out.y+=f.rise*(1-z*z)-f.dip[i]*(f.fixed?1:0);return out;
}
const bearing=(f,p)=>Math.atan2(p.z-f.hub.z,Math.max(.05,p.y-f.hub.y));
export function sweep(s,dt){
  const f=s.track.fan,last=f.angle[RIBS-1];f.wave+=dt;
  for(const h of s.palms){
    if(h.held===f&&(!h.grip||h.lost>.14)){f.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||!h.press||h.held||h.passenger||f.fixed)continue;
    // Either tassel, or the edge of the outer rib that it hangs from.
    let best=.06,side=0;
    for(const k of [0,1]){
      let d=h.contact.distanceTo(f.knob[k])-.022;
      for(const r of [-.10,-.22])d=Math.min(d,h.contact.distanceTo(tip(f,k?RIBS-1:0,a,r))+.005);
      // Shut, both are together. Take the one that leads to the nearer bank.
      if(d<best-.0001||d<best+.02&&side&&h.contact.z>f.hub.z&&k){best=d;side=k?1:-1}
    }
    if(!side)continue;
    h.held=f;f.held|=h.bit;h.side0=side;h.twist=side*turnOf(f,RIBS-1)-bearing(f,h.contact);h.buzz?.(.1,20);s.emit('rustle',h.contact);
  }
  let want=0,hands=0;
  for(const h of s.palms)if(h.held===f&&h.seen){
    if(f.recover)h.twist=h.side0*turnOf(f,RIBS-1)-bearing(f,h.contact);
    const q=bearing(f,h.contact)+h.twist;
    // While it is shut a pull to either side opens it.
    if(f.open<.06&&q*h.side0<-.03){h.side0*=-1;h.twist=h.side0*turnOf(f,RIBS-1)-bearing(f,h.contact)}
    want+=(Math.abs(q)*Math.sign(q*h.side0)/last-SHUT)/(1-SHUT);hands++;
  }
  f.recover=false;
  f.focus+=((hands?1:0)-f.focus)*(1-Math.exp(-dt*8));f.rest=hands||f.fixed?0:f.rest+dt;
  const was=f.open;
  if(!f.fixed){
    f.speed+=((hands?clamp((want/hands*1.01-f.open)*15,-3,3):0)-f.speed)*(1-Math.exp(-dt*(hands?22:9)));
    f.open=clamp(f.open+f.speed*dt,0,1);
  }
  f.near=ease((f.open-.82)/.16);
  const tick=Math.floor(f.open*RIBS);if(tick!==f.tick){if(tick>f.tick)s.emit('lock',f.knob[1]);f.tick=tick}
  if(!f.fixed&&hands&&f.open>.985){
    f.fixed=true;f.open=1;f.speed=0;f.wave=0;
    for(const h of s.palms)if(h.held===f){h.held=null;h.press=false;h.buzz?.(.7,52);s.emit('click',f.knob[h.side0>0?1:0],3)}
    f.held=0;s.track.edges[0].linked=true;s.emit('tight',f.hub);
    for(let i=0;i<RIBS;i++)f.push[i]=.12*Math.abs(i-mid)/mid;
  }
  // The silk trails behind a quick sweep.
  f.sway+=(clamp((f.open-was)/Math.max(dt,.001)*.06,-.08,.08)-f.sway)*(1-Math.exp(-dt*9));
  // Every tread gives under a foot like a piano key.
  for(let i=0;i<RIBS;i++){
    let load=0;const z=f.hub.z+f.long[i]*Math.sin(f.angle[i]);
    for(const m of s.folk)if(m.mode==='walk'&&m.edge===s.track.edges[0]){
      const d=Math.abs(m.p.z-z)/(f.half/mid);if(d<1)load+=m.spec.mass*(1-d);
    }
    f.push[i]+=((Math.min(1.6,load)*.0065-f.dip[i])*420-f.push[i]*13)*dt;f.dip[i]+=f.push[i]*dt;
  }
  place(f);
}
