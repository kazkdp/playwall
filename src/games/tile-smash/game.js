import { mechanisms } from './mechanisms.js';
import { Group, Vector3, MathUtils } from 'three';
import { disposeGame, audioOut, canvasTex } from '../kit.js';
import { makeRally } from './rally.js';
import { arena } from './arena.js';
import { tiles, atlas } from './tiles.js';
import { star } from './star.js';
import { orb, shockwave } from './orb.js';
import { debris } from './debris.js';
import { soundscape } from './audio.js';
import { hands } from './hands.js';

export default {
  create({ PW, PH, room, group, head, world }) {
    const root=new Group(), glassZ=room?.glassZ ?? 0;
    root.position.z=glassZ;
    group.add(root);
    const eye=head ? root.worldToLocal(head.getWorldPosition(new Vector3())).z : 1.35;
    const audio=soundscape(audioOut), clock={value:0}, sheet=atlas(canvasTex);
    const effects={sound:audio.sound};
    const rally=makeRally(PW,PH,glassZ,effects,eye);
    const { state }=rally, s=state.stage;
    const machines=mechanisms(root,s), chamber=arena(root,s), crystals=tiles(root,s,sheet,clock), button=star(root,s);
    const pieces=debris(root,s,sheet,clock,audio.sound);
    effects.burst=pieces.burst;
    effects.contact=pieces.contact;
    const energy=orb(root), wave=shockwave(root,s), gloves=hands(root,world,state);
    let running=false;
    let cost=0;
    function draw(dt) {
      clock.value=state.clock;
      chamber(state);
      machines(state);
      crystals(state);
      button(state);
      pieces.draw(dt);
      energy(state,dt);
      wave(state);
    }
    draw(0);
    return {
      state,
      opened() {
        if(state.phase==='disposed' || running) return;
        running=true;
        audio.open();
      },
      update(delta,_time,_touches,inputs=[]) {
        if(!running) return;
        if(head) root.worldToLocal(head.getWorldPosition(state.head));
        cost=MathUtils.clamp(cost+(delta>.017?1:-.32),0,60);
        s.quality=1-cost*.011;
        rally.update(delta,gloves.read(inputs));
        draw(Math.min(delta,.055));
        gloves.draw();
        audio.update(state,root,head);
      },
      dispose() {
        if(state.phase==='disposed') return;
        running=false;
        state.phase='disposed';
        gloves.dispose();
        audio.dispose();
        root.removeFromParent();
        disposeGame(root);
      },
    };
  },
};
