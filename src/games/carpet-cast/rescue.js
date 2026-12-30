import { mix, tau } from './geometry.js';
import { Vector3, Quaternion, Matrix4 } from 'three';
import { lengths, school } from './creatures.js';
import { clamp, ease, pathPoint, plan, safe, clear, coves } from './placement.js';
import { createBowl } from './bowl.js';
import { scoopHand } from './hand.js';
import { spillDuration, waterLevel, lip, foot } from './spill.js';

const roster=['clown','clown','clown', // stranded siblings
  'clown','tang','angel','puff','turtle','manta','clown','tang','angel','puff','clown','tang','whale'];
const rates={clown:11,tang:13,angel:6,puff:7,turtle:3.7,manta:3.3,whale:3};
const up=new Vector3(0,1,0), zero=new Vector3();
const move=(f,state)=>{ f.state=state; f.age=0; f.from.copy(f.p); };
const visit=f=>f.state==='visit'||f.state==='enter';
const home=f=>f.state==='free'||f.state==='parade';
const turnTime=[3.9,2.95,2.3]; // Seconds between turnarounds.
const finTime=f=>f.kind==='turtle'?4.8:f.kind==='whale'?5.6:f.kind==='manta'?4.1:3.05;


export function rescue(root,shared,cue,useBowl){
  const bowl=useBowl?createBowl(cue):null;
  const fish=school(root,shared,[...roster,'clown']);
  const parent=fish.pop(),whale=fish.at(-1);
  const hand=scoopHand(),ring=new Vector3(),point=new Vector3();
  const target=new Vector3(),aim=new Vector3(),next=new Vector3(),delta=new Vector3(),mat=new Matrix4(),rot=new Quaternion();
  const state={bowl:bowl?.state,cycle:0,phase:'spill',flood:false,level:0,elapsed:0,rescued:0,total:0,visitorCount:0,owner:null,tracked:false,
    guide:null,greeting:null,wave:0,ring,radius:0,ready:null,carrying:null,armed:true,pools:[],opening:null,reach:0,
    fish:fish.map(f=>({kind:f.kind,state:'hidden'}))};
  let idle=0,focus=null,check=0,clock=0,scene,hole,eye,lastMatch=0,lastCue=0;
  function phase(name){
    state.phase=name;state.elapsed=0;state.ready=null;
    hand.resetStroke();
  }
  function arrange(){
    if(bowl){
      // Keep the rock-pool layout available for the previous bubble mode.
      const basin={...hole,shared:true,fill:1};
      for(let i=0;i<3;i++)fish[i].pool=basin;
      return;
    }
    state.pools=coves(scene,eye,hole);
    for(let i=0;i<3;i++){
      fish[i].pool=state.pools[i%state.pools.length];
    }
    state.reach=0;state.radius=0;
    for(const pool of state.pools){
      pool.shared=fish.filter(f=>f.pool===pool).length>1;
      pool.fill=0;
      pool.misses=0;
      pool.radius=pool.r*(pool.shared?.29:.36);
      state.radius=Math.max(state.radius,pool.radius);
      state.reach=Math.max(state.reach,Math.hypot(pool.x-hole.x,pool.z-hole.z)+pool.r*.78);
    }
  }
  function begin(){
    phase('spill');bowl?.reset();
    state.cycle++;state.flood=state.cycle===1;
    state.total=13+(state.cycle-1)%3;
    state.rescued=0;state.wave=0;state.greeting=null;state.guide=null;
    arrange();
    parent.phase=0;parent.mesh.visible=true;parent.basin.value=0;
    parent.p.set(0,0,scene.glass-.26);
    parent.dir.set(.7,0,1).normalize();
    for(const f of fish){
      const v=Math.sin(f.i*72+state.cycle*9);
      f.size=lengths[f.kind]*(1+v*.095)*(f.i<3?.71:1);
      f.speed=.65+v*.115;
      f.phase=f.i*2.78+state.cycle;
      if(f.i<3){f.turn=[.18,.65,0][f.i];f.slowUntil=0;}
      f.motion.set(f.phase,0,0,0);
      f.tint.set(1+.08*v,1-.12*v,1+.16*v);
      f.basin.value=1;
      f.dir.set(1,0,0);
      f.mesh.visible=false;
      move(f,f.i<3?'pool':'hidden');
      f.slot=0;f.trip=null;
    }
    if(state.flood)cue('spill',parent.p);
  }
  // Meet the returning youngster at its actual endpoint behind the glass.
  // A blocked visit can't start a greeting or advance the reunion.
  function family(dt){
    const n=Math.min(3,state.rescued),worried=n<3,s=scene;
    const baby=fish[state.greeting];
    if(baby&&baby.age>=1.28)state.greeting=null;
    const greet=baby?1-ease((baby.age-.56)/.72):0;
    const waiting=state.phase==='shallows'||state.phase==='spill'&&state.elapsed>(state.flood?4.68:1.94);
    const look=waiting&&(fish[state.ready]||fish.find(f=>f.state==='pool'));
    const guiding=look&&!focus&&!baby&&!state.visitorCount&&state.ready===null;
    idle=guiding?(idle+dt)%3.65:0;
    state.guide=guiding?look.i:null;
    const glance=guiding?ease(idle/.55)*(1-ease((idle-1.43)/.65)):1;
    const cheer=state.phase==='reunion'?Math.sin(Math.PI*ease((state.elapsed-.48)/1.28)):0;
    parent.phase+=dt*(worried?2.65:1.66);
    const a=parent.phase;
    const k=worried?0:state.phase==='reunion'?ease(state.elapsed/1.55):1;
    const size=Math.min(.46,s.width*.46,s.height*.73);
    const x=Math.sin(a)*s.width*(.14+.06*k);
    target.set(x,(.07+.055*Math.cos(a*2)+.067*k)*s.height,s.glass-.265-.055*k);
    aim.set(.7*Math.cos(a),.12*Math.sin(a),.78);
    if(look){
      target.x=mix(x,clamp(look.pool.x,-s.width*.21,s.width*.21),glance);
      target.y-=.17*s.height*glance;
      aim.lerp(delta.set(look.pool.x-target.x,s.floor-target.y,look.pool.z-target.z).normalize(),glance);
    }
    if(greet){
      const sign=baby.from.x>0?1:-1;
      const nod=Math.sin(Math.PI*ease(baby.age/.67));
      next.copy(baby.from);
      next.x-=sign*size*(.69-.13*nod);
      next.y+=size*(.32-.21*nod);
      next.z+=.055;
      target.lerp(next,greet);
      aim.lerp(delta.subVectors(baby.p,next).normalize(),greet);
    }
    target.y+=.11*s.height*cheer;
    parent.p.lerp(target,1-Math.exp(-dt*(greet?10:6)));
    parent.dir.lerp(aim.normalize(),1-Math.exp(-8*dt)).normalize();
    mat.lookAt(parent.dir,zero,up);
    parent.mesh.quaternion.setFromRotationMatrix(mat);
    parent.mesh.scale.setScalar(size);
    parent.motion.set(parent.motion.x+dt*(worried?14:9),worried?.6:.29,worried?(-1+.2*n)*(1-greet):0,1);
    parent.mesh.visible=state.phase!=='parade';
  }
  function shallows(dt){
    state.level=state.flood?waterLevel(state.elapsed,scene,eye):0;
    for(let i=0;i<state.pools.length;i++){
      const pool=state.pools[i];
      const empty=!fish.some(f=>f.pool===pool&&['pool','held','rise'].includes(f.state));
      pool.fill=state.phase==='spill'?ease((state.elapsed-(state.flood?3.19:1.52)-i*.19)/.73):
        empty?Math.max(0,pool.fill-dt*1.3):1;
    }
    for(let i=0;i<3;i++){
      const f=fish[i];
      if(f.state==='pool')f.mesh.visible=state.flood||f.pool.fill>.28;
    }
  }
  // The very same youngsters leave the pane, ride the crest, then
  // settle into their own swim lanes as the floor becomes visible.
  function washOut(f){
    const t=state.elapsed-.22*f.i,b=f.pool;
    const chute=lip(scene)*[.47,-.46,.04][f.i];
    const rim=scene.glass+.047,drop=clamp((t-.65)/.6);
    const ride=ease((t-1.25)/1.95),settle=ease((state.elapsed-3.45)/1.31);
    const startY=-scene.height*.32;
    const floatY=scene.floor+state.level+.018+.022*Math.sin(t*7);
    const x=chute+.12*Math.sin(t*3+f.i)*ride;
    const y=mix(.02,startY,ease(t/.65));
    const z=mix(scene.glass-.42,rim,ease(t/.65));
    target.set(mix(x,f.p.x,ride),mix(y,floatY,drop*drop),
      mix(z+(foot+.064-rim)*drop+.093*Math.sin(Math.PI*drop),f.p.z,ride));
    f.p.lerpVectors(target,f.p,settle);
    aim.set(0,0,0);
    // Hide the passage in obstructed rooms. Only the settled pool
    // position is guaranteed clear by placement, even after a rescan.
    const pad=Math.min(f.size,b.r*.6)*.6;
    f.mesh.visible=f.p.distanceTo(eye)>pad+.33&&clear(scene,f.p.x,f.p.y,f.p.z,pad);
  }
  // One turn per half stroke. Keep a local clock so help never teleports
  // a swimmer. The dart spends most of its time waiting at either end.
  function paddle(f,dt){
    const b=f.pool,r=b.r*(state.flood?1:b.fill);
    f.turn+=dt/turnTime[f.i]*(f.turn<f.slowUntil?.53:1);
    const a=Math.PI*f.turn;
    let x,z;
    if(f.i===0){
      x=.425*Math.cos(a);z=.115*Math.sin(a);
    }else if(f.i===1){
      const arc=a-.29*Math.sin(2*a);
      x=.48*Math.cos(arc);z=.245*Math.sin(arc);
    }else{
      const u=f.turn%1,side=Math.floor(f.turn)%2?-1:1;
      x=.455*side*(1-2*ease((u-.65)/.35));
      z=.28*x+.025*Math.sin(2*a);
      // Turn to face the other resting spot before pushing off.
      const face=Math.PI*ease((u-.18)/.36)+.273;
      aim.set(side*Math.cos(face),.065,side*Math.sin(face));
    }
    if(b.shared){
      x*=.72;
      z=(f.i-1)*.335+z*.33;
    }
    if(bowl){
      const depth=Math.min(.13,r*.31);
      f.p.set(b.x+hole.sx*depth+r*x,b.y-depth,b.z+hole.sz*depth+r*z);
    }else f.p.set(b.x+r*x,b.y+r*.204,b.z+r*z);
  }
  function swimReef(f){
    const hero=f===whale||f.i===3, last=state.total-state.rescued<=2;
    const a=f.phase+clock*f.speed*(f.kind==='tang'?1.4:1);
    const depth=f===whale?.59:hero?.172:last?.28+f.i%2*.22:.32+(f.i-3)*.111;
    const d=depth+.056*Math.sin(1.45*a)+1.8*(1-ease(f.age/1.7));
    const r=hole.r*(hero?.39:last?.52:.48+.135*(f.i%3))*(1+d*.55);
    f.p.set(hole.x+hole.sx*d+Math.sin(a)*r,hole.y-d,hole.z+hole.sz*d+Math.cos(a)*r*.62);
  }
  function freeSwim(f){
    const a=f.phase+f.age*f.speed, s=scene;
    const k=ease(f.age/1.6);
    if(f.i<3){
      const dance=state.phase==='reunion'?ease((state.elapsed-.48)/1.33):0;
      const angle=f.i*tau/3+clock*1.37+tau*dance;
      target.set(parent.p.x+.258*s.width*Math.sin(angle),parent.p.y+.219*s.height*Math.cos(angle),
        parent.p.z-.117-.061*Math.sin(2*angle));
      f.p.lerpVectors(f.from,target,k);
      if(f.age<.85){
        f.p.y+=.085*s.height*Math.sin(Math.PI*f.age/.85);
        aim.subVectors(parent.p,f.p);
      }
      return;
    }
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

  // Match the fish where the player's view crosses the surface. A distant
  // creature cannot swim to a stationary cursor and carry itself home.
  function engage(){
    const shallow=state.phase==='shallows';
    const active=shallow||state.phase==='reef'||state.phase==='whale';
    if(!active)return;
    const {pools}=state;
    const r=hole.r;
    if(!shallow){state.reach=r*.83;state.radius=r*.272;}
    hand.steer(ring,hole,state.reach);
    let nearby=null;
    if(shallow){
      // Only the nearest occupied cove assists. Keep the periphery
      // reachable, even at full extension and with mixed pool sizes.
      let distance=Infinity;
      for(const pool of pools){
        if(!fish.some(f=>f.pool===pool&&f.state==='pool'))continue;
        const d=Math.hypot(pool.x-ring.x,pool.z-ring.z)/pool.r;
        if(d<distance){distance=d;nearby=pool;}
      }
      if(nearby){
        state.radius=nearby.radius;
        const pull=.36*ease((1.55-distance)/1.1);
        ring.x+=pull*(nearby.x-ring.x);ring.z+=pull*(nearby.z-ring.z);
        ring.y=nearby.y+nearby.r*.25;
      }
    }
    // Do not bank a lift while the previous bubble is in flight.
    if(focus||state.visitorCount>=2||!fish.some(f=>f.state==='pool'||f.state==='reef')){
      if(hand.armed)hand.resetStroke();
      state.ready=null;return;
    }
    if(!hand.tracked||!hand.armed){
      state.ready=null;return;
    }
    let best=null,score=Infinity;
    for(const f of fish){
      if(shallow?f.state!=='pool'||f.pool!==nearby:f.state!=='reef'||f.age<.96)continue;
      if(shallow)point.copy(f.p);
      else{
        const t=(eye.y-hole.y)/Math.max(.01,eye.y-f.p.y);
        point.lerpVectors(eye,f.p,t);
        if(Math.hypot(point.x-hole.x,point.z-hole.z)>hole.r*.92)continue;
      }
      const d=Math.hypot(point.x-ring.x,point.z-ring.z);
      const margin=state.radius+(shallow?0:Math.min(f.size*.18,r*.13));
      if(d<margin&&d<score){best=f;score=d;}
    }
    // Brief grace for hand smoothing and reaction time at the rim.
    if(shallow&&state.ready!==null){
      const prior=fish[state.ready];
      const d=Math.hypot(prior.p.x-ring.x,prior.p.z-ring.z);
      // A small dead band stops siblings stealing a lit bubble on jitter.
      if(prior.pool!==nearby||d>state.radius*1.25)state.ready=null;
      else if(best&&d<state.radius&&d<score+.18*state.radius)best=prior;
    }
    if(best){
      if(state.ready!==best.i&&clock-lastCue>.7){cue('ready',ring);lastCue=clock;}
      state.ready=best.i;lastMatch=clock;
    }else if(clock-lastMatch>.16)state.ready=null;
    if(hand.lift<hand.threshold)return;
    hand.spend();
    if(state.ready===null){
      cue('miss',ring);
      if(!nearby||Math.hypot(ring.x-nearby.x,ring.z-nearby.z)>nearby.r*1.5)return;
      if(++nearby.misses>=3){
        nearby.misses=0;
        for(const f of fish)if(f.pool===nearby&&f.state==='pool'){
          f.slowUntil=Math.floor(f.turn)+1.35;
        }
      }
      return;
    }
    focus=fish[state.ready];state.ready=null;
    if(focus.pool)focus.pool.misses=0;
    move(focus,'held');cue('lift',focus.p,focus.kind);
  }
  function launch(f){
    if(clock<check)return;
    check=clock+.28;
    const trip=plan(scene,eye,f.pool||hole,f.size,f.i%2?1:-1);
    if(trip){f.trip=trip;move(f,'rise');}
  }
  function transfer(f,dt){
    if(f.state==='rise'){
      const t=ease(f.age/(f===whale?1.7:.81));
      f.p.lerpVectors(f.from,f.trip.path[0],t);
      aim.set(0,1,-.21);
      if(t===1){
        move(f,'visit');focus=null;
        cue('breach',f.p,f.kind);
      }
      return;
    }
    const {path,length}=f.trip;
    const t=clamp(f.age/finTime(f));
    // Two visitors may have waited at the same obstacle. Leave time
    // for a nod before the next youngster crosses the pane.
    if(f.i<3&&t>.78&&fish[state.greeting]?.age<.64){
      f.age-=dt;
      return;
    }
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
      if(f.i<3)state.greeting=f.i;
    }
  }

  function progress(){
    let n=0,visitors=0;
    for(const f of fish){
      if(home(f))n++;
      if(visit(f))visitors++;
    }
    state.rescued=n;state.visitorCount=visitors;
    if(state.phase==='spill'&&state.elapsed>=(state.flood?spillDuration:2.86)){
      state.flood=false;state.level=0;
      hand.centre();phase('shallows');cue('plop',hole);
    }else if(state.phase==='shallows'&&n===3){
      phase('reunion');cue('parade',parent.p);
    }else if(state.phase==='reunion'){
      const wave=clamp((state.elapsed-1.4)/1.25);
      if(wave===1&&state.wave<1)cue('plop',hole);
      state.wave=wave;
      if(state.elapsed>=3.14){
        phase('reef');
        for(let i=3;i<state.total;i++){
          const f=fish[i];move(f,'reef');swimReef(f);
        }
      }
    }else if(state.phase==='reef'&&n===state.total){
      phase('call');cue('call',hole);
      move(whale,'shadow');
    }else if(state.phase==='call'&&state.elapsed>2.8){
      phase('whale');move(whale,'reef');
    }else if(state.phase==='whale'&&home(whale)){
      phase('parade');cue('parade',whale.p);
      for(const f of fish)if(home(f))move(f,'parade');
    }else if(state.phase==='parade'&&state.elapsed>8.6)begin();
    state.owner=bowl?bowl.state.carrier||bowl.state.holds.find(h=>h.cord&&!h.lost)?.id||null:hand.owner;
    state.tracked=bowl?bowl.state.tracked:hand.tracked;
  }
  function pose(f,dt){
    const a=f.age,room=visit(f),hero=f===focus;
    const start=f.pool?Math.min(f.size,f.pool.r*(f.pool.shared?.445:.60))*(state.flood?1:f.pool.fill):Math.min(f.size,hole.r*1.15);
    const size=bowl&&bowl.state.cargo===f.i?bowl.state.size:
      room?f.trip.length:
      home(f)?mix(f.trip.length,f.size,ease(a)):
      f.state==='rise'?mix(start,f.trip.length,ease(a/.74)):
      start;
    f.mesh.scale.setScalar(size);
    f.basin.value=home(f)||f.state==='palm'||room&&a>.47||(state.flood&&f.p.z<scene.glass+.13)?0:1;
    const speed=Math.min(1,f.p.distanceTo(f.prev)/dt*1.7);
    const thrust=hero?1:speed;
    f.motion.x+=dt*rates[f.kind]*(.69+1.04*thrust);
    f.motion.y=thrust;
    f.motion.z=f.kind==='puff'&&room?ease(a*5)*(1-ease((a-1.05)*3)):0;
    f.motion.w=hero||room&&a<2?1:0;
    if(aim.lengthSq()<.000001)aim.subVectors(f.p,f.prev);
    if(aim.lengthSq()>.0000001)f.dir.lerp(aim.normalize(),1-Math.exp(-dt*(hero?15:8))).normalize();
    mat.lookAt(f.dir,zero,up);
    rot.setFromRotationMatrix(mat);
    f.mesh.quaternion.slerp(rot,1-Math.exp(-dt*19));
    f.mesh.rotateZ(.018*Math.sin(f.motion.x*.6)+(room&&f===whale?.035:0));
  }

  function step(dt,hands,s,opening,head){
    const moved=opening!==hole,newScan=scene!==s;
    scene=s;hole=opening;eye=head;state.opening=opening;
    clock+=dt;state.elapsed+=dt;
    if(!bowl)hand.read(hands,eye,hole.y,dt);
    if(!state.cycle)begin();
    else if(moved || (newScan&&['shallows','spill'].includes(state.phase)&&state.pools.some(p=>
      !clear(scene,p.x,p.y+.48,p.z,p.r+.035,true)))){
      state.ready=null;hand.resetStroke();
      if(state.phase==='shallows'||state.phase==='spill')arrange();
      if(focus&&!bowl){
        const base=focus.pool||hole;
        focus.p.set(base.x,base.y+(focus.pool?.16*base.r:-.09),base.z);
        move(focus,'held');
      }
    }
    if(state.phase==='spill'||state.phase==='shallows')shallows(dt);
    for(const f of fish){
      // Newly unlocked fish need a submerged pose before their first draw.
      if(f.state==='reef'||f.state==='shadow')f.mesh.visible=true;
      if(!f.mesh.visible)continue;
      f.prev.copy(f.p);aim.set(0,0,0);
      f.age+=dt;
      switch(f.state){
        case 'pool':{
          const drifting=state.flood&&state.elapsed<4.76;
          paddle(f,state.flood&&state.elapsed<4.5+f.i*.19?0:dt);
          if(drifting)washOut(f);
          break;
        }
        case 'reef':swimReef(f);break;
        case 'held':launch(f);break;
        case 'rise':case 'visit':case 'enter':transfer(f,dt);break;
        case 'free':freeSwim(f);break;
        case 'shadow':{
          const d=2.15-.42*state.elapsed;
          f.p.set(hole.x+hole.sx*d+1.45*(state.elapsed-1.35),hole.y-d,hole.z+hole.sz*d);
          break;
        }
        case 'parade':{
          const ring=f===whale?0:.37+.055*(f.slot%3), a=f.slot*2.4+state.elapsed*.55;
          const depth=.94+7.5*ease((state.elapsed-2.9)/5.7);
          target.set(.27*Math.sin(state.elapsed)+ring*Math.cos(a),ring*.66*Math.sin(a),
            s.glass-depth+(f===whale?0:.16+.07*(f.slot%4)));
          f.p.lerpVectors(f.from,target,ease(state.elapsed/2.35));
          break;
        }
      }
      if(!bowl||f!==focus)pose(f,dt);
    }

    if(bowl){
      const active=state.phase==='shallows'||state.phase==='reef'||state.phase==='whale';
      const old=bowl.state.cargo;
      bowl.update(dt,hands,s,hole,eye,fish,active);
      focus=fish[bowl.state.cargo]||null;
      if(old!==null){
        const rider=fish[old];
        rider.mesh.visible=bowl.state.visible||home(rider);
        // Hold a readable side profile in the bowl. Turn toward the
        // tank as the player extends their hand through the pane.
        aim.set(0,0,0);
        if(rider.state==='bowl'||rider.state==='palm'){
          const reach=bowl.state.reach;
          aim.set(.81*(1-reach),.31,.51-1.51*reach);
        }
        pose(rider,dt);
      }
      if(old!==null&&!focus&&home(fish[old])){
        fish[old].slot=state.rescued;
        if(old<3)state.greeting=old;
      }
      progress();
    }else{progress();engage();}
    family(dt);
    state.carrying=focus?.i??null;state.armed=hand.armed;
    for(const f of fish)state.fish[f.i].state=f.state;
  }
  return {step,state,fish,hand,parent,bowl,get idle(){return idle;},get carrying(){return focus;}};
}
