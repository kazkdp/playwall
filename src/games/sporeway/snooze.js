import { V,clamp,ease } from './layout.js';
import { NODES } from './links.js';

// A caterpillar naps in a coil on a toadstool. Tickle it and it stretches,
// giggling, until it can hold on to the far bank. It gets sleepy again while
// the party walks over its back, and another tickle perks it up.
export const GIRTH=.047;
const last=NODES-1,a=V(),b=V(),up=V(0,1,0);
export function caterpillar(layout,start,end){
  const inward=-layout.sign,span=end.z-start.z,ring=Math.min(.088,span*.2);
  const bed=V(start.x+inward*.02,Math.max(layout.floor+.2,start.y-.17),start.z+Math.min(.27,span*.45));
  const c={start,end,inward,span,ring,bed,joy:0,stretch:0,speed:0,awake:1,rest:0,giggle:0,laugh:0,wiggle:0,load:0,
    attached:false,wave:9,held:0,recover:false,empty:0,clock:0,girth:1.16,
    coil:[],line:[],x:Array.from({length:NODES},()=>V()),side:Array.from({length:NODES},()=>V(1,0,0)),head:V()};
  for(let i=0;i<=last;i++){
    const t=i/last,q=-.5*inward+t*Math.PI*2*1.12,r=ring*(1-.32*t*t);
    c.coil.push(V(bed.x+r*Math.sin(q),bed.y+GIRTH*1.1+Math.max(0,t-.8)*.19,bed.z+r*Math.cos(q)));
    // Stretched out, the tail holds on under one lip, the chin on the other.
    const z=start.z+(span+.02)*Math.min(1,t/.93)-.01,x=start.x+(t>.86?inward*.1*ease((t-.86)/.14):0);
    c.line.push(V(x,start.y+(t>.88?.082*ease((t-.88)/.12):0),z));
  }
  form(c);
  return c;
}
function form(c){
  const k=ease(c.stretch);
  for(let i=0;i<=last;i++){
    const t=i/last,p=c.x[i].lerpVectors(c.coil[i],c.line[i],k);
    // It unrolls with an arched back, like an inchworm taking a step.
    p.y+=.16*Math.sin(Math.PI*t)*Math.sin(Math.PI*k);
    p.y-=k*(GIRTH*c.girth+Math.sin(Math.PI*t)*(.012+.011*c.load+.045*(c.attached?1-ease(c.awake*2.2):0)));
    p.x+=.011*c.giggle*Math.sin(t*15-c.clock*19)*Math.sin(Math.PI*t);
    p.y+=.005*c.giggle*Math.sin(t*11-c.clock*23)*Math.sin(Math.PI*t);
  }
  for(let i=0;i<=last;i++){
    a.subVectors(c.x[Math.min(last,i+1)],c.x[Math.max(0,i-1)]).normalize();
    c.side[i].crossVectors(up,a);if(c.side[i].lengthSq()<.02)c.side[i].set(1,0,0);c.side[i].normalize();
  }
  c.head.copy(c.x[last]);
}
export function sampleBack(c,u,out){
  const k=clamp(u,0,1),f=k*.93*last,j=Math.min(last-1,Math.floor(f));
  out.lerpVectors(c.x[j],c.x[j+1],f-j);
  out.y+=GIRTH*c.girth;
  // Step off straight ahead where the neck turns aside.
  out.x+=(c.end.x-out.x)*ease((k-.86)/.1);out.y+=(c.end.y-out.y)*ease((k-.93)/.07);
  if(k<.05)out.y+=(c.start.y-out.y)*(1-k/.05);
  out.z=c.start.z+(c.end.z-c.start.z)*k;
  return out;
}
const reach=(c,p)=>{
  let best=9;
  for(let j=0;j<last;j++){
    a.subVectors(c.x[j+1],c.x[j]);const t=clamp(b.subVectors(p,c.x[j]).dot(a)/Math.max(1e-6,a.lengthSq()),0,1);
    best=Math.min(best,b.copy(c.x[j]).addScaledVector(a,t).distanceTo(p));
  }
  return Math.min(best,c.head.distanceTo(p)-.012)-GIRTH*c.girth;
};
export function tickle(s,dt){
  const c=s.track.sleeper,edge=s.track.edges[0];
  c.clock+=dt;c.wave+=dt;
  let touch=0,pull=null;
  for(const h of s.palms){
    if(h.held===c&&(!h.grip||h.lost>.14||c.attached)){c.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||h.passenger)continue;
    if(h.press&&!h.held&&!c.attached&&h.contact.distanceTo(c.head)<.085){
      h.held=c;c.held|=h.bit;h.pull=h.contact.z-c.head.z;h.buzz?.(.1,20);
    }
    if(h.held===c){
      if(c.recover){c.recover=false;h.pull=h.contact.z-c.head.z}
      // Led gently by the chin, it comes along too.
      pull=clamp((h.contact.z-h.pull-c.coil[last].z)/(c.line[last].z-c.coil[last].z),0,1);
      continue;
    }
    const v=h.velocity.length();
    if(v>.05&&Math.min(reach(c,h.p),reach(c,h.tip),reach(c,h.pinch))<.045)touch=Math.max(touch,Math.min(1,.35+v*2.2));
  }
  c.giggle+=((touch?1:0)-c.giggle)*(1-Math.exp(-dt*(touch?12:3)));
  c.rest=touch||pull!==null?0:c.rest+dt;
  c.laugh-=dt;
  if(touch&&c.laugh<=0){
    c.laugh=.5+.25*Math.sin(c.clock*7);s.emit('hello',c.head,['parasol','glow','chanterelle'][Math.floor(c.clock*3)%3]);
    for(const h of s.palms)if(h.seen)h.buzz?.(.08,16);
  }
  let weight=0,aboard=0;
  for(const m of s.folk)if(m.edge===edge&&m.mode!=='done'&&m.mode!=='palm'&&m.mode!=='pinch'){aboard++;if(m.mode==='walk')weight+=m.spec.mass}
  // Three at a time: more would squash it.
  edge.full=aboard>=3;
  c.load+=(Math.min(1.5,weight*.25)-c.load)*(1-Math.exp(-dt*6));
  if(c.attached){
    c.awake=clamp(c.awake+(touch?.9*touch:-.085)*dt,0,1);
    const sleepy=edge.drowsy;
    if(c.awake<.2)edge.drowsy=true;else if(c.awake>.45)edge.drowsy=false;
    if(edge.drowsy&&!sleepy)s.emit('creak',c.head);
    if(!edge.drowsy&&sleepy)s.emit('chime',c.head);
    c.empty=edge.drowsy&&!aboard?c.empty+dt:0;
    // Fast asleep with nobody on its back: it curls up again.
    if(c.empty>5){c.attached=false;edge.linked=edge.drowsy=false;c.joy=.55;c.empty=0;s.emit('rustle',c.head)}
  }else{
    if(pull!==null)c.joy+=(pull-c.joy)*(1-Math.exp(-dt*9));
    else if(touch)c.joy=Math.min(1,c.joy+touch*.42*dt);
    else if(c.rest>.9)c.joy=Math.max(0,c.joy-.11*dt*ease((c.rest-.9)/1.2));
  }
  const goal=c.attached?1:c.joy;
  c.speed+=((goal-c.stretch)*46-c.speed*11)*dt;
  c.stretch=clamp(c.stretch+c.speed*dt,0,1);
  if(!c.attached&&c.joy>.97&&c.stretch>.95){
    c.attached=true;c.awake=1;c.wave=0;edge.linked=true;edge.drowsy=false;
    for(const h of s.palms)if(h.held===c){h.buzz?.(.6,48);h.held=null}
    c.held=0;s.emit('click',c.head,3);s.emit('tight',c.head);
  }
  c.girth=1.16-.16*ease(c.stretch)+.022*Math.sin(c.clock*1.7)*(1-c.stretch);
  form(c);
}
