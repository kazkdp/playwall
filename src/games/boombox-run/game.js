import { MeshBasicMaterial, PlaneGeometry, Vector3 } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { group as branch, mesh } from './toys.js';
import { aperture,reef } from './bay.js';
import { bop } from './hero.js';
import { pose } from './poses.js';
import { tracker,sample,offerPalm,placement } from './score.js';
import { itinerary } from './scenes.js';
import { deepWater } from './deep.js';
import { currents } from './swimming.js';
import { invitation,passthrough } from './palms.js';
import { watchVisibility } from './transport.js';
import { END,phraseAt,cueAt,finalOffer,tempo } from './chart.js';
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

// A gold arrow on a dark enamel edge with three trailing pearls. Anchor
// below the glazing, outside the reach of Bop's silhouette.
function directionalCue(level){
  const map=canvasTex(384,192,g=>{
    g.lineJoin='round';g.lineWidth=16;g.strokeStyle='#09213a';
    g.beginPath();g.moveTo(122,68);g.lineTo(244,68);g.lineTo(244,16);
    g.lineTo(365,96);g.lineTo(244,176);g.lineTo(244,124);g.lineTo(122,124);g.closePath();
    const sun=g.createLinearGradient(0,23,0,163);
    sun.addColorStop(0,'#ffffce');sun.addColorStop(.48,'#ffea48');sun.addColorStop(1,'#f68d00');
    g.fillStyle=sun;g.stroke();g.fill();
    g.fillStyle='#8efaff';g.lineWidth=6;
    for(let i=0;i<3;i++){
      g.beginPath();g.arc(21+33*i,96,7+i*3,0,Math.PI*2);g.fill();g.stroke();
    }
  });
  const arrow=mesh(level,new PlaneGeometry(.31,.155),new MeshBasicMaterial({
    map,transparent:true,depthWrite:false,side:2,
  }));
  arrow.visible=false;
  return (b,a)=>{
    const cue=cueAt(b);
    arrow.visible=!!cue&&b<cue.fade;
    if(!arrow.visible)return 0;
    const t=b-cue.start,pulse=Math.sin(Math.PI*Math.min(1,(t%2)/1.25));
    const size=(1+.15*pulse)*Math.min(1,a.scale*.77);
    arrow.material.opacity=Math.min(1,t*4,(cue.fade-b)*3);
    arrow.position.set(a.x+cue.side*(.386+.092*pulse),a.y+.508*a.scale,a.z+.016);
    arrow.scale.set(cue.side*size,size,1);
    return cue.side;
  };
}

export default {
  create({PW,PH,group,room,head,world,space}){
    const glass=room?.glassZ??0,level=branch(group,0,0,glass);
    level.visible=false;
    const pane=aperture(level,PW,PH),time={value:0};
    const shoal=reef(level,PW,PH,time),hero=bop(level);
    const chevron=directionalCue(level);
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
    const state={run:0,arrow:0,ready:false,phase:'waiting',beat:-1,time:0,pose:'high-five',target,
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
      for(const h of hands){sample(h,null,0);}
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
      state.popCount=0;state.lastPop=state.lean=state.fish=state.bubble=null;
      input.popAt=input.duetAt=-10;input.reply=input.miss=0;
      input.scene=null;invitationKind='';finalHit=false;
      for(let i=0;i<2;i++)hands[i].spent=tips[i].spent=false;
    }
    function start(){
      state.startGesture='palm';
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
        sound.say('five');greeted=true;
      }
      for(let i=0;i<2;i++){
        const hand=hands[i],side=i?'right':'left';
        let raw=null,tip=null;
        for(let j=0;j<sources.length;j++)if(sources[j].id===side){raw=sources[j];break;}
        if(raw?.hand)for(let j=0;j<_touches.length;j++)if(_touches[j].id===side){tip=_touches[j];break;}
        // Never sweep from a grip proxy on palm reacquisition.
        if(hand.missingPalm&&raw?.shape?.palm)hand.valid=false;
        sample(hand,raw?.shape?.palm??(raw?.hand?null:raw),dt,glass,base.y);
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
        for(const h of hands)h.travel=h.intent=0;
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
      const gesture=greeting.check(hands,dt,offered&&!replayLock&&state.ready&&elapsed>.36);
      if(gesture){
        greeting.begin(age,gesture);
        if(finale){finalHit=true;input.reply=1;}
        else start();
        sound.slap(greeting.point);action.contact(greeting.point);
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

      pose(hero,b,time.value,input);
      greeting.present(hero,input.offer,pane.inverseGlass.value);
      state.pad=greeting.shown;
      if(running)action.update(dt,b,base,eye,input,state,hero);
      current.lean=eye.x-base.x;
      shoal(time.value,b,input.run,current);
      state.flow=current;
      state.arrow=chevron(b,input.anchor);
      state.flow=current;
      action.paddle(hero,input);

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
