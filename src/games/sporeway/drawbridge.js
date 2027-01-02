import { V,clamp,ease } from './layout.js';
import { NODES } from './links.js';

// Two sprung halves stand open over the gap. Each has a rope with a loop.
// Pull a loop and its half swings down. Let go and it springs up again, so
// both loops have to go over the peg before anyone can cross.
const last=NODES-1,UP=1.2;
export const RING=.034;
const a=V(),b=V();
export function drawbridge(layout,start,end){
  const span=end.z-start.z,length=span/2;
  const inward=-layout.sign;
  const peg=V(layout.stageX,Math.max(layout.floor+.24,start.y-.24),start.z+length);
  const leaves=[0,1].map(i=>{
    const dir=i?-1:1,hinge=i?end:start;
    const leaf={i,dir,hinge,length,angle:UP,speed:0,held:0,recover:false,hooked:false,focus:0,near:0,spin:0,wave:9,creak:0,seat:0,
      x:Array.from({length:NODES},()=>V()),tip:V(),
      ring:V(),lay:V(0,-1,0),hook:peg.clone().add(V(0,.012+i*.013,0)),
      rope:Array.from({length:NODES},()=>V()),old:Array.from({length:NODES},()=>V())};
    pose(leaf,inward);
    return leaf;
  });
  const d={start,end,length,peg,inward,leaves,closed:false,wave:9,load:0,clock:0};
  for(const leaf of leaves){
    // Exactly long enough to reach the peg from a level bridge.
    leaf.reach=a.copy(leaf.hinge).add(b.set(inward*.041,-.021,leaf.dir*(length-.06))).distanceTo(leaf.hook)+.004;
    leaf.ring.copy(leaf.tip).y-=leaf.reach;
    leaf.rope.forEach((p,j)=>{p.lerpVectors(leaf.tip,leaf.ring,j/last*(1-RING/leaf.reach));leaf.old[j].copy(p)});
    leaf.vel=V();
  }
  return d;
}
function pose(leaf,inward,load=0,flex=0){
  const c=Math.cos(leaf.angle),n=Math.sin(leaf.angle);
  for(let j=0;j<=last;j++){
    const t=j/last,s=t*leaf.length;
    leaf.x[j].set(leaf.hinge.x,leaf.hinge.y+n*s-load*t*t*.012+flex*t*t,leaf.hinge.z+leaf.dir*c*s);
  }
  // The rope is tied under the beam, a little short of the tip.
  const s=leaf.length-.06;
  leaf.tip.set(leaf.hinge.x+inward*.041,leaf.hinge.y+n*s-.021*c,leaf.hinge.z+leaf.dir*(c*s+.021*n));
}
export function sampleDraw(d,u,out){
  const t=clamp(u,0,1)*2,leaf=d.leaves[t>1?1:0],k=(t>1?2-t:t)*last,j=Math.min(last-1,Math.floor(k));
  return out.lerpVectors(leaf.x[j],leaf.x[j+1],k-j);
}
// Turn the half until its rope end lies within reach of the loop.
function follow(d,leaf,goal){
  for(let i=0;i<8;i++){
    a.subVectors(goal,leaf.tip);
    const over=a.length()-leaf.reach;
    if(over<=.0002)return;
    const c=Math.cos(leaf.angle),n=Math.sin(leaf.angle);
    const along=(-n*leaf.dir*a.z+c*a.y)/a.length();
    leaf.angle=clamp(leaf.angle+clamp(over*Math.sign(along)/Math.max(.35,Math.abs(along))/leaf.length,-.3,.3),0,UP+.08);
    pose(leaf,d.inward,d.load);
  }
}
function strand(leaf,dt){
  const r=leaf.rope,seg=(leaf.reach-RING)/last;
  const damp=Math.exp(-dt*3.2);
  for(let j=1;j<last;j++){
    b.copy(r[j]);r[j].addScaledVector(a.subVectors(r[j],leaf.old[j]).clampLength(0,.03),damp);r[j].y-=6*dt*dt;leaf.old[j].copy(b);
  }
  b.copy(leaf.ring).addScaledVector(leaf.lay,-RING);
  for(let k=0;k<14;k++){
    r[0].copy(leaf.tip);r[last].copy(b);r[last-1].copy(b).addScaledVector(leaf.lay,-seg);
    for(let j=0;j<last;j++){
      a.subVectors(r[j+1],r[j]);const len=a.length()||.0001,w=(len-seg)/len*.5;
      r[j].addScaledVector(a,j?w:0);r[j+1].addScaledVector(a,j===last-1?0:-w);
    }
  }
  r[0].copy(leaf.tip);r[last].copy(b);r[last-1].copy(b).addScaledVector(leaf.lay,-seg);
}
export function draw(s,dt){
  const d=s.track.draw;
  d.wave+=dt;d.clock+=dt;
  for(const h of s.palms){
    const it=h.held;
    if(it&&(!h.grip||h.lost>.14)){it.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked||!h.press||h.held||h.passenger||d.closed)continue;
    // The loop is the obvious handle, but the rope works just as well.
    let best=.085,found=null;
    for(const leaf of d.leaves){
      if(leaf.held)continue;
      let m=h.contact.distanceTo(leaf.ring);
      if(!leaf.hooked)for(let j=5;j<=last;j++)m=Math.min(m,h.contact.distanceTo(leaf.rope[j])+.03);
      if(m<best){best=m;found=leaf}
    }
    if(!found)continue;
    h.held=found;found.held|=h.bit;h.offset.subVectors(found.ring,h.contact).clampLength(0,.03);
    // Lifting a loop off the peg needs a real pull, not just a touch.
    found.seat=found.hooked?1:0;
    h.buzz?.(.1,20);s.emit('rustle',found.ring);
  }
  let weight=0;
  for(const p of s.folk)if(p.mode==='walk'&&(s.def.parts?p.edge===s.track.edges[0]:p.edge.live))weight+=p.spec.mass;
  d.load+=(Math.min(1.4,weight*.25)-d.load)*(1-Math.exp(-dt*6));
  for(const leaf of d.leaves){
    leaf.wave+=dt;leaf.spin=Math.max(0,leaf.spin-dt*2.4);
    const h=s.palms.find(h=>h.held===leaf),was=leaf.angle;
    leaf.focus+=((h?1:0)-leaf.focus)*(1-Math.exp(-dt*8));
    if(h&&h.seen){
      leaf.recover=false;
      a.addVectors(h.contact,h.offset);
      const away=a.distanceTo(leaf.hook);
      if(leaf.hooked&&away>.075){leaf.hooked=false;s.emit('creak',leaf.hook)}
      if(!leaf.hooked){
        leaf.near=ease(1-away/.13);
        if(leaf.seat&&away>.12)leaf.seat=0;
        if(!leaf.seat)a.lerp(leaf.hook,.7*leaf.near);
        leaf.ring.lerp(a,1-Math.exp(-dt*32));leaf.vel.setScalar(0);
        if(!leaf.seat&&leaf.ring.distanceTo(leaf.hook)<.034){
          leaf.hooked=true;leaf.held=0;h.held=null;h.press=false;leaf.wave=0;leaf.spin=1;h.buzz?.(.6,48);
          s.emit('click',leaf.hook,d.leaves.filter(l=>l.hooked).length);
        }
      }
    }else leaf.near=0;
    if(leaf.hooked){
      leaf.ring.lerp(leaf.hook,1-Math.exp(-dt*26));
      // Settle level with one soft bounce.
      leaf.speed+=(-leaf.angle*220-leaf.speed*17)*dt;leaf.angle=Math.max(0,leaf.angle+leaf.speed*dt);
      pose(leaf,d.inward,d.load,.012*Math.exp(-leaf.wave*5)*Math.sin(leaf.wave*24));
    }else{
      // The curled springs at the hinge lift it back up.
      leaf.speed+=((UP-leaf.angle)*13-leaf.speed*3.4)*dt;
      leaf.angle=clamp(leaf.angle+leaf.speed*dt,0,UP+.08);
      pose(leaf,d.inward,d.load);
      if(h||leaf.held){
        follow(d,leaf,leaf.ring);
        leaf.speed=clamp((leaf.angle-was)/dt,-3,1.2);
        // A fully lowered half stops the rope, so it never stretches.
        a.subVectors(leaf.ring,leaf.tip);
        if(a.length()>leaf.reach*1.02)leaf.ring.copy(leaf.tip).addScaledVector(a.normalize(),leaf.reach*1.02);
      }else{
        // Swinging free from the tip.
        leaf.vel.y-=5*dt;leaf.vel.multiplyScalar(Math.exp(-dt*1.9));
        leaf.ring.addScaledVector(leaf.vel,dt);
        a.subVectors(leaf.ring,leaf.tip);
        if(a.length()>leaf.reach){
          a.normalize();leaf.ring.copy(leaf.tip).addScaledVector(a,leaf.reach);
          leaf.vel.addScaledVector(a,-Math.max(0,leaf.vel.dot(a)));
        }
        // An open hand brushing past sets it swinging.
        for(const o of s.palms)if(o.seen&&!o.grip&&o.p.distanceTo(leaf.ring)<.075&&o.velocity.length()>.08)leaf.vel.lerp(o.velocity,.12);
        leaf.ring.y=Math.max(s.layout.floor+.03,leaf.ring.y);
      }
    }
    // The loop hangs in line with its rope and lies flat over the peg.
    if(leaf.hooked)a.set(d.inward,0,0);
    else a.subVectors(leaf.ring,leaf.rope[last-2]).normalize().lerp(b.set(d.inward,0,0),.8*leaf.near).normalize();
    leaf.lay.lerp(a,1-Math.exp(-dt*(leaf.hooked?24:14))).normalize();
    strand(leaf,dt);
    leaf.creak+=Math.abs(leaf.angle-was);
    if(leaf.creak>.24){leaf.creak=0;s.emit(h?'creak':'rustle',leaf.hinge)}
  }
  if(!d.closed&&d.leaves.every(l=>l.hooked&&l.angle<.02)){
    d.closed=true;d.wave=0;
    for(const h of s.palms)if(d.leaves.includes(h.held)){h.held.held=0;h.held=null}
    s.emit('click',d.leaves[0].x[last],3);s.emit('tight',d.leaves[0].x[last]);
    s.track.edges[0].linked=true;
  }
}
