import { Group, Vector3 } from '@iwsdk/core';
import { disposeGame } from '../kit.js';
import { fight, layout } from './rally.js';
import { arena, sill } from './coliseum.js';
import { captain } from './captain.js';
import { toys } from './toys.js';
import { effects } from './effects.js';
import { sound } from './sound.js';

export default {
  create({ PW, PH, group, room, head }) {
    // room:true keeps the stage unmasked. Only the stadium and its occupants
    // test the private window bit. All input positions are stage-local.
    const root=new Group(), glass=room.glassZ;
    group.add(root);root.position.z=glass;room.setPortal(false);
    const eye=new Vector3(0,.24,.79);
    function sample() {
      if(head)root.worldToLocal(head.getWorldPosition(eye));
      return Number.isFinite(eye.x+eye.y+eye.z);
    }
    if(!sample())eye.set(0,.24,.79);
    const field=layout(PW,PH,eye);
    arena(root,field);
    const boss=captain(root,field), deck=sill(root,field);
    const props=toys(root,field),fx=effects(root),audio=sound();
    const {state,step}=fight(field,(kind,p,value)=>{
      fx.emit(kind,p);
      audio.play(kind,value);
    });
    let live=false;
    function draw(dt) {
      boss(state);deck(state);props(state,eye);fx.update(dt,eye);
    }
    draw(0); // Pose the sleeping pod before prewarm can show it.
    return {
      state,
      opened() {
        if (live) return;
        live=true;
        audio.start();
      },
      update(dt,t,touches,hands) {
        if(!sample()) return;
        if(live)step(dt,eye,hands,touches,glass);
        draw(live?dt:0);
      },
      dispose() {
        live=false;audio.dispose();
        // Detach first so the host only disposes its own effects afterwards.
        root.removeFromParent();disposeGame(root);
      }
    };
  }
};
