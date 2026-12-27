import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { fly } from './fly.js';
import { makePip } from './pip.js';
import { makeMochi } from './mochi.js';
import { skyWorld } from './sky.js';
import { magic } from './magic.js';
import { roomScan } from './room.js';
import { song } from './song.js';

export default {
  create({ PW, PH, group, room, head, listener, space }) {
    const glass = room?.glassZ ?? -.018;
    const root = new Group();
    root.name = 'Sky Noodle';
    group.add(root);
    const eye = new Vector3(0,.24,.78);
    const toStage = new Matrix4();
    const uniforms = {
      toStage:{value:toStage}, aperture:{value:new Vector3(PW*.5-.004,PH*.5-.004,glass)},
      limit:{value:0}, clock:{value:0}, north:{value:0}, celestial:{value:0},
      pearl:{value:0}, sun:{value:0}, flash:{value:0},
      tunnel:{value:0},uScrollZ:{value:0},surge:{value:0},burst:{value:0},
    };
    const flight=fly(PW,PH,glass);
    uniforms.corridor={value:flight.state.rush.axis};
    const sky = skyWorld(root,PW,PH,glass,uniforms);
    const effects = magic(root,uniforms,flight.state.all.length);
    const baby=new URLSearchParams(globalThis.location?.search).get('skyLevel')==='2';
    const character=(baby?makeMochi:makePip)(root,uniforms,effects.tailSpark);
    const audio = song(root,listener);
    const scan = roomScan(space,room);
    let opened = false;
    return {
      state:flight.state,
      ready:true,
      update(dt,t,touches,hands) {
        if(!opened) { room?.setPortal(false); opened = true; }
        toStage.copy(group.matrixWorld).invert();
        if(head) head.getWorldPosition(eye).applyMatrix4(toStage);
        root.visible = eye.z > glass;
        const state = flight.step(dt,hands,eye,flight.state.hand?undefined:scan(t,toStage));
        uniforms.clock.value=state.time; uniforms.flash.value=state.flash*.60;
        uniforms.burst.value=state.burst;
        uniforms.limit.value=state.ceiling+.054;
        sky(state,dt);
        const spine = character(state,dt,eye);
        effects.update(state,dt,spine);
        audio.update(state);
        if(state.events.includes('ring')) {
          const source=hands?.find(h=>h.id===state.hand);
          const strength=state.struck.precision;
          if(source && !source.hand) {
            source.buzz?.(.24+.19*strength,Math.round(39+18*strength));
          }
        }
      },
      dispose() {
        audio.dispose();
        // PlaySystem disposes the whole group, including the sky.
      },
    };
  },
};
