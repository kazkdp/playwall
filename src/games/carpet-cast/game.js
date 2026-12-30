import { Group, Vector3 } from 'three';
import { ease, finite, survey, opening, clear } from './placement.js';
import { uniforms, windows } from './portals.js';
import { ocean } from './reef.js';
import { rescue } from './rescue.js';
import { handMask } from './hand-mask.js';
import { glassBowl } from './glass.js';
import { spill } from './spill.js';
import { scoop } from './bubble.js';
import { tide } from './tide.js';
import { effects } from './effects.js';
import { sound } from './audio.js';

export default {
  create({PW,PH,group,head,room,listener,space,world,planes,useBowl=true}){
    const base={width:PW,height:PH,glass:room.glassZ,floorY:-1.35,ceilY:1.25,
      x0:-2.3,x1:2.3,z0:.08,z1:3.6};
    const root=new Group(),play=new Group(),eye=new Vector3();
    group.add(root);root.add(play);
    root.visible=false;
    const shared=uniforms(base),disk=windows(root,base,shared),place=ocean(root,shared,base);
    const audio=sound(root,listener),fx=effects(play,shared);
    const masks=useBowl&&world?handMask(world):null;
    const tool=useBowl?glassBowl(play,shared):scoop(play,shared);
    const pools=useBowl?spill(play,shared):tide(play,shared);
    const sim=rescue(play,shared,(event,p,kind)=>{
      audio.play(event,p,kind);
      if(event==='parade'&&state.phase==='reunion')fx.pop(p,hole,'family');
      else if(['miss','plop','parade','breach'].includes(event))fx.pop(event==='parade'?hole:p,hole,event);
    },useBowl);
    const {state,hand}=sim;
    let scan,hole,time=0,nextScan=0,disposed=false,started=false,cycle=0;
    function update(dt,t,touches,hands=[]){
      if(disposed || !(dt>0))return;
      dt=Math.min(dt,.065);
      group.worldToLocal(head.getWorldPosition(eye));
      if(!finite(eye)){
        state.tracked=hand.tracked=false;state.ready=null;sim.bowl?.pause();masks?.update();
        return;
      }
      if(!started){room.setPortal?.(false);started=true;}
      time+=dt;
      if(time>=nextScan){
        scan=survey(group,room,{...base,...space?.()},planes?.(world));
        nextScan=time+1.18;
        if(!hole || Math.abs(scan.floor-hole.y)>.025 ||
          !clear(scan,hole.x,scan.floor+.48,hole.z,hole.r+.035,true)){
          hole=opening(scan,eye);
          if(hole){
            disk.position.copy(hole);
            place(hole,Math.max(1,state.cycle));
            if(!cycle)audio.play('open',hole);
          }
        }
      }
      root.visible=true;
      shared.stage.value.copy(root.matrixWorld).invert();
      shared.time.value=time;
      if(!hole){
        state.tracked=hand.tracked=false;state.ready=null;sim.bowl?.pause();masks?.update();
        disk.visible=play.visible=false;state.opening=null;return;
      }
      play.visible=true;
      sim.step(dt,hands,scan,hole,eye);
      if(cycle!==state.cycle){cycle=state.cycle;place(hole,cycle);}
      const {phase,elapsed}=state;
      const growth=phase==='spill'?ease((elapsed-(state.flood?2.84:1.14))/.86):1;
      const compact=state.pools[0]?.compact;
      const size=hole.r*growth*(compact?.32+.68*ease(state.wave*2):1);
      disk.visible=size>.001;
      disk.scale.setScalar(size);
      shared.hole.value.set(hole.x,hole.y,hole.z,size);
      pools(scan,state,sim.fish);
      tool(sim,dt);
      masks?.update(state.bowl?.visible?hands:null);
      fx.update(hole,dt,time,sim,scan);
    }
    return {update,state,dispose(){
      if(disposed)return;
      disposed=true;root.visible=false;masks?.dispose();audio.dispose();
      // Leave the tree attached for PlaySystem.disposeGame (also frees shader
      // textures and instance buffers). The borrowed hand masks are detached.
    }};
  },
};
