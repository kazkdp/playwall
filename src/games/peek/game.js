import { nest, sealGeometry } from './nest.js';
import * as T from 'three';
import { sfx } from '../kit.js';
import { choose, crossing, deal, ease, finite, headingOf, layout, opening, round, tag } from './hunt.js';
import { roomEdges, RECESS, TAG_DEPTH } from './placement.js';
import { fractures, windowed } from './fracture.js';
import { landscape, paints } from './scenery.js';
import { earFlyer } from './peek.js';
import { glints } from './glints.js';
import { tracks, drifts } from './clues.js';
import { hidingSpot, runAway } from './escape.js';
import { voice } from './sound.js';

function furniture(group, room) {
  group.updateWorldMatrix(true,false);
  const inv=new T.Matrix4().copy(group.matrixWorld).invert();
  return (room.furniture?.()||[]).map(b=>Object.assign(new T.Box3(
    new T.Vector3().fromArray(b.min),new T.Vector3().fromArray(b.max)
  ).applyMatrix4(inv),{label:b.label}));
}
const limit=v=>Math.max(-1,Math.min(1,v));

export default {
  create({group,room,head,listener,space,origin,world,trackingClock=performance}) {
    room.setPortal(false);
    const localDir=new T.Vector3();
    const eye=new T.Vector3(),forward=new T.Vector3(),q=new T.Quaternion();
    const point=new T.Vector3(),local=new T.Vector3(),lastEye=new T.Vector3();
    const paw=new T.Vector3();
    const aim=new T.Vector3(),from=new T.Vector3(),home=new T.Vector3();
    const stage=new T.Group(),hall=new T.Group(),seams=new T.Group();
    group.add(stage);stage.add(hall,seams);
    const backdrop=new T.Group();
    const outdoors=new T.Group();hall.add(backdrop);backdrop.add(outdoors);
    const toy=earFlyer(stage),flyer=toy.mesh,land=landscape(outdoors);
    function sample(){
      if(!head)return false;
      group.worldToLocal(head.getWorldPosition(eye));
      head.getWorldQuaternion(q);
      forward.set(0,0,-1).applyQuaternion(q);
      group.getWorldQuaternion(q);
      forward.applyQuaternion(q.invert());
      return finite(eye)&&finite(forward);
    }
    const stars=glints(stage);
    const valid=sample();
    if(!valid)eye.set(0,.18,.8);
    const heading=headingOf(forward);
    function scan(yaw,count){
      return layout(eye,valid?space?.():null,furniture(group,room),yaw,roomEdges(world,group)).slice(0,count);
    }
    const gates=scan(heading,5);
    const loft=nest(backdrop);
    const bend=new T.Vector3(),departure=new T.Vector3(),arrival=new T.Vector3();
    let source=-1,homeAge=0,homeReady=false,released=false;

    const {list,clock,place}=fractures(seams,gates,sealGeometry());
    const trail=tracks(backdrop),drift=drifts(seams,gates),getaway=runAway(stage);
    const cross=crossing();
    const souvenirs=new Set();
    const state={phase:'hello',round:1,active:-1,inside:false,
      gates,search:round(gates,deal(gates.length,souvenirs)),found:0,expedition:1,completed:0,
      souvenirs,sealed:0};
    let elapsed=0,visit=0,wait=0,nextHint=5,time=0,last=0;
    let handClose=0, hintTime=-10;
    let voiceBox, prepared=1,wasSeen=false;
    const start=new T.Vector3().copy(origin||{x:0,y:0,z:0});
    function greet(yaw,side) {
      const c=Math.cos(yaw),s=Math.sin(yaw);
      home.set(eye.x-.61*s+side*c,eye.y-.115,eye.z-.61*c-side*s);
    }
    greet(heading,0);
    hall.visible=seams.visible=false;
    flyer.position.copy(start);flyer.scale.setScalar(.001);
    lastEye.copy(eye);

    function change(index){
      if(state.active===index)return;
      cross(null,false);
      state.active=index;state.inside=false;
      visit=handClose=0;wasSeen=false;
      // Only reset the entrance. The hunt remembers where Peek got to.
      if(index>=0){
        hall.position.copy(gates[index]);hall.rotation.y=gates[index].yaw;
        backdrop.position.z=gates[index].windowOnly?0:-RECESS;
      }
    }
    function unmask(){
      flyer.material.stencilWrite=false;
      hall.visible=false;
      for(const l of list)l.mask.visible=false;
    }
    function celebrate(hand){
      getaway.hat.visible=false;
      from.copy(flyer.position);
      if(state.phase==='gold'){
        state.phase='depart';
      }else{
        source=state.search.target;
        gates[source].sealed=true;state.sealed++;
        state.souvenirs.add(state.search.themes[source]);
        state.found++;state.phase='caught';
      }
      elapsed=0;seams.visible=false;
      state.inside=false;change(-1);unmask();
      hand.buzz?.(.27,68);
      stars.burst(from);
      voiceBox.call(from,true);
      // Keep the victory hop to the side of the viewer, never at the nose.
      greet(headingOf(forward),.19);
    }
    function interlude(){
      const intro=state.phase==='hello';
      const t=elapsed, end=intro?3.54:1.98;
      const u=ease(t/(intro ? .79 : .56));
      const vanish=ease((t-end+.43)/.43);
      unmask();seams.visible=state.phase==='caught';flyer.visible=true;
      if(seams.visible){
        drift(0,null);
        for(let i=0;i<gates.length;i++){
          const l=list[i];
          l.root.visible=eye.distanceTo(l.root.position)>.32;
          if(gates[i].sealed)showSeal(l,i,i===source?ease(t/.36):1);
          else l.film.visible=true;
        }
      }
      flyer.position.lerpVectors(intro?start:from,home,u);
      flyer.position.y+=Math.sin(u*Math.PI)*.17+.017*Math.sin(time*5)+vanish*.14;
      flyer.rotation.y=Math.atan2(eye.x-flyer.position.x,eye.z-flyer.position.z);
      flyer.rotation.z=intro?-.21*Math.sin(u*Math.PI):Math.PI*2*u;
      const scale=(intro ? .02+.98*u : 1)*(1-vanish)+.001;
      flyer.scale.set(scale*(1+vanish*.27),scale*(1-.24*vanish),scale);
      const cover=ease((t-1.32)/.32)*(1-ease((t-2.47)/.25));
      toy.pose(time,0,.24,intro?cover:0,intro?ease(t/.62)*(1-ease((t-1)/.39)):0,
        intro?ease((t-2.73)/.21):1,cover,false,1,0,{flight:Math.sin(Math.PI*u)});
      if(intro && t>=.79 && !wasSeen){voiceBox.call(flyer.position,true);wasSeen=true;}
      if(t>=end){
        stars.burst(flyer.position);
        sfx.noise({type:'highpass',f:2100,f2:6900,d:.26,peak:.029});
        if(intro)begin('search');
        else if(state.phase==='depart')nextTrip();
        else if(state.sealed===gates.length){
          state.completed++;
          begin('finale');
        }else{
          const themes=state.search.themes;
          state.search=round(gates,themes,state.search);
          state.round++;
          if(state.sealed%2===0)launch();
          else begin('search');
        }
        flyer.visible=false;
        for(const l of list)l.uniforms.spread.value=0;
      }
    }
    function begin(phase){
      state.phase=phase;elapsed=wait=0;nextHint=5;hintTime=-10;
      lastEye.copy(eye);handClose=visit=0;
    }
    function nextTrip(){
      state.expedition++;state.sealed=0;state.round++;
      const turn=state.expedition%2 ? -.34 : .34;
      gates.splice(0,gates.length,...scan(headingOf(forward)+turn,Math.min(10,state.expedition+4)));
      place();outdoors.visible=true;loft.mesh.visible=false;
      const themes=deal(gates.length,souvenirs);
      state.search=round(gates,themes,state.search);
      begin('search');
    }
    function showSeal(l,i,size){
      l.mask.visible=l.film.visible=l.border.visible=false;
      l.seal.visible=true;l.seal.position.set(0,.025*Math.sin(time*2+i),0);
      l.seal.rotation.set(0,.35*Math.sin(time*3+i),.13*Math.sin(time*4+i));
      l.seal.scale.setScalar(size*(.11+.011*Math.sin(time*5+i)));
    }
    function finale(){
      seams.visible=true;drift(0,null);
      for(let i=0;i<gates.length;i++){
        const l=list[i],u=ease((elapsed-.42-i*.067)/.62);
        l.root.visible=eye.distanceTo(l.root.position)>.32 && u<1;
        showSeal(l,i,(1-u)*(1+.6*Math.sin(Math.PI*u)));
        l.seal.rotation.y+=u*Math.PI*2;
        l.seal.position.y+=u*.42;
      }
      if(elapsed<1.18+gates.length*.067)return;
      gates.splice(0,gates.length,...scan(headingOf(forward),1));
      place();loft.collect(state.souvenirs);loft.mesh.visible=true;outdoors.visible=false;
      homeAge=0;homeReady=released=false;
      state.search={target:0,themes:[0],seen:new Set()};
      begin('gold');
      voiceBox.call(gates[0],true);
      stars.guide(eye,headingOf(forward),gates[0]);
    }
    // The player can watch the whole crossing from one spot. Both ends
    // are fixed in room space, and the flight never needs a midair tag.
    function launch(){
      begin('flight');
      departure.copy(gates[source]);arrival.copy(gates[state.search.target]);
      const yaw=headingOf(forward),s=Math.sin(yaw),c=Math.cos(yaw);
      const sign=(arrival.x-eye.x)*c-(arrival.z-eye.z)*s<0?-1:1;
      bend.set(eye.x-.89*s+.66*c*sign,eye.y+.69,eye.z-.89*c-.66*s*sign);
      voiceBox.call(departure);
    }
    function fly(){
      const t=ease((elapsed-.32)/2.42),i=state.search.target;
      seams.visible=true;drift(0,null);
      for(let k=0;k<gates.length;k++){
        const l=list[k],u=l.uniforms;
        l.root.visible=eye.distanceTo(l.root.position)>.32;
        if(gates[k].sealed && (k!==source || t>.22)){showSeal(l,k,1);continue;}
        l.mask.visible=l.seal.visible=false;l.film.visible=l.border.visible=true;
        u.birth.value=1;u.checked.value=0;
        u.ink.value.setHex(paints[state.search.themes[k]][0]);
        u.hint.value=k===i?ease(t):0;
        u.spread.value=k===source?1-ease(t/.22):k===i?ease((t-.68)/.32):0;
      }
      point.copy(departure).multiplyScalar((1-t)**2).addScaledVector(bend,2*t*(1-t))
        .addScaledVector(arrival,t*t);
      const d=eye.distanceTo(point);
      flyer.visible=true;flyer.position.copy(point);
      flyer.rotation.set(-.1,Math.atan2(eye.x-point.x,eye.z-point.z)+.36*Math.sin(6*t),.37*Math.sin(7*t));
      flyer.scale.setScalar(.001+ease(elapsed/.55)*(1-ease((t-.91)/.09))*ease((d-.16)/.31));
      toy.pose(time,0,.14,0,0,.14,0,false,1,0,{flight:1});
      if(t<1){stars.wake(departure,bend,arrival,t,eye);return;}
      flyer.visible=false;stars.burst(arrival);voiceBox.call(arrival,true);
      begin('search');elapsed=1.1;hintTime=time;
      if(aim.copy(arrival).sub(eye).normalize().dot(forward)<.42)
        stars.guide(eye,headingOf(forward),arrival);
      list[i].uniforms.spread.value=0;
    }
    function visitHome(dt,hands,tips,gate){
      windowed(loft.mesh.material,state.inside);
      homeAge+=dt;
      const offer=ease((homeAge-1.8)/.66);
      point.set(.22*Math.sin(homeAge*1.5)*(1-offer),-.13+.045*Math.sin(3*homeAge)*(1-offer),
        backdrop.position.z-.47+.19*offer).applyAxisAngle(T.Object3D.DEFAULT_UP,gate.yaw).add(hall.position);
      flyer.visible=true;flyer.position.copy(point);flyer.scale.setScalar(1);
      flyer.rotation.set(0,Math.atan2(eye.x-point.x,eye.z-point.z),.1*Math.sin(homeAge*3));
      windowed(flyer.material,state.inside);
      toy.pose(time,0,.24,0,.83+.17*Math.sin(time*5),.45*(1-offer),0,false,1,offer);
      if(!homeReady && offer===1){voiceBox.call(point,true);homeReady=true;}
      // A held reach used to open a compact door must not dismiss the reward.
      if(offer===1){
        const hand=contact(hands,tips,gate.windowOnly);
        if(!hand)released=true;
        else if(released && aim.copy(point).sub(eye).normalize().dot(forward)>.6)celebrate(hand);
      }
    }
    function contact(hands,tips,remote){
      paw.copy(toy.paw).multiply(flyer.scale).applyQuaternion(flyer.quaternion).add(point);
      return tag(point,eye,hands,tips,remote) || tag(paw,eye,hands,tips,remote);
    }
    function checkTag(hands,tips,remote){
      const hit=contact(hands,tips,remote);
      if(hit)celebrate(hit);
    }
    function inRoom(dt,hands,tips){
      const {u,rise,arrived,call,guide,surface}=getaway.update(dt,point);
      if(arrived)stars.burst(point);
      if(call)voiceBox.call(getaway.hat.position);
      if(guide || (call && aim.copy(point).sub(eye).normalize().dot(forward)<.4))stars.guide(eye,headingOf(forward),point);
      flyer.position.copy(point);
      flyer.rotation.set(0,Math.atan2(eye.x-point.x,eye.z-point.z),.32*Math.sin(u*2*Math.PI));
      const distance=eye.distanceTo(point);
      flyer.scale.setScalar((.77+.23*rise)*ease((distance-.12)/.25)+.001);
      toy.pose(time,0,.4,0,rise,Math.sin(u*Math.PI),0,false,1,rise,
        {tongue:Math.sin(rise*Math.PI),flight:Math.sin(u*Math.PI)});
      if(rise>.93 && aim.copy(point).sub(eye).normalize().dot(forward)>.55)
        checkTag(hands,tips,surface || gates[0].windowOnly);
    }
    function animateSearch(dt,hands,tips){
      const search=state.search;
      const gold=state.phase==='gold';
      const old=state.active;
      if(old>=0){
        local.copy(eye).sub(hall.position).applyAxisAngle(T.Object3D.DEFAULT_UP,-hall.rotation.y);
        const ready=!gates[old].windowOnly && list[old].uniforms.spread.value>.79;
        const before=state.inside;
        localDir.copy(forward).applyAxisAngle(T.Object3D.DEFAULT_UP,-hall.rotation.y);
        state.inside=cross(local,ready,localDir,gates[old]);
        if(!state.inside && local.z<-.012)change(-1);
        if(before!==state.inside)sfx.noise({type:'lowpass',f:1400,f2:360,d:.22,peak:.025});
      }
      if(!state.inside)change(choose(gates,eye,forward,state.active,hands));
      const active=state.active;
      seams.visible=!state.inside;
      hall.visible=flyer.visible=trail.mesh.visible=false;
      let opened=false;
      for(let i=0;i<gates.length;i++){
        const l=list[i],u=l.uniforms;
        const born=ease((elapsed-.049*i)/.53);
        const dist=eye.distanceTo(l.root.position);
        // Don't respawn a dormant seam over the face after a close tag.
        l.root.visible=born>.005 && (i===active || dist>.32);
        if(gates[i].sealed){showSeal(l,i,born);continue;}
        l.seal.visible=false;l.border.visible=true;
        u.birth.value=born;
        u.ink.value.setHex(paints[search.themes[i]][0]);
        u.checked.value=search.seen.has(i)&&i!==active&&i!==search.target?1:0;
        const since=time-hintTime;
        u.hint.value=i===search.target && since<2.5
          ? Math.sin(Math.PI*since/2.5)**2 : 0;
        u.golden.value=gold?1:0;
        if(gold){
          u.ink.value.setHex(0xffb514);u.hint.value=.74+.24*Math.sin(time*3);
          l.seal.visible=i!==active;l.seal.position.set(0,.032*Math.sin(time*3),.03);
          l.seal.scale.setScalar(born*.16);l.seal.rotation.set(0,.4*Math.sin(time*2),time*.24);
        }
        const target=i===active?opening(gates[i],eye):0;
        // A quick lean must still arm before the eye reaches the plane.
        if(i===active && !gates[i].windowOnly)u.spread.value=target;
        else u.spread.value+=(target-u.spread.value)*(1-Math.exp(-dt*14));
        const showing=i===active && born>.9 && u.spread.value>.13;
        l.mask.visible=showing&&!state.inside;
        l.film.visible=!showing;
        if(showing)opened=true;
      }
      if(!state.inside)drift(elapsed,gold?null:search,eye,active);
      wait+=dt;
      if(wait>nextHint && !state.inside && active!==search.target){
        nextHint=wait+6;
        hintTime=time;
        voiceBox.call(gates[search.target]);
        // Let the first squeak be a clue. Offer a visual route on the
        // next one, or after the player has looked in multiple places.
        if(wait>=10 || search.seen.size>=2)
          stars.guide(eye,headingOf(forward),gates[search.target]);
      }
      if(!opened)return;
      hall.visible=true;
      const gate=gates[active],theme=search.themes[active];
      if(gold){visitHome(dt,hands,tips,gate);return;}
      land.show(theme,time,state.inside);
      visit+=dt;
      if(visit>.85)search.seen.add(active);
      if(active!==search.target)return;

      local.copy(eye).sub(hall.position).applyAxisAngle(T.Object3D.DEFAULT_UP,-gate.yaw);
      search.age+=dt;
      const look=aim.set(search.side*.16,-.139,-.46+backdrop.position.z).applyAxisAngle(T.Object3D.DEFAULT_UP,gate.yaw)
        .add(hall.position).sub(eye).normalize().dot(forward);
      if(!search.noticed && search.age>.85 && (look>.9 || state.inside || search.age>2.5)){
        search.noticed=true;voiceBox.call(gate);
      }
      if(search.noticed)search.since+=dt;
      // The clock runs only while the hiding place is open. A glance away
      // neither repeats a trick nor takes away the chance to high-five.
      const {age,since,dash,trick}=search;
      const peek=ease((age-.29)/.43)*(1-ease(since/.25));
      const run=dash?ease((since-.1)/.65):0;
      const side=run>.5?-search.side:search.side;
      const beat=since-(dash ? 1.07 : .49);
      const emerge=ease(beat/.65);
      const tug=trick==='ears'?ease((age-.48)/.26)*(1-ease((beat-.17)/.37)):0;
      const tongue=trick==='tongue'?ease(beat/.32)*(1-ease((beat-.93)/.28)):0;
      const inhale=trick==='sneeze'?ease((beat+.09)/.46)*(1-ease((beat-.42)/.085)):0;
      const achoo=trick==='sneeze'?ease((beat-.42)/.085)*(1-ease((beat-.53)/.23)):0;
      if(achoo>.1 && !search.sneezed){
        search.sneezed=true;voiceBox.call(gate);
        sfx.noise({type:'highpass',f:4500,f2:1200,d:.19,peak:.033});
      }
      trail.update(theme,state.inside,search.side,age,run);
      const shake=Math.sin(age*32)*(ease(age/.16)*(1-ease((age-.35)/.38))+
        ease(since/.08)*(1-ease((since-.18)/.3)));
      land.rustle.set(shake+achoo*(1-run),run*(Math.sin(since*29)*(1-emerge)+achoo));

      const offset=.19-.038*ease((local.z-.45)/.62);
      const hidden=search.side*((.036+.135*peek)*(1-run)-.404*run);
      const x=hidden*(1-emerge)+side*(.036+offset)*emerge;
      const y=-.226+.064*peek+.106*emerge+.009*Math.sin(4*time)
        +.056*Math.sin(Math.PI*emerge)+.132*Math.sin(Math.PI*run)+.035*achoo;
      const z=backdrop.position.z-(.54+.14*run)*(1-emerge)-TAG_DEPTH*emerge;
      point.set(x,y,z).applyAxisAngle(T.Object3D.DEFAULT_UP,gate.yaw).add(hall.position);
      flyer.visible=true;
      flyer.position.copy(point);
      flyer.rotation.set(0,gate.yaw+limit((local.x-x)*1.2)*.38,-side*(.27*peek+.12*emerge));
      flyer.scale.set(1+.1*achoo,1-.14*(1-peek)*(1-emerge)+.09*inhale-.13*achoo,1);
      windowed(flyer.material,state.inside);
      const nearHand=hands.some(h=>Math.hypot(h.x-point.x,h.y-point.y,h.z-point.z)<.32);
      handClose+=((nearHand?1:0)-handClose)*(1-Math.exp(-dt*11));
      // Present the outside paw for a high five. Keep the other paw
      // over one eye, and let him watch the approaching hand.
      const offer=emerge*(.79+.21*Math.sin(since*5));
      toy.pose(time,limit((local.x-x)*2),limit(local.y-y),.66*handClose,
        offer,0,1-Math.max(tilt(age),emerge,Math.sin(Math.PI*run)),theme===1,side,emerge,
        {tug,tongue,inhale,achoo,flight:Math.sin(Math.PI*run)});
      // Reject tags through a closed seam or the cover. The projected
      // centre must actually be visible from the player's head.
      const f=local.z/Math.max(.001,local.z-z);
      const px=local.x+(x-local.x)*f, py=local.y+(y-local.y)*f;
      const aperture=list[active].uniforms.spread.value;
      const seen=state.inside || (local.z>0 && Math.abs(py)<gate.halfHeight*.8 &&
        Math.abs(px)<gate.halfWidth*aperture*Math.pow(1-Math.abs(py)/gate.halfHeight,.37));
      if(emerge<=.93 || !seen || aim.copy(point).sub(eye).normalize().dot(forward)<.55)return;
      if(search.escape){
        search.escape=false;
        const place=hidingSpot(eye,furniture(group,room),gates,active,roomEdges(world,group));
        if(place){
          getaway.begin(point,eye,place,side);
          change(-1);unmask();seams.visible=false;state.phase='room';
          stars.burst(point);voiceBox.call(point,true);
          return;
        }
      }
      search.revealed=true;
      checkTag(hands,tips,gate.windowOnly);
    }
    function tilt(t){return .8*ease(t/.32)*(1-ease((t-.63)/.32));}
    return {
      state,
      update(dt,t,tips=[],hands=[]){
        const now=trackingClock.now();
        const gap=last && now-last>260;last=now;
        if(!sample() || gap || eye.distanceTo(lastEye)>.48){
          change(-1);stage.visible=false;stars.update(0,true);
          if(finite(eye))lastEye.copy(eye);
          return;
        }
        stage.visible=true;lastEye.copy(eye);
        if(!voiceBox)voiceBox=voice(stage,listener);
        dt=Math.min(dt,.05);elapsed+=dt;time+=dt;clock.value=time;
        // Budget one compact geometry per intro tick. Never start audio or
        // advance the hunt during PlayWall prewarm.
        if(prepared<paints.length)land.prepare(prepared++);
        if(state.phase==='search'||state.phase==='gold')animateSearch(dt,hands,tips);
        else if(state.phase==='flight')fly();
        else if(state.phase==='finale')finale();
        else if(state.phase==='room')inRoom(dt,hands,tips);
        else interlude();
        stars.update(dt,state.inside);
      },
      dispose(){
        voiceBox?.dispose();toy.dispose();land.dispose();
        room.setPortal(true);
      }
    };
  }
};
