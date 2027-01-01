import { V,clamp,ease } from './layout.js';

// One long rope on a reel under the near bank. Take the loop at its end, pull
// it across and drop it over the bollard on the far side: that draws it tight,
// and the mushrooms walk over it like a tightrope. The rope never stretches.
// Whatever is paid out leaves the reel, which gets thinner as it turns.
export const KNOTS=73,THICK=.0145,LOOP=.032;
const last=KNOTS-1,CORE=.036,WIND=THICK*2.06/(Math.PI*2),beads=17;
const a=V(),b=V(),p0=V(),p1=V();
// Length wound on after turning by q, and the other way round.
const wound=q=>CORE*q+WIND*q*q/2;
const turned=l=>(Math.sqrt(CORE*CORE+2*WIND*Math.max(0,l))-CORE)/WIND;
export function rope(layout,start,end){
  const inward=-layout.sign,span=end.z-start.z;
  // The roller on the lip, and the groove the rope leaves by at the far one.
  const lip=V(start.x,start.y-THICK,start.z+.012),far=V(end.x,end.y-THICK,end.z);
  const post=V(end.x+inward*.088,end.y+.040,end.z+Math.min(.062,layout.sill*.4));
  const need=.2+span*1.05+far.distanceTo(post),length=need+wound(Math.PI*2*1.6);
  const full=turned(length-.34),R=CORE+WIND*full;
  const reel=V(start.x,lip.y-R-.045,lip.z+R+.004);
  const l={start,end,inward,span,lip,far,post,reel,length,radius:R+THICK,full,spin:full,
    x:Array.from({length:KNOTS},()=>V()),ring:V(),rest:V(lip.x,lip.y-.15,lip.z+.02),vel:V(),lay:V(0,-1,0),
    held:0,recover:false,hooked:false,near:0,focus:0,wave:9,sag:.03,idle:0,tick:0,seat:0,
    y:new Float32Array(beads),v:new Float32Array(beads)};
  l.ring.copy(l.rest);
  lay(l);return l;
}
const dip=(l,u)=>{const k=clamp(u,0,1)*(beads-1),j=Math.min(beads-2,Math.floor(k));return l.y[j]+(l.y[j+1]-l.y[j])*(k-j)};
// The line that feet follow, from lip to lip along the top of the rope.
export function sampleRope(l,u,out){
  out.lerpVectors(l.start,l.end,u);
  out.y+=dip(l,u)-4*l.sag*u*(1-u);return out;
}
const path=Array.from({length:60},()=>V()),dist=new Float32Array(60);
function lay(l){
  // The free part: off the back of the reel, over the roller, then out.
  const tail=b.copy(l.ring).addScaledVector(l.lay,-LOOP),n=path.length;
  const r=CORE+WIND*l.spin;
  path[0].set(l.reel.x,l.reel.y,l.reel.z-r);
  p0.copy(l.lip).add(a.set(0,THICK*.2,-.010));
  const out=tail.distanceTo(l.lip);
  for(let i=1;i<n;i++){
    if(i<6){path[i].lerpVectors(path[0],p0,i/5);continue}
    const t=(i-5)/(n-6),q=path[i];
    // Before it is hooked the rope hangs in a curve from lip to hand.
    q.lerpVectors(l.lip,tail,t);q.y-=4*l.sag*t*(1-t)*Math.min(1,out/.5);
    if(l.seat>0){
      const u=t<.94?t/.94:1,k=(t-.94)/.06;
      if(t<.94){sampleRope(l,u,p1);p1.y-=THICK}else p1.lerpVectors(l.far,tail,k);
      q.lerp(p1,l.seat);
    }
  }
  dist[0]=0;for(let i=1;i<n;i++)dist[i]=dist[i-1]+path[i].distanceTo(path[i-1]);
  const on=Math.max(0,l.length-dist[n-1]);
  l.spin=turned(on);
  let j=0;
  for(let i=0;i<=last;i++){
    const s=i/last*l.length,x=l.x[i];
    if(s<on){
      const q=turned(s),w=CORE+WIND*q,ang=q-l.spin;
      // The end that leaves the reel points up at its back.
      x.set(l.reel.x,l.reel.y+w*Math.sin(ang),l.reel.z-w*Math.cos(ang));
    }else{
      const d=s-on;while(j<n-2&&dist[j+1]<d)j++;
      x.lerpVectors(path[j],path[j+1],clamp((d-dist[j])/(dist[j+1]-dist[j]||1),0,1));
    }
  }
}
export function unwind(s,dt){
  const l=s.track.rope;l.wave+=dt;
  for(const h of s.palms){
    if(h.held===l&&(!h.grip||h.lost>.14)){l.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||!h.press||h.held||h.passenger||l.hooked)continue;
    // The loop, or the last stretch of rope before it.
    let d=h.contact.distanceTo(l.ring)-.02;
    for(let i=last-5;i<=last;i++)d=Math.min(d,h.contact.distanceTo(l.x[i]));
    if(d<.06){h.held=l;l.held|=h.bit;h.offset.subVectors(l.ring,h.contact).clampLength(0,.025);h.buzz?.(.1,20);s.emit('rustle',l.ring)}
  }
  const h=s.palms.find(h=>h.held===l);
  l.focus+=((h?1:0)-l.focus)*(1-Math.exp(-dt*8));l.idle=h||l.hooked?0:l.idle+dt;
  if(l.hooked){
    l.ring.lerp(l.post,1-Math.exp(-dt*24));l.near=1;
    l.seat+=(1-l.seat)*(1-Math.exp(-dt*11));l.sag+=(.004-l.sag)*(1-Math.exp(-dt*9));
  }else if(h?.seen){
    a.addVectors(h.contact,h.offset);
    // It cannot be pulled out further than there is rope.
    a.sub(l.lip).clampLength(0,l.span+.16).add(l.lip);
    const away=a.distanceTo(l.post);
    l.near=ease(1-away/.14);a.lerp(l.post,.6*l.near);
    l.ring.lerp(a,1-Math.exp(-dt*28));l.vel.setScalar(0);
    l.sag+=(.03+.05*clamp(l.ring.distanceTo(l.lip)/l.span,0,1)-l.sag)*(1-Math.exp(-dt*5));
    if(l.ring.distanceTo(l.post)<.045){
      l.hooked=true;l.held=0;h.held=null;h.press=false;l.wave=0;h.buzz?.(.7,56);
      // The jolt runs along the rope and dies down.
      for(let i=1;i<beads-1;i++)l.v[i]+=.55*Math.sin(Math.PI*i/(beads-1));
      s.emit('click',l.post,3);s.emit('tight',l.far);s.track.edges[0].linked=true;
    }
  }else{
    // Let go, it reels itself in and waits under the lip again.
    l.near=0;l.vel.addScaledVector(a.subVectors(l.rest,l.ring).multiplyScalar(26).addScaledVector(l.vel,-6.5),dt);
    l.ring.addScaledVector(l.vel,dt);l.sag+=(.03-l.sag)*(1-Math.exp(-dt*5));
    for(const o of s.palms)if(o.seen&&!o.grip&&o.p.distanceTo(l.ring)<.07&&o.velocity.length()>.08)l.vel.lerp(o.velocity,.1);
  }
  // The loop trails its rope in the hand and lies flat over the bollard.
  if(l.hooked)a.subVectors(l.post,l.far).setY(0).normalize();
  else{a.subVectors(l.ring,l.lip).normalize();if(!h)a.lerp(b.set(0,-1,0),.8);a.lerp(b.set(l.inward*.6,0,.8),l.near*.8).normalize()}
  l.lay.lerp(a,1-Math.exp(-dt*13)).normalize();
  // Every walker presses a shallow V into the rope, and it springs back.
  for(let i=1;i<beads-1;i++){
    const u=i/(beads-1);let goal=0;
    if(l.hooked)for(const m of s.folk)if(m.mode==='walk'&&m.edge===s.track.edges[0])goal-=.030*Math.sqrt(m.spec.mass)*Math.min(u,m.u)*(1-Math.max(u,m.u));
    l.v[i]+=((goal-l.y[i])*900-l.v[i]*7+(l.y[i-1]+l.y[i+1]-2*l.y[i])*2400)*dt;
  }
  for(let i=1;i<beads-1;i++)l.y[i]=clamp(l.y[i]+l.v[i]*dt,-.06,.05);
  const was=l.spin;lay(l);
  l.tick+=Math.abs(l.spin-was);if(l.tick>.7){l.tick=0;s.emit('lock',l.reel)}
}
