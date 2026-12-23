import { Matrix4, Vector2, Vector3 } from '@iwsdk/core';
import { node, surface, workshop } from './craft.js';
import { layout, round, update } from './round.js';
import { lagoon } from './lagoon.js';
import { automaton } from './clockwork.js';
import { counter } from './counter.js';
import { loot } from './loot.js';
import { passthroughHands } from './hands.js';
import { orchestra } from './audio.js';

export default {
  create({PW,PH,group,room,head,world}) {
    room.setPortal(false);
    const glass=node(group,0,0,room.glassZ);
    const eye=new Vector3(0,.24,.79);
    if (head) glass.worldToLocal(head.getWorldPosition(eye));
    const table=layout(PW,PH,eye,room.glassZ), state=round(table);
    const root=node(glass,table.x,table.y,0);
    root.scale.setScalar(table.scale);
    const uniforms={clock:{value:0},wall:{value:new Matrix4()},halfSize:{value:new Vector2(PW/2-.004,PH/2-.004)}};
    const make=workshop(),mat=surface(uniforms);
    const scenery=lagoon(make,glass,root,uniforms,PW,PH);
    const tableMotion=counter(make,root,mat,state);
    const guardian=automaton(make,root,uniforms,1);
    const toys=[0,1,2,3].map(id=>automaton(make,root,uniforms,id,true));
    const passthrough=passthroughHands(world);
    const sparks=loot(make,root,mat);
    let audio, disposed=false;
    const input=[], slots=[{},{}];
    function event(kind,p,h) {
      audio?.event(kind,p,state);
      if (kind==='caught'||kind==='bank'||kind==='finish'||kind==='steal'||kind==='wind')
        sparks.burst(p,kind==='finish'?54:kind==='caught'?17:8);
      if (h) input.find(a=>a.id===h.id)?.buzz?.(.17,28);
    }
    function draw(dt) {
      glass.updateWorldMatrix(true,false);
      uniforms.wall.value.copy(glass.matrixWorld).invert();
      uniforms.clock.value=state.time;
      scenery(state.time); tableMotion();
      guardian(state.croc,state,dt);
      for (const toy of toys) toy(state.croc,state,dt);
      sparks.draw(state,dt);
    }
    draw(0);
    return {
      state,
      update(dt,t,touches,hands=[]) {
        if (disposed||!Number.isFinite(dt)) return;
        if (audio===undefined) audio=orchestra();
        state.handMasks=passthrough.update();
        input.length=0;
        for (const hand of hands) {
          const a=slots[hand.id==='left'?0:1];
          a.id=hand.id; a.shape=hand.shape; a.buzz=hand.buzz;
          a.x=hand.x; a.y=hand.y; a.z=hand.z;
          a.active=hand.active; a.start=hand.start;
          a.squeeze=!hand.hand&&world?.input?.xr?.getPrimaryInputSource(hand.id)?.gamepad?.buttons[1]?.pressed;
          input.push(a);
        }
        update(state,dt,input,event); draw(dt); audio?.update(state);
      },
      dispose() {
        if (disposed) return;
        disposed=true; passthrough.dispose(); audio?.dispose(); room.setPortal(true);
        // PlaySystem.disposeGame frees all attached instance buffers and meshes.
      },
    };
  },
};
