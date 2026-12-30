import { estate } from './estate.js';
import { troupe } from './spirits.js';
import { waterfall } from './fall.js';
import { surface } from './surface.js';
import { airflow, splash } from './effects.js';
import { orchestra } from './audio.js';
import { swallow } from './score.js';
import { Group, Matrix4 } from '@iwsdk/core';
import { foundry, vec } from './craft.js';
import { owner, vacuum } from './vacuum.js';
import { clamp } from './math.js';
import { boundaryReader, playfield } from './floor.js';
import { newRound, step } from './round.js';

const empty=[];
export default {
  create({PW,PH,group,head,listener,room,space,world,random}) {
    const glass=new Group(),cast=foundry();
    glass.name='GHOST GULP';
    glass.position.z=room.glassZ;
    group.add(glass);
    room.setPortal(false);
    const eye=vec(0,.18,.91),nextEye=vec(),inverse=new Matrix4();
    const base={glass:{value:inverse},clock:{value:0},
      aperture:{value:vec(PW/2-.004,PH/2-.004,Math.min(.05,.08*Math.min(PW,PH))-.004)}};
    function view(){
      glass.updateWorldMatrix(true,false);
      inverse.copy(glass.matrixWorld).invert();
      if(head) {
        head.getWorldPosition(nextEye).applyMatrix4(inverse);
        if(Number.isFinite(nextEye.x+nextEye.y+nextEye.z)) eye.copy(nextEye);
      }
    }
    view();
    const house=estate(glass,cast,base,PW,PH,eye);
    const fall=waterfall(glass,base,house.doors[0]),ghosts=troupe(glass,cast,base);
    const bounds=boundaryReader(world);
    const floor=()=>playfield(eye,space?.(),world,room,inverse,bounds(inverse));
    const tool=vacuum(glass,cast,base,room.glassZ);
    const state={round:null,hand:null,ray:null};
    const soup=surface(glass,base),effects=airflow(glass,base);
    const ring=splash(glass,cast,base);
    let disposed=false,audio,hand;
    function event(name,w) {
      audio?.event(name,w,state.round);
      if(name==='jam') hand?.buzz?.(.16,66);
      if(name==='pop') {
        if(w.triple) ring.burst(state.ray,state.round.elapsed);
        hand?.buzz?.(w.triple?.65:.34,w.triple?145:76);
      }
    }
    return {
      state,hidesControllers:true,
      update(delta,t,touches,hands=empty) {
        if(disposed || !Number.isFinite(delta)) return;
        const dt=clamp(delta,0,.1);
        view();
        const s=state.round??=newRound(floor,random);
        hand=owner(hands,state.hand);
        if(state.hand!==hand?.id) s.armed=false;
        state.hand=hand?.id??null;
        const ray=state.ray=tool.track(hand,dt,s.elapsed,s);
        step(s,dt,ray,event);
        house.update(s,s.elapsed,dt);
        fall(s);ghosts.update(s,eye,ray,house.doors[0]);ring.update(s.elapsed);
        swallow(s,dt,ray,hand);
        tool.tank.move(s,dt);
        soup(s);effects(s,ray);
        if(!audio && listener) audio=orchestra(glass,listener());
        audio?.update(s,ray);
        base.clock.value=s.elapsed;
      },
      dispose() {
        if(disposed) return;
        disposed=true;
        audio?.dispose();
        hand=state.hand=state.ray=null;
        room.setPortal(true);
        // PlaySystem frees attached geometry, maps and materials on removal.
      },
    };
  },
};
