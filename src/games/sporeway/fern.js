import { V,clamp,ease } from './layout.js';

// A giant fiddlehead rooted in the departure bank. Stroke or pull it out and
// it unrolls, and it stays wherever it is left. An acorn hangs from the tip.
// Pushed home on the far bank it drops into a dish and holds the whole leaf.
export const RIBS=49;
const last=RIBS-1,steps=192,gap=.05;
const a=V();
export function fern(layout,start,end){
  // The dish sits beside the lane, on the side the player reaches from.
  const hold=V(end.x-layout.sign*.072,end.y+.018,end.z+.02);
  const f={start,end,hold,length:end.z-start.z,open:0,shown:0,speed:0,rest:0,load:0,shy:0,wave:9,pinned:false,centre:V(),
    x:Array.from({length:RIBS},()=>V()),lip:V(),tick:0,side:-layout.sign,near:0,focus:0,
    acorn:{pos:V(),swing:0,rate:0}};
  curl(f);
  return f;
}
// Keep the curl beyond the waiting scout’s cap, even in a short pair.
const stem=f=>Math.max(.056,f.length*.1);
export const unrolled=f=>stem(f)+(f.length-stem(f))*f.shown;
// Walk along the stem. Past the unrolled part, the bend tightens into a coil.
function curl(f){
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
// Where the acorn hangs from the tip, before it drops into its dish.
const dangle=(f,out)=>out.copy(f.x[last]).add(a.set(f.side*(.046+.026*f.shown),-.012+.05*ease(f.shown*6-5),.02*f.shown));
export function unroll(s,dt){
  const f=s.track.fern,c=f.acorn,span=f.length-stem(f);
  f.wave+=dt;
  let drive=0,touched=false,near=0;
  for(const h of s.palms){
    if(h.held&&!h.grip){h.held.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||f.pinned)continue;
    // The coil, the tip or the acorn on it: they all pull the leaf along.
    const close=Math.min(hum(f,h),(h.contact??h.p).distanceTo(c.pos)-.025);
    if(h.press&&!h.held&&!h.passenger&&close<.05){
      h.held=f.grasp??={held:0,recover:false};f.grasp.held|=h.bit;
      h.pull=h.contact.z-f.lip.z;s.emit('rustle',f.lip);h.buzz?.(.08,18);
    }
    near=Math.max(near,ease(1-close/.16));
    if(h.held===f.grasp&&f.grasp){
      // The unrolling speed is capped, so a tracking jump needs no new grip.
      // The curl stays between the fingers and rolls along with them.
      const goal=h.contact.z-h.pull;
      // Close to the far bank it follows the hand all the way home.
      drive=goal>f.end.z-.09?Math.max(.5,(1-f.open)*9):clamp((goal-f.lip.z)*13/span,-3,3);touched=true;
    }else if(!h.grip&&close<.045&&h.velocity.z>.05){
      drive=Math.max(drive,Math.min(1.6,h.velocity.z*.95/span));touched=true;
    }
  }
  const was=f.open;
  if(!f.pinned){
    f.rest=touched?0:f.rest+dt;
    f.speed+=((touched?drive:0)-f.speed)*(1-Math.exp(-dt*(touched?18:9)));
    f.open=clamp(f.open+f.speed*dt,0,1);
    if(f.open===0||f.open===1&&f.speed>0)f.speed=0;
  }
  f.near=ease((f.open-.8)/.18);
  f.focus+=((f.grasp?.held?1:0)-f.focus)*(1-Math.exp(-dt*8));
  f.shy+=((f.pinned||touched?0:near)-f.shy)*(1-Math.exp(-dt*7));
  f.shown=clamp(f.open+.035*f.shy*(1-f.open)*(1+.35*Math.sin(s.clock*6)),0,1);
  const tick=Math.floor(f.shown*16);
  if(tick>f.tick)s.emit(tick===16?'flower':'rustle',f.lip);
  f.tick=tick;
  let weight=0;
  for(const b of s.folk)if(b.mode==='walk'&&(s.def.parts?b.edge===s.track.edges[0]:b.edge.live))weight+=b.spec.mass;
  f.load+=(Math.min(1.3,weight*.24)-f.load)*(1-Math.exp(-dt*6));
  curl(f);
  // It swings a little behind the leaf.
  c.rate+=(-c.swing*70-c.rate*5-(f.open-was)/Math.max(dt,.001)*16)*dt;c.swing=clamp(c.swing+c.rate*dt,-.7,.7);
  // Only a hand can bring it home. Nothing creeps shut by itself.
  if(!f.pinned&&touched&&f.open>.992){
    f.pinned=true;f.open=1;f.wave=0;c.rate=0;
    for(const h of s.palms){if(h.held===f.grasp&&f.grasp){h.held=null;h.press=false;f.grasp.held=0}if(h.seen&&h.p.distanceTo(f.hold)<.3)h.buzz?.(.6,48)}
    s.emit('click',f.hold,3);s.emit('tight',f.lip);
    s.track.edges[0].linked=true;
  }
  dangle(f,c.pos);
  if(f.pinned)c.pos.lerp(f.hold,ease(f.wave*7));
}
