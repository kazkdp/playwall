import { V,clamp,ease } from './layout.js';

// A mat of little logs is rolled up under the far lip. A snail shell beside
// it is the crank: turn it, either way, and the mat winds out across the gap.
// A ratchet keeps whatever has been won. When the end lies on the far bank
// the mat still hangs slack, and the last half turn draws it tight.
export const KNOTS=73,CRANK=.072;
const last=KNOTS-1,CORE=.040,WIND=.0185/(Math.PI*2),TURNS=2.4,TIGHT=Math.PI*.75,beads=17,a=V(),p0=V();
const turned=l=>(Math.sqrt(CORE*CORE+2*WIND*Math.max(0,l))-CORE)/WIND;
const wrap=q=>Math.atan2(Math.sin(q),Math.cos(q));
export function winder(layout,start,end){
  const span=end.z-start.z,length=span+.11,full=turned(length-.03),R=CORE+WIND*full;
  const inward=-layout.sign,lip=V(end.x,end.y-.006,end.z-.012),drum=V(end.x,lip.y-R-.030,lip.z-R*.62);
  const w={start,end,span,length,lip,drum,radius:R+.012,full,inward,out:0,slack:1,turn:.9,speed:0,held:0,recover:false,
    wound:0,fixed:false,focus:0,wave:9,rest:0,click:0,roll:full,tip:V(),knob:V(),
    shell:V(end.x+inward*.172,end.y+.122,end.z+.004),
    x:Array.from({length:KNOTS},()=>V()),y:new Float32Array(beads),v:new Float32Array(beads),bob:0,bv:0};
  lay(w);return w;
}
// 0 at the near bank, 1 at the far one, where the mat comes from.
export function sampleMat(w,u,out){
  out.lerpVectors(w.start,w.end,u);
  const k=clamp(u,0,1)*(beads-1),j=Math.min(beads-2,Math.floor(k)),q=4*u*(1-u);
  out.y+=w.y[j]+(w.y[j+1]-w.y[j])*(k-j)-.045*q*w.slack;return out;
}
const path=Array.from({length:54},()=>V()),dist=new Float32Array(54);
// Nodes run from the free end back into the roll.
function lay(w){
  const n=path.length,reach=w.span*w.out+.012,r=CORE+WIND*w.roll;
  for(let i=0;i<n;i++){
    const q=path[i];
    if(i<n-6){
      const t=i/(n-7),z=w.lip.z-reach*(1-t);
      if(w.out>=.999)sampleMat(w,clamp(1-(1-t)*1.008,0,1),q).setZ(z);
      else{
        // Held only at one end, it bows a little and nods as it goes.
        q.set(w.end.x,w.end.y,z);const k=reach*(1-t);
        q.y+=.016*Math.sin(Math.PI*(1-t))*w.out-(.05*w.out+w.bob)*(k/w.span)**2;
      }
      q.y-=.0065;
    }else{
      // Over the lip and down onto the front of the roll.
      const t=(i-(n-7))/6;q.set(w.end.x,w.lip.y-.0065,w.lip.z);
      a.set(w.drum.x,w.drum.y+r*Math.sin(.9),w.drum.z+r*Math.cos(.9));
      p0.set(w.end.x,w.lip.y-.012,w.lip.z+.024);
      q.multiplyScalar((1-t)**2).addScaledVector(p0,2*t*(1-t)).addScaledVector(a,t*t);
    }
  }
  dist[0]=0;for(let i=1;i<n;i++)dist[i]=dist[i-1]+path[i].distanceTo(path[i-1]);
  const free=Math.min(w.length-.02,dist[n-1]),on=w.length-free;w.roll=turned(on);
  let j=0;
  for(let i=0;i<=last;i++){
    const s=i/last*w.length,x=w.x[i];
    if(s<=free){while(j<n-2&&dist[j+1]<s)j++;x.lerpVectors(path[j],path[j+1],clamp((s-dist[j])/(dist[j+1]-dist[j]||1),0,1))}
    else{
      const q=turned(w.length-s),e=CORE+WIND*q,ang=.9-(w.roll-q);
      x.set(w.drum.x,w.drum.y+e*Math.sin(ang),w.drum.z+e*Math.cos(ang));
    }
  }
  w.tip.copy(w.x[0]);
  w.knob.set(w.shell.x+w.inward*.050,w.shell.y+CRANK*Math.cos(w.turn),w.shell.z+CRANK*Math.sin(w.turn));
}
const bearing=(w,p)=>Math.atan2(p.z-w.shell.z,p.y-w.shell.y);
export function wind(s,dt){
  const w=s.track.winder;w.wave+=dt;
  for(const h of s.palms){
    if(h.held===w&&(!h.grip||h.lost>.14)){w.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||!h.press||h.held||h.passenger||w.fixed)continue;
    a.subVectors(h.contact,w.shell);
    const d=Math.min(h.contact.distanceTo(w.knob)-.02,Math.hypot(Math.max(0,Math.hypot(a.y,a.z)-.105),Math.max(0,Math.abs(a.x)-.045)));
    if(d<.05){h.held=w;w.held|=h.bit;h.twist=wrap(w.turn-bearing(w,h.contact));h.buzz?.(.1,20);s.emit('rustle',w.knob)}
  }
  let want=0,hands=0;
  for(const h of s.palms)if(h.held===w&&h.seen){
    if(w.recover||Math.hypot(h.contact.y-w.shell.y,h.contact.z-w.shell.z)<.022){h.twist=wrap(w.turn-bearing(w,h.contact));continue}
    want+=wrap(bearing(w,h.contact)+h.twist-w.turn);hands++;
  }
  w.recover=false;
  w.focus+=((w.held?1:0)-w.focus)*(1-Math.exp(-dt*8));w.rest=w.held||w.fixed?0:w.rest+dt;
  w.speed+=((hands?clamp(want/hands*18,-9,9):0)-w.speed)*(1-Math.exp(-dt*(hands?24:11)));
  const by=w.speed*dt;w.turn+=by;
  // Small shakes of a hand that only holds it do not count as turning.
  const won=!w.fixed&&hands&&Math.abs(w.speed)>.35?Math.abs(by):0;
  w.wound+=won;w.click+=won;
  if(w.click>.42){w.click=0;s.emit('lock',w.shell);for(const h of s.palms)if(h.held===w)h.buzz?.(.12,12)}
  const was=w.out,goal=Math.min(1,w.wound/(TURNS*Math.PI*2));
  w.out+=(goal-w.out)*(1-Math.exp(-dt*16));if(goal===1&&w.out>.997)w.out=1;
  if(was<1&&w.out===1){s.emit('bounce',w.start,'brown');for(let i=1;i<beads-1;i++)w.v[i]-=.3*Math.sin(Math.PI*i/(beads-1))}
  const tight=clamp((w.wound-TURNS*Math.PI*2)/TIGHT,0,1);
  if(!w.fixed&&w.out===1&&tight===1){
    w.fixed=true;w.held=0;w.wave=0;
    for(const h of s.palms)if(h.held===w){h.held=null;h.press=false;h.buzz?.(.7,54)}
    for(let i=1;i<beads-1;i++)w.v[i]+=.5*Math.sin(Math.PI*i/(beads-1));
    s.emit('click',w.shell,3);s.emit('tight',w.start);s.track.edges[0].linked=true;
  }
  w.slack+=((w.out<1?1:w.fixed?.12:1-.75*tight)-w.slack)*(1-Math.exp(-dt*13));
  w.bv+=(-w.bob*120-w.bv*7+(w.out-was)/Math.max(dt,.001)*1.1)*dt;w.bob=clamp(w.bob+w.bv*dt,-.05,.05);
  for(let i=1;i<beads-1;i++){
    const u=i/(beads-1);let to=0;
    if(w.fixed)for(const m of s.folk)if(m.mode==='walk'&&m.edge===s.track.edges[0])to-=.020*Math.sqrt(m.spec.mass)*Math.min(u,m.u)*(1-Math.max(u,m.u));
    w.v[i]+=((to-w.y[i])*900-w.v[i]*8+(w.y[i-1]+w.y[i+1]-2*w.y[i])*2400)*dt;
  }
  for(let i=1;i<beads-1;i++)w.y[i]=clamp(w.y[i]+w.v[i]*dt,-.05,.04);
  lay(w);
}
