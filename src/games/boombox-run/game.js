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
import { END,phraseAt,fish,clamp } from './chart.js';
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
    let calibrated=false;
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
    function start(h){
      greeting.begin(age,h);
      state.startGesture=h?'palm':'wave';
      base.copy(eye);
      action.reset(base,extents());
      swimming.clear();
      state.run=++input.run;
      state.lastPop=null;state.lean=null;
      for(let i=0;i<2;i++)hands[i].spent=tips[i].spent=false;
      state.fish=state.bubble=null;
      input.popAt=input.duetAt=-10;input.reply=1;input.miss=0;state.phase='meet';
      sound.start();
      if(h)sound.slap(greeting.point);
    }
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
      const playhead=clock.beat;
      if(state.phase!=='replay'&&clock.seconds>=plan.duration){
        // A long last frame can skip the end of an encounter entirely.
        action.reset(base,extents());
        state.fish=state.bubble=null;
        deep.exit();swimming.clear();sound.finish();state.phase='replay';offerAt=age;
        calibrated=false;base.copy(eye);
        sound.say('five');
      }
      const replay=state.phase==='replay';
      const offered=waiting||replay,elapsed=age-offerAt;
      if(offered&&!calibrated&&elapsed>.14){
        const left=hands[0],right=hands[1];
        input.offer=left.valid&&(!right.valid||left.y>right.y+.085)?-1:1;
        offerPalm(target,base,extents(),input.offer<0?left:right,input.offer);
        calibrated=true;
      }
      const hit=greeting.check(hands,offered&&state.ready&&elapsed>=.85);
      const wave=offered&&state.ready&&elapsed>.36&&hands.some(h=>h.wave);
      if(hit||wave)start(hit);
      const scene=!offered&&plan.at(clock.seconds);
      if(input.scene!==scene){
        if(scene){
          action.reset(base,extents());swimming.clear();
          state.fish=state.bubble=null;
          input.popAt=input.duetAt=-10;
        }
        input.scene=scene;
      }
      const b=waiting?-1:replay?END:scene?scene.map.beat(clock.seconds-scene.start):playhead;
      state.beat=b;state.time=clock.seconds;
      time.value=waiting?age:replay?state.time+age-offerAt:state.time;
      input.reply=Math.max(0,input.reply-2.4*dt);
      input.miss=Math.max(0,input.miss-1.7*dt);
      input.act=null;
      state.nose=null;state.moved=false;
      if(scene){
        state.phase=scene.name;
        input.act=deep.update(scene,b,eye,input,state,dt);
        if(scene.name==='shark')action.chase(dt,b,input);
      }else if(!offered){
        const event=phraseAt(b);
        state.phase=event.section;state.pose=event.pose;
      }else state.pose='high-five';
      const p=hero.root.position;
      input.five=greeting.update(age,elapsed,offered&&!hit&&!wave,eye,hands);
      state.extension=input.five.reach;
      state.recoil=input.five.recoil;
      input.pitch=Math.min(.68,Math.atan2(eye.y-p.y-.34*hero.root.scale.y,Math.max(.2,eye.z-p.z))*.88);
      input.yaw=Math.max(-.66,Math.min(.66,Math.atan2(eye.x-p.x,eye.z-p.z)));
      input.bass=sound.pulse(dt);input.talk=sound.talking;
      action.visitor(scene?10:age-offerAt,input);
      pose(hero,input.act?.puppet??b,time.value,input);
      if(!offered&&!scene)action.update(dt,b,base,eye,input,state,hero);
      shoal(time.value,b,input.run,current,scene?.name);
      state.flow=current;
      state.mirror=state.pose==='copy'?mirror:null;
      if(state.mirror)for(let i=0;i<2;i++)mirror[i].copy(hero.sides[i].hand.position);
      action.paddle(hero,scene?(input.act.swim>0?40:-1):b);
      chevron?.(scene?-1:b);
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
