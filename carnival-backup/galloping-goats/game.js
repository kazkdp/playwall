import { Box3, Group, Matrix4, Vector3 } from '@iwsdk/core';
import { layout, clamp } from './layout.js';
import { openWindow, workshop } from './craft.js';
import { alley } from './alley.js';
import { challenge } from './challenge.js';
import { prizes } from './prizes.js';
import { herd } from './goats.js';
import { landscape } from './landscape.js';
import { festival } from './festival.js';
import { fairground } from './audio.js';

export default {
  create({ PW, PH, group, room, space, head, listener, carnival, world: sdk }) {
    const root=new Group();
    root.name='Galloping Goats'; group.add(root);
    const eye=new Vector3(0,.24,.77);
    if(head) group.worldToLocal(head.getWorldPosition(eye));
    const inverse=new Matrix4().copy(group.matrixWorld).invert();
    const tables=(room.furniture?.() ?? []).map(b=>
      new Box3(new Vector3().fromArray(b.min),new Vector3().fromArray(b.max)).applyMatrix4(inverse));
    const size=layout(PW,PH,room.glassZ,eye,space(),tables);
    const batch=workshop(), world=openWindow(root,size,room.glassZ);
    const freeHands=[];
    let audio, clock=0, last=0, closed=false, handsNow;
    const booth=challenge(size,{
      carnival,
      onTrack(kind,id,value) {
        if(kind==='finish' && state.result?.prize) shelf.award(state.result.prize);
        audio?.track(kind,id,value);
      },
      onBall(kind,ball,value) {
        if(kind==='hit') {
          effects.hit(state.machine.holes[ball.hole]);
          for(const h of handsNow) if(h.id===ball.hand) h.buzz?.(.19+.08*value,46);
        }
        audio?.alley(kind,ball,value);
      },
    });
    const {state}=booth;
    const table=alley(root,size,room.glassZ,batch,state.machine);
    const shelf=prizes(root,table.deck,size,room.glassZ,batch,sdk,head);
    state.pickup=shelf.state;
    const park=landscape(world,size,batch);
    const goats=herd(world,size,batch,park.shadow);
    const effects=festival(root,world,size,room.glassZ,batch,goats,table.deck);
    function draw(dt) {
      table.draw(clock);
      shelf.draw(state,dt,clock,handsNow);
      park.draw(clock,state.race.round);
      goats.draw(state.race,clock);
      effects.draw(state.race,dt,clock);
    }
    room.setPortal(false);
    draw(0);
    return {
      state,
      update(delta,t,touches,hands) {
        if(closed) return;
        const now=performance.now(), dt=clamp(delta,0,.10);
        if(last && now-last>300) booth.cancel();
        last=now; clock+=dt;
        if(audio===undefined) audio=fairground(listener,table.deck,goats);
        handsNow=hands;
        freeHands.length=0;
        for(const h of hands) if(h.id!==shelf.state.hand) freeHands.push(h);
        booth.update(dt,freeHands);
        draw(dt);
        audio?.update(clock,state.machine);
      },
      dispose() {
        if(closed) return;
        closed=true; handsNow=null;
        booth.cancel(); shelf.dispose(); audio?.dispose();
        root.traverse(o=>{ if(o.isInstancedMesh) o.dispose(); });
        room.setPortal(true);
        // PlaySystem owns the attached geometries, materials and maps.
      },
    };
  },
};
