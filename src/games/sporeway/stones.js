import { V,clamp,ease } from './layout.js';

// Young toadstools sit low in the gap with their caps still folded. Pull one
// up by its cap and it grows and opens into a stepping stone. It stays where
// it is left. At the top it can be twisted, and lining the pale band on its
// cap up with the way across locks it. Once all stand, they hop over.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// The band looks the same from both ends, so either way round will do.
export const askew=f=>wrap(f.angle*2)/2;
const DOME=.014;
export function stones(layout,start,end){
  const span=end.z-start.z,n=clamp(Math.round(span/.37),1,4),d=span/n,r=Math.min(.155,d/2-.032);
  const low=Math.min(.29,(start.y-layout.floor)*.5);
  return {start,end,span,r,d,low,closed:false,wave:9,list:Array.from({length:n},(_,i)=>({i,c:V(start.x,start.y,start.z+d*(i+.5)),
    r,low,up:.06*(i%3),speed:0,angle:(i%2?-1:1)*1.05,spin:0,ready:false,fixed:false,held:0,recover:false,focus:0,wave:9,rest:0,
    dip:0,push:0,tick:0,turned:0}))};
}
// How far below its place the cap is now.
export const sunk=f=>f.low*(1-f.up)+f.dip;
export const spread=f=>.56+.44*ease((f.up-.15)/.85);
export function sampleStones(t,u,out){
  out.lerpVectors(t.start,t.end,u);
  const along=clamp(u,0,1)*t.span,i=Math.min(t.list.length-1,Math.floor(along/t.d)),f=t.list[i],off=along-(i+.5)*t.d,q=Math.abs(off)/t.r;
  if(q<=1)out.y+=DOME*(1-q*q)-f.dip;
  else{
    // A hop over the gap. Half of it belongs to either cap.
    const edge=t.d/2-t.r,bank=i===0&&off<0||i===t.list.length-1&&off>0,k=(Math.abs(off)-t.r)/(bank?edge:2*edge);
    out.y+=(bank?.11:.12)*Math.min(.2,edge*3)*4*k*(1-k);
  }
  return out;
}
const heading=h=>Math.atan2(h.forward.x,h.forward.z);
const bearing=(f,h)=>Math.atan2(h.contact.x-f.c.x,h.contact.z-f.c.z);
// The cap is domed, so a pinch anywhere on it or just beside it counts.
const reachTo=(f,p)=>{const y=f.c.y-sunk(f),w=f.r*spread(f);return Math.hypot(Math.max(0,Math.hypot(p.x-f.c.x,p.z-f.c.z)-w),Math.max(0,Math.abs(p.y-y+.015)-.03))};
export function pop(s,dt){
  const t=s.track.stones;t.wave+=dt;
  for(const h of s.palms){
    const f=h.held;
    if(f&&(!h.grip||h.lost>.14)){f.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||!h.press||h.held||h.passenger)continue;
    let best=.05,found=null;
    for(const f of t.list)if(!f.fixed){const d=reachTo(f,h.contact);if(d<best){best=d;found=f}}
    if(!found)continue;
    h.held=found;found.held|=h.bit;found.recover=true;h.buzz?.(.1,20);s.emit('rustle',h.contact);
  }
  for(const f of t.list){
    f.wave+=dt;
    const h=s.palms.find(h=>h.held===f&&h.seen);
    f.focus+=((f.held?1:0)-f.focus)*(1-Math.exp(-dt*8));
    f.rest=f.held?0:f.rest+dt;
    if(h&&f.recover){f.recover=false;h.pull=f.c.y-sunk(f)-h.contact.y;h.turn=heading(h);h.round=bearing(f,h);f.wrist=f.orbit=0;f.from=f.angle}
    if(h&&!f.fixed){
      const goal=clamp(1-(f.c.y-h.contact.y-h.pull)/f.low,0,1);
      // Once it is up a notch holds it there, so a twist cannot drop it.
      if(!f.ready){
        f.speed+=(clamp((goal-f.up)*16,-4,4)-f.speed)*(1-Math.exp(-dt*22));f.up=clamp(f.up+f.speed*dt,0,1);
        if(f.up>.975){f.up=1;f.ready=true;f.speed=0;f.recover=true;s.emit('lean',f.c);h.buzz?.(.35,30)}
      }else{
        // Turn the wrist or walk the hand round the rim, whichever is more.
        const w=heading(h),o=bearing(f,h),off=Math.hypot(h.contact.x-f.c.x,h.contact.z-f.c.z);
        f.wrist+=wrap(w-h.turn);h.turn=w;
        if(off>Math.min(.045,f.r*.38))f.orbit+=wrap(o-h.round);h.round=o;
        const by=Math.abs(f.orbit)>Math.abs(f.wrist*1.25)?f.orbit:f.wrist*1.25;
        f.spin+=(clamp(wrap(f.from+by-f.angle)*18,-7,7)-f.spin)*(1-Math.exp(-dt*24));
        const was=f.angle;f.angle+=f.spin*dt;f.turned+=Math.abs(f.angle-was);
        if(f.turned>.22){f.turned=0;s.emit('lock',f.c)}
        if(Math.abs(askew(f))<.12){
          f.fixed=true;f.ready=false;f.held=0;h.held=null;h.press=false;f.wave=0;h.buzz?.(.65,50);
          s.emit('click',f.c,t.list.filter(q=>q.fixed).length);f.push=.16;
        }
      }
      const tick=Math.floor(f.up*9);if(tick!==f.tick){f.tick=tick;s.emit('step',f.c,'puff')}
    }else{f.speed*=Math.exp(-dt*12);f.spin*=Math.exp(-dt*9);if(!f.fixed&&f.ready)f.angle+=f.spin*dt}
    if(f.fixed){const k=askew(f);f.angle-=k*(1-Math.exp(-dt*18))}
    // Landing feet press the cap down a little and it springs back.
    let weight=0;
    for(const m of s.folk)if(m.mode==='walk'&&m.edge===s.track.edges[0]&&Math.abs(m.p.z-f.c.z)<f.r)weight+=m.spec.mass;
    f.push+=((Math.min(4,weight)*.0022-f.dip)*190-f.push*9)*dt;f.dip+=f.push*dt;
  }
  if(!t.closed&&t.list.every(f=>f.fixed)){
    const mid=t.list[t.list.length>>1].c;
    t.closed=true;t.wave=0;s.track.edges[0].linked=true;s.emit('tight',mid);s.emit('flower',mid);
  }
}
// The top of a cap under a point, for whoever is set down on it.
export const capTop=(f,x,z)=>{const q=Math.min(1,Math.hypot(x,z)/(f.r*spread(f)));return f.c.y-sunk(f)+DOME*(1-q*q)+.002};
