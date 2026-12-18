import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { createFlight, nextVisit } from './flight.js';
import { makePip } from './pip.js';
import { skyWorld } from './sky.js';
import { magic } from './magic.js';
import { lab } from './lab.js';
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
      limit:{value:0}, clock:{value:0}, night:{value:0}, north:{value:0}, blossom:{value:0},
      plunge:{value:0}, celestial:{value:0}, festival:{value:0}, aurora:{value:0}, wake:{value:0},
      pearl:{value:0}, sun:{value:0}, flash:{value:0},
    };
    const flight = createFlight(PW, PH, Math.random, nextVisit(),glass);
    const sky = skyWorld(root,PW,PH,glass,uniforms);
    const pip = makePip(root,uniforms);
    const effects = magic(root,uniforms);
    const audio = song(root,listener);
    const sign = lab(root,PW,PH), scan = roomScan(space,room);
    let opened = false;
    return {
      state:flight.state,
      get ready(){ return sky.ready; },
      update(dt,t,touches,hands) {
        if(!opened) { room?.setPortal(false); opened = true; }
        toStage.copy(group.matrixWorld).invert();
        if(head) head.getWorldPosition(eye).applyMatrix4(toStage);
        root.visible = eye.z > glass;
        const state = flight.step(dt,hands,touches,eye.z,eye.x,eye.y,scan(t,toStage));
        sign(state);
        uniforms.clock.value=state.time; uniforms.flash.value=state.flash*.60;
        uniforms.limit.value=state.ceiling+.054;
        sky.update(state,dt);
        const spine = pip(state,dt,eye);
        effects(state,dt,spine);
        audio.update(state);
        if(state.controller && (state.events.includes('profile') || state.events.includes('recall')))
          hands?.find(h=>h.id===state.hand)?.buzz?.(.16,34);
        if(state.events.includes('ring')) {
          const source=hands?.find(h=>h.id===state.hand);
          const strength=state.struck.precision;
          if(source && !source.hand) {
            source.buzz?.(.24+.19*strength+(state.count===0 ? .08:0),Math.round(39+18*strength));
          }
        }
      },
      dispose() {
        audio.dispose(); sky.dispose();
        // PlaySystem disposes the whole group, including cue textures.
      },
    };
  },
};
