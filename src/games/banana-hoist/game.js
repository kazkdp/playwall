import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { studio, windowMask } from './art.js';
import { jungle } from './jungle.js';
import { team } from './monkeys.js';
import { gantry, hoist } from './hoist.js';
import { finale } from './finale.js';
import { band } from './music.js';
import { cues } from './cues.js';
import { newRace, stepRace } from './race.js';
import { clamp, reach, readRope, ropeState } from './rope.js';

export default {
  create({group,PW,PH,room,space,head,listener}) {
    const glass=room.glassZ, area=space?.()??{};
    const frame=new Group(), stage=new Group();
    group.add(frame); frame.position.z=glass;
    frame.add(stage);
    const eye=new Vector3(0,.24,.79+glass);
    if(head) group.worldToLocal(head.getWorldPosition(eye));
    const scale=Math.min(PW/1.1,PH/.66,1.92,Math.max(.68,1.46*(eye.z-glass)));
    stage.scale.setScalar(scale);
    stage.name='Banana Hoist';
    windowMask(frame,PW,PH);
    const motion=cues();
    const base={
      marquee:motion.light,charge:motion.charge,summit:motion.top,resetMix:motion.reset,
      clock:{value:0},wall:{value:new Matrix4()},ascent:{value:0},
      rim:{value:new Vector3(PW*.5-.004,PH*.5-.004,Math.min(.05,.08*Math.min(PW,PH)))},
    };
    const make=studio(), world=jungle(make,stage,base);
    const cast=team(make,stage,base), support=gantry(make,stage,base);
    const pulley=hoist(make,group,base,glass,scale);
    const show=finale(make,group,stage,base,scale,glass);
    const rig={},target={},rope=ropeState();
    const audio=band(group,listener);
    let race=newRace(),time=0,disposed=false;
    const state={race,rope,rig,scale};
    function fit(dt) {
      if(head) group.worldToLocal(head.getWorldPosition(eye));
      reach(target,eye,scale*1.1,area,glass);
      // Keep a grabbed rope fixed. Refit slowly between pulls if the player
      // moves or sits down, with immediate retreat on a forward head lean.
      if(!dt || !rig.safe) Object.assign(rig,target);
      const retreat=eye.z-rig.z<.35;
      if(!rope.owner || retreat || !target.safe) {
        const k=retreat?1:1-Math.exp(-dt*2.9);
        for(const field of coords) rig[field]+=(target[field]-rig[field])*k;
      }
      rig.safe=target.safe;
    }
    const coords=['x','z','top','bottom','mid','prizeX','prizeY'];
    function draw(dt,hands,touches) {
      frame.updateWorldMatrix(true,false);
      base.wall.value.copy(frame.matrixWorld).invert();
      base.clock.value=time;
      motion.step(race,rope,dt);
      world.update(time,race,motion);cast.update(race,time,motion,dt);
      support(race,cast.cast,motion);pulley(rig,rope,race,dt,motion);
      show(race,rig,cast.cast,hands,touches,time,motion);
    }
    fit(0);draw(0,[],[]);
    room.setPortal(false);
    return {
      state,
      get ready(){return world.ready;},
      update(delta,t,touches,hands) {
        if(disposed) return;
        const dt=clamp(delta,0,.1);
        time+=dt;
        fit(dt);
        const grip=readRope(rope,rig,hands,delta);
        const before=race.burst;
        if(stepRace(race,rope,dt)) state.race=race=newRace(race.round+1);
        if(race.burst>before) grip?.buzz?.(.32,102);
        else if(rope.stroke || rope.grab) grip?.buzz?.(.16,24);
        draw(dt,hands,touches);
        audio.update(race,rope,rig,time,dt);
      },
      dispose() {
        if(disposed) return;
        disposed=true;
        audio.dispose(); world.dispose();room.setPortal(true);
        // PlaySystem owns attached geometry/material disposal after this call.
      },
    };
  },
};
