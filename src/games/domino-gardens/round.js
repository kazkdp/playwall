import { Vector3 } from 'three';
import { ballRadius, handForRound, clamp, smooth, distance } from './settings.js';
import { garden, search, plant, extend, connected } from './planner.js';
import { cascade, strike } from './cascade.js';
import { grip, input, launch, fly } from './interaction.js';

// The host reserves the pull-ring column even when the hand is in front
// of the ring. Keep the whole tray on the reachable side of that column.
function trayTarget(out,eye,room,width,wallWidth){
  const ring=wallWidth*.5+.045;
  const pad=.23+width*.5;
  const x=Math.abs(eye.x-ring)<pad ? ring+(eye.x>ring?pad:-pad) : eye.x;
  out.set(x,clamp(eye.y-.34,room.floor+.49,room.floor+1.44),Math.max(.23,eye.z-.42));
  for(const b of room.obstacles){
    if(out.x+width/2<b.x0||out.x-width/2>b.x1||out.z+.08<b.z0||out.z-.08>b.z1||
       out.y-room.floor>b.top+.16||out.y-room.floor<b.bottom-.12)continue;
    if(room.floor+b.top+.17<eye.y-.18)out.y=room.floor+b.top+.17;
    else if(b.z1+.11<eye.z-.16)out.z=b.z1+.11;
    else out.z=Math.max(out.z,eye.z-.19);
  }
}
function item(kind,portal,i){
  return {kind,ball:kind==='gold',mode:'arrive',age:-i*.072,scale:0,near:0,spin:0,yaw:0,
    p:portal.clone(),previous:new Vector3(),v:new Vector3(),target:new Vector3(),
    r:kind==='gold'?ballRadius:.074};
}

export function roundController({portal,scan,audio,view,wallWidth=1.1,seed=1447}){
  const grips=[grip('left'),grip('right')],dock=new Vector3(),a=new Vector3(),b=new Vector3();
  let planning=null,room,g,objects=[],wave=null,elapsed=0,time=0,width=0,drawer=0,placed=0,active=false;
  const state={round:0,phase:'opening',tiles:0,placed:0,peakMoving:0,fallen:0,
    get items(){return objects;},get audioPeak(){return audio.peak;},
    get bounds(){return room&&[room.x0,room.x1,room.z0,room.z1,room.floor];},
    get dock(){return dock;}};
  const sound=audio.play;
  function effect(event,p,index){sound(event,p,index,room.floor);}
  function phase(name){state.phase=name;elapsed=0;}
  function start(){
    room=scan();g=garden();view.reset(room.floor);
    placed=state.placed=state.tiles=state.fallen=0;wave=null;
    const deck=handForRound(state.round,room.area);
    objects=deck.map((k,i)=>item(k,portal,i));width=view.rack(objects);
    drawer=0;view.pulse();sound('pick',portal);phase('plant');
  }
  function release(o,v){
    launch(o,v,room.floor);sound('toss',o.p);
    if(o.ball)phase('bowl');
  }
  function impact(o,id){
    if(wave)return;
    wave=cascade(g,[id],effect);
    o.mode='spent';o.age=0;
    sound('hit',o.p);view.pulse(true);phase('cascade');
  }
  function contact(prev,p){
    a.copy(prev);b.copy(p);a.y-=room.floor;b.y-=room.floor;
    const hit=strike(g.tiles,a,b);
    if(!hit)return false;
    p.lerpVectors(prev,p,hit.time);
    impact(objects[0],hit.id);return true;
  }
  function assist(o,dt){
    if(o.p.y>room.floor+.078||o.age<.38)return;
    let best=null,range=1.04;
    for(const t of g.tiles){
      if(t.y>.054)continue;
      const d=distance(t,o.p);
      if(d<range){range=d;best=t;}
    }
    if(!best||o.v.lengthSq()>1.8)return;
    // A weak pull towards the nearest line. Only swept contact starts a wave.
    const speed=clamp(3*range,.35,1.23)/Math.max(.001,range);
    const k=1-Math.exp(-dt*9);
    o.v.x+=((best.x-o.p.x)*speed-o.v.x)*k;
    o.v.z+=((best.z-o.p.z)*speed-o.v.z)*k;
  }
  function land(o){
    if(!planning){
      const next=scan();next.floor=room.floor;room=next;
      planning={item:o,job:search(g,room,o.kind,o.p,seed+state.round*71129+placed*19873)};
    }
    const until=performance.now()+1.25;
    let step;
    do step=planning.job.next();while(!step.done&&performance.now()<until);
    if(!step.done)return;
    const p=step.value;
    planning=null;
    const plot=p?plant(g,p,time+.24):extend(g,room,o.kind,time+.24);
    if(!plot){o.mode='return';o.age=0;return;}
    o.mode='settle';o.age=0;o.previous.copy(o.p);
    o.target.set(plot.x,room.floor+.02,plot.z);
    placed++;state.tiles=g.tiles.length;state.placed=placed;
    view.register(g,time+.24);
  }
  function move(o,i,dt){
    o.age+=dt;
    if(o.mode==='arrive'||o.mode==='ready'||o.mode==='return'){
      const first=i===0||objects[i-1]?.mode==='used';
      const k=o.mode==='ready'?1:smooth(o.age/.52);
      const lead=first?.053:0;
      const x=dock.x+(i-(objects.length-1)/2)*.099;
      const y=dock.y+lead+.009*Math.sin(time*3+i)+o.near*.019;
      const z=dock.z+lead+o.near*.024;
      if(o.mode==='arrive'){
        o.scale=k;o.p.set(portal.x+(x-portal.x)*k,portal.y+(y-portal.y)*k+.07*Math.sin(k*Math.PI),portal.z+(z-portal.z)*k);
      }else{
        a.set(x,y,z);
        o.p.lerp(a,1-Math.exp(-dt*(o.mode==='ready'?15:8)));
        o.scale=Math.min(1,o.scale+dt*5);
      }
      o.yaw=.29*Math.sin(time*2.2+i);o.spin*=.8;
      if(k===1)o.mode='ready';
    }else if(o.mode==='held'){
      if(o.ball&&!o.glint){o.glint=true;view.pulse(true);}
    }else if(o.mode==='flying'){
      if(o.ball)assist(o,dt);
      fly(o,dt,room,contact,sound);
      if(o.ball&&!wave){
        if(o.bounces&&Math.floor(o.age*10)!==Math.floor((o.age-dt)*10))sound('roll',o.p);
        if(o.age>2.65){o.mode='return';o.glint=false;o.age=0;phase('ball');}
      }
    }else if(o.mode==='settle'){
      const k=smooth(o.age/.255);
      o.p.lerpVectors(o.previous,o.target,k);o.p.y+=.09*Math.sin(k*Math.PI);o.scale=1-k;
      if(k===1){o.mode='used';sound('lock',o.p);}
    }else if(o.mode==='spent'){
      o.p.y=Math.max(room.floor+ballRadius,o.p.y-dt*1.6);o.spin+=dt*4;
      if(state.phase==='return'){o.p.lerp(portal,dt*5);o.scale=1-smooth(elapsed/.85);}
    }
  }
  function update(dt,hands,eye){
    if(!active)return;
    dt=clamp(dt,0,.1);time+=dt;elapsed+=dt;
    trayTarget(a,eye,room,width,wallWidth);
    if(time===dt)dock.copy(a);
    if(dock.distanceToSquared(a)>.004)dock.lerp(a,1-Math.exp(-dt*3));
    for(const o of objects)o.near=0;
    for(const gr of grips){
      let hand=null;
      for(let j=0;j<hands.length;j++)if(hands[j].id===gr.id){hand=hands[j];break;}
      input(gr,hand,objects,time,dt,release,sound);
    }
    let pending=0,planned=false;
    for(let i=0;i<objects.length;i++){
      const o=objects[i];move(o,i,dt);
      if(o.mode==='landed'&&!planned&&(!planning||planning.item===o)){land(o);planned=true;}
      if(o.mode!=='used')pending++;
    }
    if(state.phase==='plant'){
      const growth=view.grow(time,effect);
      if(!growth&&!pending&&placed===objects.length&&time>=g.finish&&connected(g)){
        objects=[item('gold',portal,0)];width=view.rack(objects);
        phase('ball');view.pulse(true);sound('chime',portal);
      }
    }else if(state.phase==='cascade'){
      const done=wave.step(elapsed,view.drawTile);
      view.actuate(g,elapsed);state.fallen=wave.settled;
      state.peakMoving=Math.max(state.peakMoving,wave.active.length);
      if(done){phase('admire');sound('finish',portal);view.pulse();}
    }else if(state.phase==='admire'&&elapsed>1.26){
      phase('return');view.collect(g);view.pulse();sound('return',portal);
    }else if(state.phase==='return'&&view.recycle(elapsed)){
      state.round++;start();
    }
    drawer=clamp(drawer+dt*(state.phase==='plant'?3:-4));
    view.display(objects,dock,width,time,smooth(drawer));
  }
  return {state,update,get garden(){return g;},
    opened(){if(active)return;active=true;audio.open();start();},
    dispose(){active=false;objects=[];planning=wave=g=room=null;for(const gr of grips)gr.held=null;audio.dispose();}};
}
