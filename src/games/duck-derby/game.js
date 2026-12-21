import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { workshop, enamel } from './model.js';
import { flock, sprayer } from './toys.js';
import { riviera } from './riviera.js';
import { route } from './course.js';
import { canal } from './water.js';
import { spray } from './spray.js';
import { newRace, stepRace, clamp } from './race.js';
import { soundscape } from './audio.js';

export default {
  create({PW,PH,group,room,listener,head}) {
    const root=new Group(), batch=workshop();
    root.name='Duck Derby';
    group.add(root);
    room.setPortal(false);
    const scale=Math.min(1.32,(PW-.02)/1.04,PH/.61);
    root.scale.setScalar(scale);
    const eye=new Vector3(0,.24,.79);
    if (head) group.worldToLocal(head.getWorldPosition(eye));
    root.position.set(0,clamp(eye.y-.475,-PH*.5+.084*scale,PH*.5-.31*scale),room.glassZ);
    const aperture=new Vector3(PW*.5-.004,PH*.5-.004,Math.min(.05,.08*Math.min(PW,PH))).divideScalar(scale);
    const base={clock:{value:0},wall:{value:new Matrix4()},aperture:{value:aperture}};
    // The aperture is centred on the wall, while model y=0 is the water.
    base.waterline={value:root.position.y/scale};
    const mat=enamel(base);
    const park=riviera(group,root,PW,PH,base,batch);
    const channel=canal(root,base), raceway=route(batch,root,base,mat);
    const birds=flock(batch,root,base), pistol=sprayer(batch,root,base,scale), fx=spray(batch,root,mat);
    let race=newRace(), audio, time=0, disposed=false, hand=null;
    const state={race,jet:pistol.jet,hand:null,scale,waterY:root.position.y};
    function splash(pos,i) {
      fx.splash(pos); audio?.splash(i);
      if (i===0) hand?.buzz?.(.18,33);
    }
    function draw(dt) {
      root.updateWorldMatrix(true,false);
      base.wall.value.copy(root.matrixWorld).invert();
      base.clock.value=time;
      park.update(time,race);
      raceway.update(race,time);
      birds.update(race,time,dt,splash);
      channel.update(race,pistol.jet,birds.models);
      fx.update(race,pistol.jet,birds.models,time,dt);
    }
    draw(0);
    return {
      state, hidesControllers:true,
      update(delta,t,touches,hands) {
        if(disposed) return;
        const dt=clamp(delta,0,.1);
        if(audio===undefined) audio=soundscape(root,listener);
        time+=dt;
        hand=pistol.update(race,hands,dt,time);
        state.hand=hand?.id??null;
        const before=race.phase;
        if (hand || race.phase==='party') {
          if(stepRace(race,pistol.jet,dt)) {
            state.race=race=newRace(race.round+1);
          }
        }
        if(before!==race.phase) {
          if(race.phase==='racing') {audio?.start(); hand?.buzz?.(.19,41);}
          if(race.phase==='party') {audio?.finish(race.winner); hand?.buzz?.(.24,74);}
        }
        draw(dt);
        audio?.update(time,dt,race,pistol.jet,birds.models);
      },
      dispose() {
        if(disposed) return;
        disposed=true;
        audio?.dispose(); park.dispose(); fx.dispose(); raceway.dispose(); channel.dispose();
        room.setPortal(true);
        // PlaySystem.disposeTree owns all attached geometries and materials.
      },
    };
  },
};
