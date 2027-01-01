import { MeshBasicMaterial, PlaneGeometry, Vector3 } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { group as branch, mesh } from './toys.js';
import { aperture,reef } from './bay.js';
import { bop } from './hero.js';
import { pose } from './poses.js';
import { tracker,sample,mirrorHand,offerPalm,placement } from './score.js';
import { itinerary } from './scenes.js';
import { deepWater } from './deep.js';
import { currents } from './swimming.js';
import { invitation,passthrough } from './palms.js';
import { watchVisibility } from './transport.js';
import { END,phraseAt,fish,finalOffer,tempo } from './chart.js';
import { music } from './audio.js';
import { encounters } from './encounters.js';

function ground(parent){
  const map=canvasTex(96,96,(g,w,h)=>{
    const gradient=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    gradient.addColorStop(0,'rgba(21,18,53,.69)');
    gradient.addColorStop(1,'rgba(21,18,53,0)');
    g.fillStyle=gradient;g.fillRect(0,0,w,h);
  });
  return mesh(parent,new PlaneGeometry(.45,.31).rotateX(-Math.PI/2),
    new MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,.002,0);
}

// Optional dev-only readability comparison. The normal run has no arrows.
function directionalCue(level){
  const arrow=branch(level,0,0,.03);
  const mat=new MeshBasicMaterial({color:0xffdf53});
  for(const s of [-1,1]){
    const bar=mesh(arrow,new PlaneGeometry(.095,.026),mat,0,s*.026,0);
    bar.rotation.z=s*.66;
  }
  arrow.visible=false;
  return b=>{
    let pass;
    for(const f of fish)if(b>=f.warn&&b<f.arrival)pass=f;
    arrow.visible=!!pass;
    if(pass){arrow.rotation.z=pass.side>0?0:Math.PI;arrow.position.x=-.19*pass.side;}
  };
}

export default {
  create({PW,PH,group,room,head,world,space}){
    const glass=room?.glassZ??0,level=branch(group,0,0,glass);
    level.visible=false;
    const pane=aperture(level,PW,PH),time={value:0};
    const shoal=reef(level,PW,PH,time),hero=bop(level);
    const chevron=import.meta.env.DEV&&new URLSearchParams(location.search).has('bopCue')
      ? directionalCue(level):null;
    const shadow=ground(level);
    const preview=import.meta.env.DEV||import.meta.env.MODE==='ocean-preview';
    const plan=itinerary(preview?new URLSearchParams(location.search).get('ocean'):null);
    const sound=music(head,level,plan);
    const deep=deepWater(level,pane,PW,PH,sound);
    let dead=false,opened=false,placed=false,greeted=false,age=0,offerAt=0,tracked=false;
    const action=encounters(level,pane,time,PW,PH,sound,()=>!dead);
    const eye=new Vector3(),base=new Vector3(),target=new Vector3();
    const greeting=invitation(level,target),mask=passthrough(world);
    let invitationKind='',calibrated=false,finalHit=false;
    let replayLock=false;

    const hands=[tracker(),tracker()],tips=[tracker(),tracker()];
    const swimming=currents(),current=swimming.flow;
    const input={run:0,hands,tips,current,swimming,bands:sound.bands,popAt:-10,duetAt:-10,popSide:0,bass:0,reply:0,miss:0,pitch:0,yaw:0,talk:0};
    const mirror=[new Vector3(),new Vector3()];
    const state={run:0,mirror:null,ready:false,phase:'waiting',beat:-1,time:0,pose:'wave',target,
      bubble:null,fish:null,base,bop:hero.root.position,paused:false};
    const xr=world?.renderer?.xr,session=xr?.getSession();
    const extents=()=>space?.()??{floorY:-level.matrixWorld.elements[13],z1:3.5,x0:-2,x1:2};
    Promise.allSettled([action.ready,sound.ready]).then(results=>{
      for(const r of results)if(!dead&&r.status==='rejected')console.warn('Reef asset unavailable',r.reason);
      if(!dead)state.ready=true;
    });

    function interrupt(){
      tracked=false;
      sound.pause();state.paused=sound.clock.paused;
      action.interrupt();swimming.clear();deep.interrupt();
      mask.tick(false);
      for(const tip of tips)sample(tip,null,0);
      for(const h of hands){sample(h,null,0);h.confidence=0;}
    }
    const visibility=watchVisibility(document,session,interrupt);
    function readHead(){
      if(!head||visibility.hidden())return false;
      const frame=xr?.getFrame?.(),reference=xr?.getReferenceSpace?.();
      if(frame&&reference&&!frame.getViewerPose(reference))return false;
      level.updateWorldMatrix(true,false);
      pane.inverseGlass.value.copy(level.matrixWorld).invert();
      head.getWorldPosition(eye).applyMatrix4(pane.inverseGlass.value);
      return Number.isFinite(eye.x+eye.y+eye.z)&&eye.z>.055;
    }
    function place(){
      base.copy(eye);
      const space=extents(),p=placement(base,space);
      shadow.position.set(p.x,p.y+.003,p.z);
      hero.root.position.set(p.x,p.y,p.z);hero.root.scale.setScalar(p.scale);
      input.anchor=p;
      input.offer=1;
      offerPalm(target,base,space,null,input.offer);
      action.reset(base,space);placed=true;
    }
    function resetRun(){
      action.reset(base,extents());deep.exit();swimming.clear();
      state.lastPop=state.lean=state.fish=state.bubble=null;
      input.popAt=input.duetAt=-10;input.reply=input.miss=0;
      input.scene=null;invitationKind='';finalHit=false;
      for(let i=0;i<2;i++)hands[i].spent=tips[i].spent=false;
    }
    function start(h){
      state.startGesture=h?'palm':'wave';
      base.copy(eye);
      resetRun();
      state.run=++input.run;
      input.reply=1;state.phase='intro';
      sound.start();
    }
    if(preview)state.seek=seconds=>{
      if(dead||!sound.clock.playing||!Number.isFinite(seconds))return;
      resetRun();sound.seek(seconds);
      greeting.cancel();
    };
    function update(dt,_t,_touches=[],sources=[]){
      if(dead||!opened)return;
      if(!readHead()){if(tracked)interrupt();level.visible=false;return;}
      if(!placed)place();
      if(!tracked){
        sound.wake();sound.resume();state.paused=false;tracked=true;level.visible=true;
      }
      mask.tick(true);age+=dt;
      const waiting=state.phase==='waiting';
      if(waiting&&state.ready&&!greeted){
        sound.say('hello');greeted=true;
      }
      for(let i=0;i<2;i++){
        const hand=hands[i],side=i?'right':'left';
        let raw=null,tip=null;
        for(let j=0;j<sources.length;j++)if(sources[j].id===side){raw=sources[j];break;}
        if(raw?.hand)for(let j=0;j<_touches.length;j++)if(_touches[j].id===side){tip=_touches[j];break;}
        // A grip fallback may be used to wave during partial tracking,
        // but never sweep a palm from that proxy on reacquisition.
        if(hand.missingPalm&&raw?.shape?.palm)hand.valid=false;
        sample(hand,raw?.shape?.palm??raw,dt,glass,base.y);
        mirrorHand(hand,base,raw?.shape?.curl,dt);
        sample(tips[i],tip,dt,glass,base.y,true);
        hand.normal=raw?.shape?.normal;
        hand.wrist=raw?.shape?.wrist;
        hand.controller=raw?.hand===false;
        hand.missingPalm=raw?.hand&&!raw.shape?.palm;
        hand.buzz=raw?.buzz;
      }
      const clock=sound.clock;
      if((clock.playing||clock.paused)&&clock.seconds>=plan.duration){
        action.reset(base,extents());deep.exit();swimming.clear();sound.finish();
        state.fish=state.bubble=null;state.phase='replay';
        replayLock=finalHit;base.copy(eye);
        if(finalHit)sound.say('five');
      }
      const replay=state.phase==='replay';
      const finale=clock.playing&&clock.beat>=finalOffer;
      const kind=waiting?'waiting':replay?'replay':finale?'finale':'';
      if(kind!==invitationKind){
        // Keep an unreturned glove out across the end of the music.
        const keep=replay&&invitationKind==='finale'&&!finalHit;
        if(!keep){
          offerAt=age;calibrated=false;
          if(finale)offerAt-=clock.seconds-tempo.seconds(finalOffer);
        }
        for(const h of hands)h.wave=h.direction=h.travel=h.grace=h.intent=0;
        invitationKind=kind;
      }
      const offered=waiting||replay||finale&&!finalHit,elapsed=age-offerAt;
      if(offered&&!calibrated&&elapsed>.14){
        const left=hands[0],right=hands[1];
        input.offer=left.valid&&(!right.valid||left.y>right.y+.085)?-1:1;
        offerPalm(target,eye,extents(),input.offer<0?left:right,input.offer);
        calibrated=true;
      }
      if(replayLock&&hands.every(h=>!h.valid||!h.latched))replayLock=false;
      const gesture=greeting.check(hands,dt,offered&&!replayLock&&state.ready&&elapsed>.36,!finale);
      if(gesture){
        const hit=gesture==='wave'?null:gesture;
        greeting.begin(age,hit);
        if(finale){finalHit=true;input.reply=1;}
        else start(hit);
        if(hit){sound.slap(greeting.point);action.contact(greeting.point);}
      }
      const running=clock.playing;
      const seconds=clock.seconds;
      const b=running?plan.beat(seconds):replay?END:-1;
      const scene=running?plan.at(seconds):null;
      if(input.scene!==scene){
        if(scene)swimming.clear();
        input.scene=scene;
      }
      state.beat=b;state.time=seconds;state.finalHit=finalHit;
      state.localBeat=scene?b-scene.beat:0;
      time.value=running?state.time:age;
      input.reply=Math.max(0,input.reply-2.4*dt);
      input.miss=Math.max(0,input.miss-1.7*dt);
      state.nose=null;state.moved=false;
      if(scene){
        state.phase=scene.name;state.pose=phraseAt(b).pose;
      }else state.pose='high-five';
      input.act=deep.update(scene,state.localBeat,eye,input,state,dt);
      const p=hero.root.position;
      input.five=greeting.update(age,elapsed,offered&&!gesture,eye,hands);
      state.extension=input.five.reach;
      state.recoil=input.five.recoil;
      input.pitch=Math.min(.68,Math.atan2(eye.y-p.y-.34*hero.root.scale.y,Math.max(.2,eye.z-p.z))*.88);
      input.yaw=Math.max(-.66,Math.min(.66,Math.atan2(eye.x-p.x,eye.z-p.z)));
      input.bass=sound.pulse(dt);input.talk=sound.talking;
      action.visitor(b,input);
      pose(hero,b,time.value,input);
      greeting.present(hero,input.offer,pane.inverseGlass.value);
      state.pad=greeting.shown;
      if(running)action.update(dt,b,base,eye,input,state,hero);
      current.lean=eye.x-base.x;
      shoal(time.value,b,input.run,current);
      state.flow=current;
      state.mirror=state.pose==='copy'?mirror:null;
      if(state.mirror)for(let i=0;i<2;i++)mirror[i].copy(hero.sides[i].hand.position);
      action.paddle(hero,input);
      chevron?.(b);
    }
    return {
      state,update,get ready(){return state.ready;},
      opened(){
        if(opened||dead)return;
        opened=true;room?.setPortal?.(false);
      },
      dispose(){
        if(dead)return;
        dead=true;visibility.dispose();
        deep.exit();mask.dispose();hero.dispose();sound.dispose();
        // PlaySystem.disposeGame traverses the entire tree and frees the local
        // materials, instance buffers, geometry and textures on exit.
      },
    };
  },
};
