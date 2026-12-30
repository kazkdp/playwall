import { Group, Vector3 } from 'three';
import { ease, finite, survey, opening, clear } from './placement.js';
import { uniforms, windows } from './portals.js';
import { ocean } from './reef.js';
import { rescue } from './rescue.js';
import { tackle } from './line.js';
import { effects } from './effects.js';
import { sound } from './audio.js';

export default {
  create({PW,PH,group,head,room,listener,space,world,planes}){
    const base={width:PW,height:PH,glass:room.glassZ,floorY:-1.35,ceilY:1.25,
      x0:-2.3,x1:2.3,z0:.08,z1:3.6};
    const root=new Group(),play=new Group(),eye=new Vector3();
    group.add(root);root.add(play);
    root.visible=false;
    const shared=uniforms(base),disk=windows(root,base,shared),place=ocean(root,shared,base);
    const audio=sound(root,listener),fx=effects(play,shared),line=tackle(play,shared);
    const sim=rescue(play,shared,(event,p,kind)=>{
      audio.play(event,p,kind);
      if(event!=='lift' && event!=='release')fx.pop(event==='parade'?hole:p,hole,event);
    });
    const {state,hand}=sim;
    let scan,hole,age=0,time=0,nextScan=0,disposed=false,started=false,cycle=0,lastSound=0;
    const prev=new Vector3();
    function update(dt,t,touches,hands=[]){
      if(disposed || !(dt>0))return;
      dt=Math.min(dt,.065);
      group.worldToLocal(head.getWorldPosition(eye));
      if(!finite(eye))return;
      if(!started){room.setPortal?.(false);started=true;}
      time+=dt;
      if(time>=nextScan){
        scan=survey(group,room,{...base,...space?.()},planes?.(world));
        nextScan=time+1.18;
        if(!hole || Math.abs(scan.floor-hole.y)>.025 ||
          !clear(scan,hole.x,scan.floor+.48,hole.z,hole.r+.035,true)){
          hole=opening(scan,eye);
          age=0;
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
      if(!hole){hand.tracked=false;disk.visible=play.visible=false;state.opening=null;return;}
      age+=dt;disk.visible=true;
      const size=hole.r*ease(age/.68);
      disk.scale.setScalar(size);
      shared.hole.value.set(hole.x,hole.y,hole.z,size);
      play.visible=age>.5;
      if(!play.visible)return;
      prev.copy(hand.anchor);
      sim.step(dt,hands,scan,hole,eye);
      if(cycle!==state.cycle){cycle=state.cycle;place(hole,cycle);}
      if(hand.tracked && time>lastSound+.79 && prev.distanceTo(hand.anchor)>dt*.37){
        lastSound=time;audio.play('line',hand.anchor);
      }
      line(hand,state.lure,hole,time,sim.tight,sim.hidden,!!hand.owner&&state.phase!=='parade');
      fx.update(hole,dt,time,sim.fish,state.phase);
    }
    return {update,state,dispose(){
      if(disposed)return;
      disposed=true;root.visible=false;audio.dispose();
      // Leave the tree attached for PlaySystem.disposeGame (also frees shader
      // textures and instance buffers). Nothing is parented to the SDK scene.
    }};
  },
};
