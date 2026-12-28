import { personality, react, expression, mischief, changeSpot } from './personality.js';
import * as T from 'three';
import { sfx } from '../kit.js';
import { choose, crossing, ease, finite, headingOf, layout, opening, portals, openingRound, refill, tag, THEMES, HOLLOW } from './hunt.js';
import { clearReach, clutter, furnitureBoxes, roomEdges, RECESS, TAG_DEPTH } from './placement.js';
import { places, tucked, material, REEF, CLOUD_PUFF } from './nooks.js';
import { exposed, inRoom, pushes } from './search.js';
import { fractures, windowed } from './fracture.js';
import { landscape } from './scenery.js';
import { earFlyer } from './peek.js';
import { spill } from './spill.js';
import { soundscape } from './soundscape.js';
import { voice } from './sound.js';
import { watch, bestScore } from './watch.js';

const up=T.Object3D.DEFAULT_UP;

export default {
  create({group,room,head,listener,space,origin,world,trackingClock=performance}) {
    room.setPortal(false);
    const localDir=new T.Vector3(),local=new T.Vector3(),lastEye=new T.Vector3();
    const eye=new T.Vector3(),forward=new T.Vector3(),q=new T.Quaternion();
    const paw=new T.Vector3(),aim=new T.Vector3(),from=new T.Vector3(),home=new T.Vector3();
    const point=new T.Vector3(),front=new T.Vector3();
    const stage=new T.Group(),hall=new T.Group(),seams=new T.Group(),backdrop=new T.Group();
    group.add(stage);stage.add(hall,seams);hall.add(backdrop);
    const toy=earFlyer(stage),flyer=toy.mesh,land=landscape(backdrop);
    const clockFace=watch(stage),drift=spill(stage),pick=pushes(),cross=crossing();
    const gates=[],{list,clock,place}=fractures(seams,gates);
    const state={phase:'hello',round:0,active:-1,inside:false,
      gates,search:null,found:0,remaining:120,best:bestScore()};
    let elapsed=0,visit=0,time=0,last=null,speech=0,prepared=1;
    let shown=false,met=false,voiceBox,scan,ready=false,centred=false,armed=false;
    let flightYaw=0,buddy,effects;
    const trick=mischief();
    const layouts=THEMES.map(()=>Math.floor(Math.random()*3));
    const start=new T.Vector3().copy(origin||{x:0,y:0,z:0});
    const begun=new T.Vector3();
    hall.visible=seams.visible=stage.visible=false;

    function sample(){
      if(!head)return false;
      group.worldToLocal(head.getWorldPosition(eye));
      head.getWorldQuaternion(q);
      forward.set(0,0,-1).applyQuaternion(q);
      group.getWorldQuaternion(q);
      forward.applyQuaternion(q.invert());
      return finite(eye)&&finite(forward);
    }
    function ahead(out,d,side,height,yaw=headingOf(forward)){
      return out.set(side,height,-d).applyAxisAngle(up,yaw).add(eye);
    }
    function say(kind,pos){
      centred=!pos;
      speech=voiceBox.say(kind,pos||ahead(front,.55,0,-.08));
    }
    function readRoom(){
      const area=space?.(),top=eye.y+.4,floor=area?.floorY??eye.y-1.6;
      return {area,floor,boxes:furnitureBoxes(world,group,room,floor,top),
        edges:roomEdges(world,group),mess:clutter(world,group,floor,top)};
    }
    function arrange(){
      scan=readRoom();
      const {area,boxes,edges,mess}=scan,yaw=headingOf(forward);
      const count=portals();
      const options={mess,shuffle:gates.length?Math.random:null,avoid:gates,count};
      const near=layout(eye,area,boxes,yaw,edges,options);
      if(!near[0]?.windowOnly && near.length===count)return near;
      const far=layout(begun.setY(eye.y),area,boxes,yaw,edges,options)
        .filter(g=>!g.windowOnly && Math.hypot(g.x-eye.x,g.z-eye.z)>.79);
      return far.length>1 && (near[0]?.windowOnly || far.length>near.length)?far:near;
    }
    function change(index,leaving=false){
      if(state.active===index)return;
      if(leaving && state.active>=0){
        const {search,active}=state;
        if(active===search.target && search.seen.has(active))
          changeSpot(search,places(search.themes[active],search.visits[active]));
        refill(search,gates.length,active);
      }
      cross(null,false);pick.reset();
      state.active=index;state.inside=false;
      visit=0;drift(0,null);effects?.quiet();
      if(index>=0){
        hall.position.copy(gates[index]);hall.rotation.y=gates[index].yaw;
        backdrop.position.z=gates[index].windowOnly?0:-RECESS;
        const visitState=state.search.visits[index];
        visitState.variant=(visitState.variant+1)%3;
      }
    }
    function close(){
      change(-1);hall.visible=seams.visible=false;
      flyer.material.stencilWrite=false;
      for(const l of list)l.mask.visible=false;
    }
    function hide(){
      close();flyer.visible=false;
      const next=arrange();
      elapsed=0;ready=false;
      if(!next.length){
        state.phase='waiting';
        clockFace.place(ahead(aim,.55,0,-.17),headingOf(forward));
        return;
      }
      gates.splice(0,gates.length,...next);
      state.search=openingRound(gates.length,state.round,state.search);
      for(const [i,id] of state.search.themes.entries()){
        state.search.visits[i].layout=layouts[id]++%3;
      }
      const search=state.search;
      buddy=personality(search.mood);
      search.trick=trick(state.found);
      if(search.trick)search.bolt=false;
      const here=search.visits[search.target],beds=places(search.themes[search.target],here);
      if(search.trick==='tiny'){
        search.spot=beds.reduce((best,b,i)=>b.height<beds[best].height?i:best,0);
      }
      if(search.trick==='decoy')here.decoy=(search.spot+1)%beds.length;
      state.round++;
      place();state.phase='search';
      clockFace.place(ahead(aim,.64,.32,-.27),headingOf(forward)-.46);
    }
    function face(){
      flyer.rotation.y=Math.atan2(eye.x-flyer.position.x,eye.z-flyer.position.z);
    }
    function contact(hands,tips,remote){
      paw.copy(toy.paw).multiply(flyer.scale).applyQuaternion(flyer.quaternion).add(flyer.position);
      const hit=tag(flyer.position,eye,hands,tips,remote) || tag(paw,eye,hands,tips,remote);
      // A push and a tag must be separate actions, also with a held reach.
      if(!hit){
        if(state.phase!=='search' || !pick.held)armed=true;
        return null;
      }
      return armed || hit.start?hit:null;
    }
    function celebrate(hand){
      from.copy(flyer.position);
      close();ready=false;state.found++;state.phase='caught';elapsed=0;
      hand.buzz?.(.27,68);
      say('tag',from);ahead(home,.57,.14,-.115);
    }
    function interlude(){
      const intro=state.phase==='hello',t=elapsed;
      if(!ready && (intro?t>=.79:speech<=0)){
        ready=true;say(intro?'hello':'again',home);
      }
      const u=ease(t/(intro ? .79 : .56));
      const vanish=ready?ease((.34-speech)/.34):0;
      flyer.visible=true;
      flyer.position.lerpVectors(intro?start:from,home,u);
      flyer.position.y+=Math.sin(u*Math.PI)*.14+.017*Math.sin(time*5)+vanish*.12;
      face();flyer.rotation.z=intro?-.21*Math.sin(u*Math.PI):Math.PI*2*u;
      flyer.scale.setScalar((intro ? .02+.98*u : 1)*(1-vanish)+.001);
      toy.pose(time,0,.24,intro?ease((t-.5)/.3):0,intro ? .34 : 1,0,false,1,0,
        {flight:Math.sin(Math.PI*u),talk:voiceBox.talk()});
      if(ready && speech<=0)hide();
    }
    function finish(){
      close();state.phase='finish';elapsed=0;armed=false;
      state.best=bestScore(Math.max(state.best,state.found));
      ahead(home,.44,0,-.06);
      clockFace.place(ahead(aim,.52,0,-.30),headingOf(forward));
      voiceBox.squeak(home,true);
    }
    function finale(hands,tips){
      if(eye.distanceTo(home)>.68 || eye.distanceTo(home)<.29){
        ahead(home,.44,0,-.06);
        clockFace.place(ahead(aim,.52,0,-.30),headingOf(forward));
      }
      const u=ease(elapsed/.48);
      flyer.visible=true;flyer.position.copy(home);
      flyer.position.y+=.016*Math.sin(time*5)+.07*Math.sin(Math.PI*u);
      flyer.scale.setScalar(u);face();flyer.rotation.z=.14*Math.sin(time*5);
      toy.pose(time,0,.17,1,.78,0,false,1,1,{flight:1-u});
      if(elapsed<.65 || !contact(hands,tips,false))return;
      state.search=null;
      state.found=state.round=0;state.remaining=120;
      begun.copy(eye);hide();
    }
    function bolt(){
      flightYaw=headingOf(forward);
      ahead(home,.38,0,-.15,flightYaw);
      // Check both ends of the flutter before committing to it.
      for(const side of [-.105,0,.105]){
        if(!clearReach(eye,ahead(aim,.41,side,-.15,flightYaw),scan))return false;
      }
      from.copy(flyer.position);
      close();state.phase='flutter';elapsed=0;armed=false;
      centred=false;voiceBox.squeak(home);speech=.27;
      return true;
    }
    function flutter(hands,tips){
      const t=elapsed,u=ease(t/.75);
      // Fixed in the room. He never leads a child away from the reveal.
      point.set(.105*Math.sin(2.5*t),.044*Math.sin(t*3.6),.021*Math.sin(t*3))
        .applyAxisAngle(up,flightYaw).add(home);
      const d=eye.distanceTo(point);
      if(t>=6 || d>.56 || d<.28 || !clearReach(eye,point,scan)){
        voiceBox.squeak(ahead(front,.46,0,-.1),true);
        state.phase='laugh';elapsed=0;flyer.visible=false;speech=.54;return;
      }
      flyer.position.lerpVectors(from,point,u);
      flyer.position.y+=.086*Math.sin(Math.PI*u);
      face();flyer.rotation.z=-.19*Math.cos(2.5*t);
      toy.pose(time,0,.15,.8,.45,0,false,1,1,{flight:1});
      if(u<1)return;
      const hand=contact(hands,tips,false);
      if(hand)celebrate(hand);
    }

    function animateSearch(dt,hands,tips){
      const search=state.search;
      const old=state.active;
      if(old>=0){
        local.copy(eye).sub(hall.position).applyAxisAngle(up,-hall.rotation.y);
        const open=!gates[old].windowOnly && list[old].uniforms.spread.value>.79;
        const before=state.inside;
        localDir.copy(forward).applyAxisAngle(up,-hall.rotation.y);
        state.inside=cross(local,open,localDir,gates[old]);
        if(!state.inside && local.z<-.012)change(-1);
        if(before!==state.inside)sfx.noise({type:'lowpass',f:1400,f2:360,d:.22,peak:.025});
      }
      if(!state.inside)change(choose(gates,eye,forward,state.active,hands),true);
      const active=state.active;
      seams.visible=!state.inside;
      hall.visible=flyer.visible=false;
      let opened=false;
      for(let i=0;i<gates.length;i++){
        const l=list[i],u=l.uniforms;
        const born=ease(elapsed/.53);
        const dist=eye.distanceTo(l.root.position);
        l.root.visible=born>.005 && (i===active || dist>.32);
        u.birth.value=born;
        u.checked.value=search.seen.has(i)&&i!==active?1:0;
        const target=i===active?opening(gates[i],eye):0;
        if(i===active && !gates[i].windowOnly)u.spread.value=target;
        else u.spread.value+=(target-u.spread.value)*(1-Math.exp(-dt*14));
        const showing=i===active && born>.9 && u.spread.value>.13;
        l.mask.visible=showing&&!state.inside;
        l.film.visible=!showing;
        if(showing)opened=true;
      }
      if(!ready && elapsed>.55){ready=true;if(!search.revealed)say('ready');}
      if(!opened){effects.quiet();drift(0,null);visit=0;pick.reset();return;}
      hall.visible=true;
      const gate=gates[active],theme=search.themes[active],here=search.visits[active];
      const target=active===search.target,spread=list[active].uniforms.spread.value;
      local.copy(eye).sub(hall.position).applyAxisAngle(up,-gate.yaw);
      visit+=dt;
      effects.air(gate,theme,time);
      if(visit>.85 && !search.seen.has(active))search.seen.add(active);
      drift(visit,gate,theme,eye,scan.floor,here.variant);
      const {moves}=here,spots=places(theme,here);
      let available=0,proximity=0;
      for(let i=0;i<spots.length;i++){
        if(moves[i] || !exposed(local,spots[i],gate,spread,state.inside))continue;
        available|=1<<i;
        inRoom(aim,gate,spots[i]);
        let distance=Infinity;
        for(const h of hands)distance=Math.min(distance,aim.distanceTo(h.shape?.palm||h));
        for(const t of tips)distance=Math.min(distance,Math.hypot(aim.x-t.x,aim.y-t.y,aim.z-t.d));
        here.flex[i]+=(ease((.245-distance)/.145)-here.flex[i])*(1-Math.exp(-dt*24));
        if(target && i===search.spot)proximity=ease((.37-distance)/.24);
      }
      let index=pick(gate,eye,hands,tips,visit>.18 && spread>.65,spots,available);
      if(target && search.trick==='spring' && index<0 && visit>2.35 && spread>.8 &&
          (available & 1<<search.spot)){
        index=search.spot;
        search.trick=null;
        buddy.mood='startled';
      }
      if(index>=0){
        search.seen.add(active);
        moves[index]=.001;
        effects.touch(inRoom(aim,gate,spots[index]),material(spots[index].style));
        if(!target && spots.every((_,i)=>moves[i]))say('nope');
        if(target && index===search.spot)armed=false;
      }
      for(let i=0;i<spots.length;i++)if(moves[i] && moves[i]<1){
        const m=material(spots[i].style);
        moves[i]=Math.min(1,moves[i]+dt/(m===REEF?.48:m===CLOUD_PUFF?.47:.42));
      }
      land.show(theme,time,state.inside,here);
      if(!target)return;

      // The same skinned character is tucked behind the cover before
      // contact. Let the cover move first, then rise and lean forward.
      const spot=spots[search.spot],progress=moves[search.spot],u=ease((progress-.22)/.78);
      const side=spot.x>0?-1:1;
      inRoom(aim,gate,spot);
      const facing=front.copy(aim).sub(eye).normalize().dot(forward);
      if(!progress && react(buddy,dt,facing,proximity,index>=0) && !speech)
        voiceBox.giggle(aim);
      const acting=expression(buddy,u,side,time);
      tucked(point,spot);
      point.x+=(spot.x-point.x)*u;
      point.y+=(-.09-point.y)*u+.005*Math.sin(time*4)+.019*Math.sin(Math.PI*u);
      point.z+=(-TAG_DEPTH-point.z)*u;
      point.x+=acting.x;point.y+=acting.y;
      const flip=search.trick==='inverted'?1-u:0;
      point.y+=.117*flip;
      if(search.trick==='tiny'){
        point.x+=side*.084*(1-u);point.y+=.058*(1-u);
      }
      // Duck back into the landscape only if the player hasn't tagged him.
      // The next portal is already placed. No flight across the room.
      const escape=search.escape;
      if(escape){
        const dip=ease((escape.age-1.15)/.48);
        point.z-=.55*dip;point.y+=.28*dip;
      }
      inRoom(flyer.position,gate,point);
      flyer.visible=true;flyer.scale.setScalar(.93);
      const look=Math.atan2(local.x-point.x,local.z-point.z-backdrop.position.z);
      flyer.rotation.set(0,gate.yaw+look*(.22+.78*u),.09*Math.sin(time*4)*u+acting.tilt+Math.PI*flip);
      windowed(flyer.material,state.inside);
      toy.pose(time,side*buddy.peek*(1-u),.16,u,acting.joy,1-u,theme===HOLLOW,side,u,{...acting.pose,talk:voiceBox.talk()});
      if(u<1)return;
      if(!search.revealed){
        search.revealed=true;
        if(search.bolt && bolt())return;
        if(search.trick==='escape'){
          search.trick=null;
          for(let j=1;j<gates.length;j++){
            const dest=(active+j)%gates.length,other=search.visits[dest];
            if(search.seen.has(dest))continue;
            const free=places(search.themes[dest],other).findIndex((_,k)=>!other.moves[k]);
            if(free<0)continue;
            search.escape={dest,spot:free,age:0};
            break;
          }
        }
        if(search.escape)voiceBox.giggle(flyer.position);
        else say('spot',flyer.position);
      }
      if(escape){
        escape.age+=dt;
        if(escape.age>=1.63){
          search.target=escape.dest;search.spot=escape.spot;
          search.visits[escape.dest].moves[escape.spot]=.001;
          search.escape=null;search.revealed=false;armed=false;flyer.visible=false;
          buddy=personality('glee');
          return;
        }
        if(escape.age>1.15)return;
      }
      if(!exposed(local,point,gate,spread,state.inside) ||
        aim.copy(flyer.position).sub(eye).normalize().dot(forward)<.55)return;
      const hit=contact(hands,tips,gate.windowOnly);
      if(hit)celebrate(hit);
    }

    return {
      state,
      opened(){shown=true;},
      update(dt,t,tips=[],hands=[]){
        const now=trackingClock.now();
        const gap=last!==null && now-last>260;last=now;
        if(!sample() || gap || (met && eye.distanceTo(lastEye)>.48)){
          change(-1);stage.visible=false;
          if(finite(eye))lastEye.copy(eye);
          return;
        }
        lastEye.copy(eye);
        if(!voiceBox){voiceBox=voice(stage,listener);effects=soundscape(stage,listener);}
        if(prepared<THEMES.length){
          land.prepare(prepared,layouts[prepared]%3);
          prepared++;
        }
        if(!shown)return;
        stage.visible=true;
        if(!met){met=true;begun.copy(eye);ahead(home,.61,0,-.115);}
        dt=Math.min(dt,.05);elapsed+=dt;time+=dt;clock.value=time;
        if(centred && speech>0)voiceBox.move(ahead(front,.55,0,-.08));
        const playing=Math.max(0,dt-speech);
        speech=Math.max(0,speech-dt);
        if(state.phase==='search' || state.phase==='flutter'){
          state.remaining=Math.max(0,state.remaining-playing);
          if(state.remaining<=0)finish();
        }
        switch(state.phase){
          case 'search': animateSearch(dt,hands,tips);break;
          case 'flutter': flutter(hands,tips);break;
          case 'laugh': if(!speech)hide();break;
          case 'finish': finale(hands,tips);break;
          case 'waiting': if(elapsed>1)hide();break;
          default: interlude();
        }
        clockFace.update(state,eye);
      },
      dispose(){
        effects?.dispose();voiceBox?.dispose();toy.dispose();land.dispose();
        room.setPortal(true);
      }
    };
  }
};
