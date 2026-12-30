import { mix } from './geometry.js';
import { Vector3, Quaternion, Matrix4 } from 'three';
import { lengths, school } from './creatures.js';
import { clamp, ease, pathPoint, plan, safe } from './placement.js';
import { handline } from './hand.js';

const roster=['clown','tang','angel','puff','turtle','manta','clown','tang','angel','puff','clown','tang','whale'];
const rates={clown:11,tang:13,angel:6,puff:7,turtle:3.7,manta:3.3,whale:3};
const up=new Vector3(0,1,0), zero=new Vector3();
const move=(f,state)=>{ f.state=state; f.age=0; f.from.copy(f.p); };
const visit=f=>f.state==='visit'||f.state==='enter';
const home=f=>f.state==='free'||f.state==='parade';
const finTime=f=>f.kind==='turtle'?4.8:f.kind==='whale'?5.6:f.kind==='manta'?4.1:3.05;

export function rescue(root,shared,cue){
  const fish=school(root,shared,roster), whale=fish.at(-1);
  const hand=handline(), lure=new Vector3(), previous=new Vector3(), target=new Vector3();
  const aim=new Vector3(), next=new Vector3(), delta=new Vector3(), mat=new Matrix4(), rot=new Quaternion();
  const state={cycle:0,phase:'fishing',rescued:0,total:0,visitorCount:0,hook:null,owner:null,tracked:false,
    lure,fish:fish.map(f=>({kind:f.kind,state:'hidden'})),opening:null};
  let focus=null, furtherCheck=0, wait=0, wet=false, stageTime=0, clock=0, ready=false, scene,hole,eye;
  function phase(name){ state.phase=name; stageTime=0; }
  function begin(){
    phase('fishing');
    state.cycle++; state.total=10+(state.cycle-1)%3;
    state.rescued=0;
    for(const f of fish){
      const v=Math.sin(f.i*72+state.cycle*9);
      f.size=lengths[f.kind]*(1+v*.095);
      f.speed=.65+v*.115;
      f.phase=f.i*2.78+state.cycle;
      f.motion.set(f.phase,0,0,0);
      f.tint.set(1+.08*v,1-.12*v,1+.16*v);
      f.basin.value=1;
      f.dir.set(1,0,0);
      f.mesh.visible=f.i<state.total;
      move(f,f.mesh.visible?'reef':'hidden');
      state.fish[f.i].state=f.state;
      f.slot=0;f.trip=null;
      swimReef(f); f.prev.copy(f.p);
    }
    wait=0;wet=false; ready=true;
  }
  function swimReef(f){
    const hero=f.i===0 || f===whale, last=state.total-state.rescued<=2;
    const a=f.phase+clock*f.speed*(f.kind==='tang'?1.4:1);
    const depth=f===whale?.59:f.i===0?.172:last?.28+f.i%2*.22:.32+f.i*.111;
    const d=depth+.056*Math.sin(1.45*a)+1.8*(1-ease(f.age/1.7))*(state.cycle>1||f===whale?1:0);
    const r=hole.r*(hero?.39:last?.52:.48+.135*(f.i%3))*(1+d*.55);
    f.p.set(hole.x+hole.sx*d+Math.sin(a)*r,hole.y-d,hole.z+hole.sz*d+Math.cos(a)*r*.62);
  }
  function freeSwim(f){
    const a=f.phase+f.age*f.speed, s=scene;
    const k=ease(f.age/1.6);
    // Stagger the lanes above the reef. The centre stays open even on
    // short walls, where a full-height fin easily overlaps the coral.
    const lane=(f.slot%3-1)*.126;
    target.set(Math.sin(a)*s.width*.438,(.065+lane+.091*Math.sin(a*1.48+f.i))*s.height,
      s.glass-.49-.38*Math.cos(a)-.14*(f.slot%4));
    for(const b of fish){
      if(b===f||b.state!=='free')continue;
      delta.subVectors(target,b.p);
      const r=.42*(b.size+f.size),d=delta.length();
      if(d<r)target.addScaledVector(delta,(r-d)/Math.max(.001,d));
    }
    target.z=Math.min(target.z,s.glass-.23);
    f.p.lerpVectors(f.from,target,k);
    aim.subVectors(f.p,f.prev);
    const slope=.61*Math.hypot(aim.x,aim.z);
    aim.y=clamp(aim.y,-slope,slope);
  }
  function pick(){
    let best=null,score=Infinity;
    delta.subVectors(lure,previous);
    for(const f of fish){
      if(f.state!=='reef') continue;
      if(f.i===0 || f===whale)return f;
      const t=clamp(aim.subVectors(f.p,previous).dot(delta)/Math.max(.000001,delta.lengthSq()));
      const d=aim.copy(previous).addScaledVector(delta,t).distanceTo(f.p);
      if(d<score && d<.45+wait*.58){ best=f;score=d; }
    }
    return best;
  }
  function engage(dt){
    previous.copy(lure);
    const hooked=focus?.state==='bite', retrieving=focus?.state==='rise';
    if(retrieving)return;
    if(!hand.tracked)return;
    hand.steer(target,hole);
    const deep=target.y<hole.y;
    if(hooked){
      const dip=.052+.066*Math.exp(-focus.age*7)+.011*Math.sin(clock*31);
      target.y=Math.min(target.y,hole.y)-dip;
      target.x+=Math.sin(clock*28)*.014;
    }else target.y+=.009*Math.sin(clock*4);
    lure.lerp(target,1-Math.exp(-26*dt));
    if(deep && !wet && !focus)cue('plop',lure);
    wet=deep;
    if(!focus && deep && lure.y<hole.y && state.visitorCount<2 && (state.phase==='fishing'||state.phase==='whale')){
      wait+=dt;
      focus=pick();
      if(focus)move(focus,'approach');
    }
    if(!focus)return;
    if(!hooked && lure.y>hole.y+.026){
      move(focus,'return');focus=null;return;
    }
    if(hooked && hand.lift>=hand.threshold && clock>=furtherCheck){
      const trip=plan(scene,eye,hole,focus.size,focus.i%2?1:-1);
      furtherCheck=clock+.28;
      if(trip){
        focus.trip=trip;
        move(focus,'rise');hand.reset();
        cue('lift',focus.p,focus.kind);
      }
    }
  }
  function follow(f){
    const bite=f.state==='bite', nibble=f.state==='inspect';
    const duration=f===whale?1.53:f.i===0?.46:.56+.045*(f.i%5);
    const k=bite||nibble?1:ease(f.age/duration);
    const sign=f.i%2?1:-1;
    aim.set(sign*.66,.73,-.15).normalize();
    const reach=f.mesh.scale.x*.49+(f===whale?0:.027);
    target.copy(lure).addScaledVector(aim,-reach);
    if(nibble)target.x+=sign*.048*Math.sin(f.age*16);
    if(bite)target.z+=.012*Math.sin(clock*27);
    f.p.lerpVectors(f.from,target,k);
    if(k===1 && !bite && hand.tracked){
      if(!nibble)move(f,'inspect');
      else if(f.age>(f.kind==='puff'?.68:.35)){
        move(f,'bite');hand.bite();cue('bite',lure,f.kind);
      }
    }
  }
  function transfer(f,dt){
    if(f.state==='rise'){
      const t=ease(f.age/(f===whale?1.7:.81));
      f.p.lerpVectors(f.from,f.trip.path[0],t);
      aim.set(0,1,-.21);
      lure.copy(f.p).addScaledVector(aim,f.mesh.scale.x*.48);
      if(t===1){
        move(f,'visit');focus=null; wait=0; wet=false;
        cue('breach',f.p,f.kind);
      }
      return;
    }
    const {path,length}=f.trip;
    const t=clamp(f.age/finTime(f));
    pathPoint(next,path,t);
    if(next.z>scene.glass && !safe(scene,eye,next,length*.56)){
      // A player stepped into the glide path. Hover and retry without
      // skipping the blocked section, including after a late room scan.
      f.age-=dt;
      return;
    }
    f.p.copy(next);
    if(t>.28 && t<.53){
      aim.subVectors(eye,f.p);
      if(f.kind==='clown'||f.kind==='tang'){
        const a=(t-.28)*8*Math.PI;
        const dy=.048*(1-Math.cos(a)), dx=.07*Math.sin(a);
        next.copy(f.p);next.x+=dx;next.y+=dy;
        if(safe(scene,eye,next,length*.56))f.p.copy(next);
      }
    }
    if(t>.53)f.state='enter';
    if(t===1){
      move(f,'free');f.slot=state.rescued;cue('release',f.p,f.kind);
    }
  }
  function progress(){
    let n=0,visitors=0;
    for(const f of fish){
      if(home(f))n++;
      if(visit(f))visitors++;
      state.fish[f.i].state=f.state;
    }
    state.rescued=n;state.visitorCount=visitors;
    if(state.phase==='fishing'&&n===state.total){
      phase('call');cue('call',hole);
      whale.mesh.visible=true;move(whale,'shadow');
    }else if(state.phase==='call'&&stageTime>2.8){
      phase('whale');move(whale,'reef');
    }else if(state.phase==='whale'&&home(whale)){
      phase('parade');cue('parade',whale.p);
      for(const f of fish)if(home(f))move(f,'parade');
    }else if(state.phase==='parade'&&stageTime>8.6)begin();
    state.hook=focus?.i??null;
    state.owner=hand.owner;state.tracked=hand.tracked;
  }
  function pose(f,dt){
    const a=f.age,room=visit(f),hero=f===focus;
    const size=room?f.trip.length:
      home(f)?mix(f.trip.length,f.size,ease(a)):
      f.state==='rise'?mix(Math.min(f.size,hole.r*1.15),f.trip.length,ease(a/.74)):
      Math.min(f.size,hole.r*1.15);
    f.mesh.scale.setScalar(size);
    f.basin.value=home(f)||room&&a>.47?0:1;
    const speed=Math.min(1,f.p.distanceTo(f.prev)/dt*1.7);
    const thrust=f.state==='bite'?1:speed;
    f.motion.x+=dt*rates[f.kind]*(.69+1.04*thrust);
    f.motion.y=thrust;
    f.motion.z=f.kind==='puff'?(room?ease(a*5)*(1-ease((a-1.05)*3)):f.state==='inspect'?.57*Math.sin(a*4.5):0):0;
    f.motion.w=hero||room&&a<2?1:0;
    if(aim.lengthSq()<.000001)aim.subVectors(f.p,f.prev);
    if(aim.lengthSq()>.0000001)f.dir.lerp(aim.normalize(),1-Math.exp(-dt*(hero?15:8))).normalize();
    mat.lookAt(f.dir,zero,up);
    rot.setFromRotationMatrix(mat);
    f.mesh.quaternion.slerp(rot,1-Math.exp(-dt*19));
    f.mesh.rotateZ(.018*Math.sin(f.motion.x*.6)+(room&&f===whale?.035:0));
  }
  function step(dt,hands,s,opening,head){
    // A delayed scan may relocate the disk. Keep submerged poses and
    // the lure relative to its centre, including a bite already in progress.
    if(hole && opening!==hole){
      delta.subVectors(opening,hole);
      lure.add(delta);
      for(const f of fish)if(!visit(f)&&!home(f)){
        f.p.add(delta);f.from.add(delta);
        if(f.state==='rise'){
          move(f,'bite');hand.bite();
        }
      }
    }
    scene=s;hole=opening;eye=head;state.opening=opening;
    clock+=dt;stageTime+=dt;
    hand.read(hands,eye,hole.y,dt);
    if(!ready){ begin();hand.steer(lure,hole); }
    engage(dt);
    for(const f of fish){
      if(!f.mesh.visible)continue;
      f.prev.copy(f.p);aim.set(0,0,0);
      if(f!==focus || hand.tracked || f.state==='rise')f.age+=dt;
      switch(f.state){
        case 'reef': swimReef(f);break;
        case 'return':
          swimReef(f);f.p.lerpVectors(f.from,f.p,ease(f.age/.74));
          if(f.age>.74)move(f,'reef');
          break;
        case 'approach':case 'inspect':case 'bite':follow(f);break;
        case 'rise':case 'visit':case 'enter':transfer(f,dt);break;
        case 'free':freeSwim(f);break;
        case 'shadow':{
          const d=2.15-.42*stageTime;
          f.p.set(hole.x+hole.sx*d+1.45*(stageTime-1.35),hole.y-d,hole.z+hole.sz*d);
          break;
        }
        case 'parade':{
          const ring=f===whale?0:.37+.055*(f.slot%3), a=f.slot*2.4+stageTime*.55;
          const depth=.94+7.5*ease((stageTime-2.9)/5.7);
          target.set(.27*Math.sin(stageTime)+ring*Math.cos(a),ring*.66*Math.sin(a),
            s.glass-depth+(f===whale?0:.16+.07*(f.slot%4)));
          f.p.lerpVectors(f.from,target,ease(stageTime/2.35));
          break;
        }
      }
      pose(f,dt);
    }
    progress();
  }
  return {step,state,fish,hand,get tight(){return focus?.state==='bite'||focus?.state==='rise';},
    get hidden(){return focus===whale&&this.tight;}};
}
