import { MeshBasicMaterial, PlaneGeometry, Vector3 } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { group as branch, mesh } from './toys.js';
import { aperture,reef } from './bay.js';
import { bop } from './hero.js';
import { pose } from './poses.js';
import { tracker,sample,contact,placement } from './score.js';
import { watchVisibility } from './transport.js';
import { END,phraseAt,fish } from './chart.js';
import { music } from './audio.js';
import { encounters } from './encounters.js';

function ground(parent){
  const map=canvasTex(96,96,(g,w,h)=>{
    const gradient=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    gradient.addColorStop(0,'rgba(21,18,53,.46)');
    gradient.addColorStop(1,'rgba(21,18,53,0)');
    g.fillStyle=gradient;g.fillRect(0,0,w,h);
  });
  mesh(parent,new PlaneGeometry(.45,.29).rotateX(-Math.PI/2),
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
    const pass=fish.find(f=>b>=f.warn&&b<f.arrival);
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
    ground(hero.root);
    const sound=music(head,level);
    let dead=false,opened=false,placed=false,greeted=false,age=0,offerAt=0,tracked=false;
    const action=encounters(level,pane,time,PW,PH,sound,()=>!dead);
    const eye=new Vector3(),base=new Vector3(),target=new Vector3();
    const hands=[tracker(),tracker()];
    const input={hands,bands:sound.bands,popAt:-10,duetAt:-10,popSide:0,bass:0,reply:0,miss:0,pitch:0,yaw:0,talk:0};
    const state={ready:false,phase:'waiting',beat:-1,time:0,pose:'wave',target,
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
      action.interrupt();
      for(const h of hands)sample(h,null,0);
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
      hero.root.position.set(p.x,p.y,p.z);hero.root.scale.setScalar(p.scale);
      action.reset(base,space);placed=true;
    }
    function start(h){
      h.buzz?.(.21,34);
      base.copy(eye);
      action.reset(base,extents());
      input.popAt=input.duetAt=-10;input.reply=1;input.miss=0;state.phase='meet';
      sound.start();
    }
    function update(dt,_t,_touches,sources=[]){
      if(dead||!opened)return;
      if(!readHead()){if(tracked)interrupt();level.visible=false;return;}
      if(!placed)place();
      if(!tracked){
        sound.wake();sound.resume();state.paused=false;tracked=true;level.visible=true;
      }
      age+=dt;
      const waiting=state.phase==='waiting';
      if(waiting&&state.ready&&!greeted){
        sound.say('hello');greeted=true;
      }
      for(let i=0;i<2;i++){
        const hand=hands[i],side=i?'right':'left';
        const raw=sources.find(h=>h.id===side);
        sample(hand,raw?.shape?.palm??raw,dt,glass,base.y);
        hand.buzz=raw?.buzz;
      }
      const clock=sound.clock;
      if(state.phase!=='replay'&&clock.beat>=END){
        sound.finish();state.phase='replay';offerAt=age;
        sound.say('five');
      }
      const replay=state.phase==='replay';
      const b=waiting?-1:clock.beat;
      state.beat=b;state.time=clock.seconds;
      time.value=waiting?age:replay?state.time+age-offerAt:state.time;
      input.reply=Math.max(0,input.reply-2.4*dt);
      input.miss=Math.max(0,input.miss-1.7*dt);
      if(!waiting&&!replay){
        const event=phraseAt(b);
        state.phase=event.section;state.pose=event.pose;
        action.update(dt,b,base,eye,input,state);
      }else state.pose='high-five';
      const p=hero.root.position;
      input.pitch=Math.min(.68,Math.atan2(eye.y-p.y-.34,Math.max(.2,eye.z-p.z))*.88);
      input.yaw=Math.max(-.66,Math.min(.66,Math.atan2(eye.x-p.x,eye.z-p.z)));
      input.bass=sound.pulse(dt);input.talk=sound.talking;
      shoal(time.value,b);
      pose(hero,b,time.value,input);
      action.paddle(hero,b);
      chevron?.(b);
      if((waiting||replay)&&state.ready){
        target.set(0,30,15);
        hero.sides[1].hand.localToWorld(target).applyMatrix4(pane.inverseGlass.value);
        if(age-offerAt<.56)return;
        for(const h of hands){
          if(!h.linked)continue;
          // A matching high five across the room works at seated height. No
          // reaching down to the physical glove, crouching or stepping needed.
          const air=h.lift>.78&&h.z<eye.z-.16&&h.pz-h.z>.035*dt&&h.y>base.y-.16;
          if(h.wave||air||(h.speed>.04&&contact(h,target,.134))){start(h);break;}
        }
      }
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
        hero.dispose();sound.dispose();
        // PlaySystem.disposeGame traverses the entire tree and frees the local
        // materials, instance buffers, geometry and textures on exit.
      },
    };
  },
};
