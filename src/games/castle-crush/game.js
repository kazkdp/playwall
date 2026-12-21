import { part, windowed } from './craft.js';
import { advance, BLUE, RED, OFFSET, follow, layout, match } from './rink.js';
import { aperture, courtyard } from './courtyard.js';
import { table, keeps, mallet } from './table.js';
import { knight } from './knight.js';
import { tournament } from './tournament.js';
import { magic } from './magic.js';

export default {
  create({ PW, PH, group, room }) {
    room.setPortal(false);
    aperture(group,PW,PH,room.glassZ);
    const board=layout(PW,PH,room.glassZ);
    const stage=part(group,0,board.y,board.z);
    stage.scale.setScalar(board.unit);
    const near=part(stage), far=part(stage), seam=(room.glassZ-board.z)/board.unit;
    const village=courtyard(far);
    const iceReady=table(near,far,seam);
    const awards=tournament(near);
    const blue=mallet(near,BLUE), red=mallet(far,RED);
    const player=keeps(near,BLUE), rival=keeps(far,RED);
    const animate=knight(far);
    const effects=magic(near,far,seam);
    far.traverse(o=>{if(o.material) windowed(o.material);});

    let active=null, clock=0, gap=0, haptic;
    const state=match((event,o,side)=>{
      effects.event(event,o,side);
      if (event==='hit' && side===BLUE) haptic?.(.29,34);
      if (event==='crash') haptic?.(.39,57);
    });
    state.board=board;
    state.blue.x=.233; state.blue.z=OFFSET+.736;
    state.red.x=-.167;
    function draw(dt) {
      blue(state.blue); red(state.red);
      player(state); rival(state);
      awards(state,clock);
      animate(state,dt,clock);
      village.update(clock,state.phase==='finish');
      effects.update(state,dt,clock);
    }
    draw(0);
    return {
      state,
      get ready(){return village.ready && iceReady();},
      update(dt,t,touches,hands) {
        clock+=dt;
        // Continuous palm motion on a plane isn't a pinch/grab. PlaySystem
        // already supplies IWSDK palm centres and tracked controller grips.
        const hand=follow(hands,active,board,state.blue);
        if (hand) { active=hand.id; gap=0; haptic=hand.buzz; }
        else if ((gap+=dt)>.12) { active=null; haptic=null; }
        state.hand=active;
        if (active || state.phase==='finish' || state.phase==='rebuild')
          advance(state,dt,hand??state.blue);
        draw(dt);
      },
      dispose() {
        active=haptic=null;
        // PlaySystem frees the tree's geometry, maps and materials. Instance
        // attributes belong to the meshes themselves.
        stage.traverse(o=>{if(o.isInstancedMesh) o.dispose();});
      }
    };
  }
};
