import { Vector3 } from 'three';
import { clamp, ease, clear } from './placement.js';
import { ropes, grip, palm, valid } from './ropes.js';

const live=f=>f.state==='pool'||f.state==='reef'&&f.age>.96;
const move=(f,state)=>{f.state=state;f.age=0;f.from.copy(f.p);};

export function createBowl(cue){
  const dock=new Vector3(),end=new Vector3(),steer=new Vector3(),step=new Vector3();
  const offset=new Vector3(),pickup=new Vector3();
  const lastEye=new Vector3(),lastPalm=new Vector3(),start=new Vector3(),goal=new Vector3(),next=new Vector3();
  const rope=ropes(),{holds}=rope;
  const b={p:new Vector3(),handles:rope.cords,holds,tilt:0,slosh:0,haul:.46,r:.12,depth:0,fill:0,visible:false,
    cargo:null,carrier:null,tracked:false,grips:0,stage:'rest',reach:0,size:0,goal,blocked:false};
  let opening,layout,passage,placed=false,line=0,soak=0,lost=0,source=null,boardTime=0,originalSize=0;
  const drop=.16;
  let swing=0,ripple=0,stroke=0;
  function rock(dt,amount){
    // The loaded side rises first, then the glass and water settle at
    // different rates. No additional displacement of the catch surface.
    const sign=rope.side();
    swing+=dt*(-75*b.tilt-9*swing)+sign*amount*4;
    b.tilt=clamp(b.tilt+swing*dt,-.105,.105);
    ripple+=dt*(-132*b.slosh-6*ripple)-sign*amount*5;
    b.slosh=clamp(b.slosh+ripple*dt,-.10,.10);
  }

  function pause(){
    rope.pause();
    b.grips=0;b.tracked=false;soak=0;line=b.depth;
    if(b.carrier)lost=1;
  }
  function reset(){
    pause();swing=ripple=stroke=b.tilt=b.slosh=0;b.carrier=b.cargo=null;b.depth=b.fill=b.reach=line=0;
    b.visible=b.blocked=false;b.stage='rest';placed=false;layout=null;steer.set(0,0,0);offset.set(0,0,0);
  }

  // Keep the pickup within a comfortable reach. Check the whole rope path
  // before offering it, including on a late scan or a relocated aperture.
  function clearRoute(s,hole){
    if(dock.z<.16||!clear(s,dock.x,dock.y,dock.z,b.r+.066))return false;
    for(let j=1;j<=16;j++){
      step.lerpVectors(dock,hole,j/16);
      if(!clear(s,step.x,step.y,step.z,b.r*1.08))return false;
    }
    return true;
  }
  function place(s,eye,hole,moved){
    opening=hole;layout=s;
    // A scanned wall at the tank itself is the doorway. Keep the other
    // edges and furniture active all the way to the glass.
    passage={...s,edges:s.edges.filter(([a,c])=>Math.max(a.z,c.z)>s.glass+.09)};
    b.r=Math.min(.126,hole.r*.41);
    if(placed&&!moved&&clearRoute(s,hole))return true;
    lastEye.copy(eye);
    for(const x of [0,-.14,.14])for(const z of [.38,.29,.47]){
      dock.set(eye.x+x,Math.max(s.floor+.29,eye.y-.39),eye.z-z);
      if(clearRoute(s,hole))return true;
    }
    return false;
  }

  function readHands(dt,hands,eye,s){
    const delta=rope.read(b,hands,eye,s,dt);
    if(!b.grips){
      line=b.depth;
      if(!b.depth)steer.set(0,0,0);
    }else if(b.stage==='full'){
      line=clamp(line-delta.y/b.haul);
      if(line<.045)line=0;
    }else if(b.cargo===null){
      line=clamp(line-delta.y/drop,-.65,1);
      steer.add(delta);steer.y=0;steer.clampLength(0,.19);
    }
  }

  function lower(dt,s,hole,eye,fishKind){
    const depth=b.grips&&b.stage!=='boarding'?b.depth+clamp(Math.max(0,line)-b.depth,-dt*1.62,dt*1.62):b.depth;
    const d=b.r*1.32;
    end.set(hole.x+hole.sx*d,hole.y-d,hole.z+hole.sz*d);
    end.addScaledVector(steer,(hole.r*.82-b.r)/.19);
    next.lerpVectors(dock,end,ease(depth));
    pickup.set(0,0,0);
    if(b.cargo===null){
      pickup.copy(steer).clampLength(0,.11);
      pickup.y=Math.max(0,-line*drop);
    }
    offset.lerp(pickup,1-Math.exp(-24*dt));
    next.addScaledVector(offset,1-ease(depth));
    b.blocked=next.distanceTo(eye)<b.r+.16||!clear(s,next.x,next.y,next.z,b.r*1.04);
    if(b.blocked){line=b.depth;steer.set(0,0,0);offset.set(0,0,0);return;}
    if(b.depth<.88&&depth>=.88)cue('plop',next);
    const amount=b.stage==='full'?Math.max(0,b.depth-depth):0;
    if(amount){
      if(b.p.y<=hole.y&&next.y>hole.y)cue('breach',next,fishKind);
      if(stroke===0)cue('tug',next);
      stroke=.16;
    }else stroke=Math.max(0,stroke-dt);
    rock(dt,amount);
    b.depth=depth;b.p.copy(next);
    b.fill=b.cargo===null?ease((.7*b.r+hole.y-b.p.y)/(1.4*b.r)):1;
  }

  function invite(dt,fish,hole,eye){
    if(!b.grips||b.blocked||b.p.y>hole.y-.93*b.r){soak=0;return;}
    // Compare in the aperture, including creatures deep below the floor.
    let choice=null,best=Infinity;
    for(const f of fish){
      if(!live(f))continue;
      const t=(eye.y-b.p.y)/Math.max(.01,eye.y-f.p.y);
      const dx=eye.x+(f.p.x-eye.x)*t-b.p.x,dz=eye.z+(f.p.z-eye.z)*t-b.p.z;
      const score=Math.hypot(dx,dz);
      if(score<best){best=score;choice=f;}
    }
    if(!choice||best>Math.max(hole.r*.59,b.r*1.75)){soak=0;return;}
    soak+=dt;
    if(soak<.19)return;
    soak=0;b.cargo=choice.i;b.stage='boarding';boardTime=0;
    b.size=originalSize=choice.mesh.scale.x;
    move(choice,'boarding');cue('ready',b.p);
  }

  function aboard(f,dt,hands,eye,s){
    if(b.stage==='boarding'){
      if(b.grips)boardTime+=dt;
      const t=clamp(boardTime/.81);
      b.size=originalSize+(1.22*b.r-originalSize)*ease(t*1.7);
      next.copy(b.p);next.y+=b.r*1.14;
      if(t<.68)f.p.lerpVectors(f.from,next,ease(t/.68));
      else f.p.lerpVectors(next,b.p,ease((t-.68)/.32));
      if(t===1){
        b.stage='full';move(f,'bowl');cue('lift',b.p,f.kind);
        line=b.depth;
        b.haul=clamp((dock.y-s.floor)*.40,.32,.48);
        for(const h of hands)if(holds.some(g=>g.cord&&g.id===h.id))h.buzz?.(.28,55);
      }
      return;
    }
    b.size=Math.min(.165,1.22*b.r);
    f.p.copy(b.p);f.p.y+=.014*Math.sin(f.age*4);
    if(b.depth>.012||line>.012)return;
    if(b.stage!=='raised'){
      b.stage='raised';cue('ready',b.p);
      for(const h of holds){
        h.canTake=!h.cord;
        rope.release(h);
      }
      b.grips=0;b.tracked=false;
    }
    // The dock supports the bowl so either hand can reach inside.
    for(const h of hands){
      const p=palm(h);
      const handle=holds.find(g=>g.id===h.id);
      if(!handle||!valid(p,eye,s))continue;
      const cupped=h.hand&&h.shape?.normal?.y>.32;
      // Let a hand holding the rim open directly under the fish.
      // A closed fist still on the rope must leave and reach back in.
      const inside=f.p.distanceTo(p)<=.112;
      if(!inside||grip(h)<.17)handle.canTake=true;
      if(!inside||!handle.canTake||!cupped&&!(grip(h)>=.34))continue;
      goal.set(0,0,s.glass);
      start.copy(p);lastPalm.copy(p);b.tracked=true;source=h.hand;b.carrier=h.id;b.stage='palm';lost=0;
      move(f,'palm');cue('ready',f.p);h.buzz?.(.16,35);
      break;
    }
  }

  // First the fish sits in the palm. A short forward placement extends
  // that same movement into the pane. Pulling back reverses the approach.
  function carry(f,dt,hands,eye,s){
    const h=hands.find(v=>v.id===b.carrier&&v.hand===source);
    const pos=h&&palm(h);
    if(!valid(pos,eye,s)||(!h.hand&&!h.active)){
      lost+=dt;
      if(lost>.65||h&&!h.hand&&!h.active){
        b.carrier=null;b.reach=0;b.stage='raised';move(f,'bowl');f.p.copy(b.p);
      }
      return;
    }
    b.tracked=true;
    if(lost>0||lastPalm.distanceTo(pos)>.23){
      start.copy(pos);b.reach=0;lost=0;
    }
    lastPalm.copy(pos);
    const distance=clamp((start.z-s.glass)*.44,.115,.245);
    b.reach=clamp((start.z-pos.z-.032)/distance);
    goal.set(clamp(pos.x,-s.width*.32,s.width*.32),
      clamp(pos.y+.055,-s.height*.28,s.height*.28),s.glass+.06-.27*ease((b.reach-.92)/.08));
    next.copy(pos);next.y+=.058;
    next.lerp(goal,ease(b.reach));
    // A late obstruction pauses the placement without dropping the fish.
    step.subVectors(next,f.p).clampLength(0,dt*1.36);
    next.copy(f.p).add(step);
    const pad=b.size*.55;
    b.blocked=next.distanceTo(eye)<.18||!clear(passage,next.x,next.y,next.z,pad);
    if(b.blocked)return;
    f.p.copy(next);
    if(b.reach<1||f.p.z>s.glass-.16||
       Math.abs(f.p.x)+pad>s.width*.5||Math.abs(f.p.y)+pad>s.height*.5)return;
    f.trip={length:b.size};move(f,'free');cue('release',f.p,f.kind);
    h.buzz?.(.22,50);
    reset();
  }

  function update(dt,hands,s,hole,eye,fish,active){
    if(!active){b.visible=false;return;}
    const moved=opening!==hole||lastEye.distanceTo(eye)>(b.stage==='rest'?.16:.39);
    if(layout!==s||moved){
      placed=place(s,eye,hole,moved);
      if(moved||!placed){
        // Relocating the hole cannot reel in the rope for the player.
        pause();steer.set(0,0,0);offset.set(0,0,0);
        if(b.carrier){
          b.stage='full';b.carrier=null;b.reach=0;
          move(fish[b.cargo],'bowl');
        }
      }
      if(placed&&(moved||!b.visible||b.stage==='rest')){
        if(!b.depth)b.p.copy(dock);
        rope.layout(b,dock,dt);
      }
    }
    b.visible=placed;
    if(!placed)return;
    readHands(dt,hands,eye,s);
    if(b.stage==='rest'||b.stage==='lowering'){
      b.stage=b.grips||b.depth>0?'lowering':'rest';
    }
    lower(dt,s,hole,eye,fish[b.cargo]?.kind);
    if(b.carrier)carry(fish[b.cargo],dt,hands,eye,s);
    else if(b.cargo!==null)aboard(fish[b.cargo],dt,hands,eye,s);
    else invite(dt,fish,hole,eye);
    if(b.visible)rope.layout(b,dock,dt);
  }
  return {state:b,update,reset,pause};
}
