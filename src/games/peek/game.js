import * as T from 'three';
import { sfx } from '../kit.js';
import { choose, crossing, ease, finite, headingOf, layout, opening, round, tag } from './hunt.js';
import { roomEdges } from './placement.js';
import { fractures, windowed } from './fracture.js';
import { landscape, paints } from './scenery.js';
import { plush } from './peek.js';
import { glints } from './glints.js';
import { voice } from './sound.js';

function furniture(group, room) {
  group.updateWorldMatrix(true,false);
  const inv=new T.Matrix4().copy(group.matrixWorld).invert();
  return (room.furniture?.()||[]).map(b=>new T.Box3(
    new T.Vector3().fromArray(b.min),new T.Vector3().fromArray(b.max)
  ).applyMatrix4(inv));
}
// Reserve head-turn space in front of the palm, rock and other covers.
const RECESS=.21;
const limit=v=>Math.max(-1,Math.min(1,v));

export default {
  create({group,room,head,listener,space,origin,world}) {
    room.setPortal(false);
    const localDir=new T.Vector3();
    const eye=new T.Vector3(),forward=new T.Vector3(),q=new T.Quaternion();
    const point=new T.Vector3(),local=new T.Vector3(),lastEye=new T.Vector3();
    const paw=new T.Vector3();
    const aim=new T.Vector3(),from=new T.Vector3(),home=new T.Vector3();
    const stage=new T.Group(),hall=new T.Group(),seams=new T.Group();
    group.add(stage);stage.add(hall,seams);
    const backdrop=new T.Group();
    hall.add(backdrop);
    const toy=plush(stage),bunny=toy.mesh,land=landscape(backdrop);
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
    const gates=layout(eye,valid?space?.():null,furniture(group,room),heading,roomEdges(world,group));
    const {list,clock}=fractures(seams,gates);
    const cross=crossing();
    const state={phase:'hello',round:1,active:-1,inside:false,
      gates,search:round(gates.length),found:0};
    let elapsed=0,visit=0,wait=0,nextHint=5,time=0,last=0;
    let handClose=0, hintTime=-10;
    let voiceBox, prepared=1,exposed=0,locked=false,wasSeen=false;
    const start=new T.Vector3().copy(origin||{x:0,y:0,z:0});
    function greet(yaw,side) {
      const c=Math.cos(yaw),s=Math.sin(yaw);
      home.set(eye.x-.61*s+side*c,eye.y-.115,eye.z-.61*c-side*s);
    }
    greet(heading,0);
    hall.visible=seams.visible=false;
    bunny.position.copy(start);bunny.scale.setScalar(.001);
    lastEye.copy(eye);

    function change(index){
      if(state.active===index)return;
      cross(null,false);
      state.active=index;state.inside=false;
      visit=exposed=handClose=0;locked=wasSeen=false;
      // A tracking gap or glancing away must disarm the threshold,
      // but a discovered toy should still be waiting for the high five.
      if(index===state.search.target && state.search.revealed){
        locked=true;
        exposed=1;
      }
      if(index>=0){
        hall.position.copy(gates[index]);hall.rotation.y=gates[index].yaw;
        backdrop.position.z=gates[index].windowOnly?0:-RECESS;
      }
    }
    function unmask(){
      bunny.material.stencilWrite=false;
      hall.visible=false;
      for(const l of list)l.mask.visible=false;
    }
    function celebrate(hand){
      from.copy(bunny.position);
      state.found++;state.phase='caught';elapsed=0;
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
      unmask();seams.visible=false;bunny.visible=true;
      bunny.position.lerpVectors(intro?start:from,home,u);
      bunny.position.y+=Math.sin(u*Math.PI)*.17+.017*Math.sin(time*5)+vanish*.14;
      bunny.rotation.y=Math.atan2(eye.x-bunny.position.x,eye.z-bunny.position.z);
      bunny.rotation.z=intro?-.21*Math.sin(u*Math.PI):Math.PI*2*u;
      const scale=(intro ? .02+.98*u : 1)*(1-vanish)+.001;
      bunny.scale.set(scale*(1+vanish*.27),scale*(1-.24*vanish),scale);
      const cover=ease((t-1.32)/.32)*(1-ease((t-2.47)/.25));
      toy.pose(time,0,.24,intro?cover:0,intro?ease(t/.62)*(1-ease((t-1)/.39)):0,
        intro?ease((t-2.73)/.21):1,cover);
      if(intro && t>=.79 && !wasSeen){voiceBox.call(bunny.position,true);wasSeen=true;}
      if(t>=end){
        stars.burst(bunny.position);
        sfx.noise({type:'highpass',f:2100,f2:6900,d:.26,peak:.029});
        if(!intro){state.search=round(gates.length,state.search);state.round++;}
        state.phase='search';elapsed=wait=0;nextHint=5;hintTime=-10;lastEye.copy(eye);
        bunny.visible=false;
        for(const l of list)l.uniforms.spread.value=0;
      }
    }
    function animateSearch(dt,hands,tips){
      const search=state.search;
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
      hall.visible=bunny.visible=false;
      let opened=false;
      for(let i=0;i<list.length;i++){
        const l=list[i],u=l.uniforms;
        const born=ease((elapsed-.049*i)/.53);
        const dist=eye.distanceTo(l.root.position);
        // Don't respawn a dormant seam over the face after a close tag.
        l.root.visible=born>.005 && (i===active || dist>.32);
        u.birth.value=born;
        u.ink.value.setHex(paints[search.themes[i]][0]);
        u.checked.value=search.seen.has(i)&&i!==active&&i!==search.target?1:0;
        const since=time-hintTime;
        u.hint.value=i===search.target && since<2.5
          ? Math.sin(Math.PI*since/2.5)**2 : 0;
        const target=i===active?opening(gates[i],eye):0;
        // A quick lean must still arm before the eye reaches the plane.
        if(i===active && !gates[i].windowOnly)u.spread.value=target;
        else u.spread.value+=(target-u.spread.value)*(1-Math.exp(-dt*14));
        const showing=i===active && born>.9 && u.spread.value>.13;
        l.mask.visible=showing&&!state.inside;
        l.film.visible=!showing;
        if(showing)opened=true;
      }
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
      land.show(theme,time,state.inside);
      visit+=dt;
      if(visit>.85)search.seen.add(active);
      if(active!==search.target)return;

      local.copy(eye).sub(hall.position).applyAxisAngle(T.Object3D.DEFAULT_UP,-gate.yaw);
      const side=search.side;
      // Glance around cover, duck on discovery, then offer a stationary
      // tag. No timer takes the opportunity away from a slower player.
      const look=aim.set(side*.16,-.139,-.46+backdrop.position.z).applyAxisAngle(T.Object3D.DEFAULT_UP,gate.yaw)
        .add(hall.position).sub(eye).normalize().dot(forward);
      if(!locked && visit>.77 && (look>.9 || state.inside || visit>2.8)){
        locked=true;exposed=0;voiceBox.call(gate);
      }
      if(locked)exposed+=dt;
      const emerge=locked?ease((exposed-.36)/.6):0;
      if(emerge>.93)search.revealed=true;
      const peek=locked?1-ease(exposed/.22):ease(visit/.6);
      // Bring him slightly toward the middle when looking from afar, so
      // the waving paw clears the edge even in a narrow window.
      const offset=.19-.038*ease((local.z-.45)/.62);
      const x=side*(.036+.12*peek+offset*emerge);
      const y=-.217+.052*peek+.097*emerge+.009*Math.sin(4*time)
        +.056*Math.sin(Math.PI*emerge);
      const z=-.498+.21*emerge+backdrop.position.z;
      point.set(x,y,z).applyAxisAngle(T.Object3D.DEFAULT_UP,gate.yaw).add(hall.position);
      bunny.visible=true;
      bunny.position.copy(point);
      bunny.rotation.set(0,gate.yaw+limit((local.x-x)*1.2)*.38,-side*(.27*peek+.12*emerge));
      bunny.scale.set(1,1-.14*(1-peek)*(1-emerge),1);
      windowed(bunny.material,state.inside);
      const nearHand=hands.some(h=>Math.hypot(h.x-point.x,h.y-point.y,h.z-point.z)<.32);
      handClose+=((nearHand?1:0)-handClose)*(1-Math.exp(-dt*11));
      // Present the outside paw for a high five. Keep the other paw
      // over one eye, and let him watch the approaching hand.
      const offer=emerge*(.79+.21*Math.sin(exposed*5));
      toy.pose(time,limit((local.x-x)*2),limit(local.y-y),.66*handClose,
        offer,0,1-Math.max(tilt(visit),emerge),theme===1,side,emerge);
      // Reject tags through a closed seam or the cover. The projected
      // centre must actually be visible from the player's head.
      const f=local.z/Math.max(.001,local.z-z);
      const px=local.x+(x-local.x)*f, py=local.y+(y-local.y)*f;
      const aperture=list[active].uniforms.spread.value;
      const seen=state.inside || (local.z>0 && Math.abs(py)<gate.halfHeight*.8 &&
        Math.abs(px)<gate.halfWidth*aperture*Math.pow(1-Math.abs(py)/gate.halfHeight,.37));
      if(emerge>.93 && seen && look>.58){
        paw.copy(toy.paw).multiply(bunny.scale).applyQuaternion(bunny.quaternion).add(point);
        const hit=tag(point,eye,hands,tips,gate.windowOnly) ||
          tag(paw,eye,hands,tips,gate.windowOnly);
        if(hit)celebrate(hit);
      }
    }
    function tilt(t){return .8*ease(t/.32)*(1-ease((t-.63)/.32));}
    return {
      state,
      update(dt,t,tips=[],hands=[]){
        const now=performance.now();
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
        if(state.phase==='search')animateSearch(dt,hands,tips);
        else interlude();
        stars.update(dt,state.inside);
      },
      dispose(){
        voiceBox?.dispose();land.dispose();
        room.setPortal(true);
      }
    };
  }
};
