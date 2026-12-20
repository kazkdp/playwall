import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { createFlight } from './flight.js';
import { flightOptions } from './race.js';
import { dashboard } from './dashboard.js';
import { timeAward } from './award.js';
import { makePip } from './pip.js';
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
      push:{value:0},
      limit:{value:0}, clock:{value:0}, north:{value:0}, celestial:{value:0},
      pearl:{value:0}, sun:{value:0}, flash:{value:0},
      tunnel:{value:0},uScrollZ:{value:0},surge:{value:0},burst:{value:0},
    };
    let storage;
    try { storage=globalThis.localStorage; } catch {}
    const flight = createFlight(PW, PH, Math.random, {glass,league:true,storage,
      ...flightOptions(globalThis.location?.search)});
    uniforms.directionOfTravel={value:flight.state.directionOfTravel};
    const display=dashboard(root,PW,PH,glass);
    const reward=timeAward(root,uniforms);
    uniforms.corridor={value:flight.state.rush.axis};
    const sky = skyWorld(root,PW,PH,glass,uniforms);
    const effects = magic(root,uniforms,flight.state.all.length);
    const pip = makePip(root,uniforms,effects.tailSpark);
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
        const state = flight.step(dt,hands,touches,eye.z,eye.x,eye.y,scan(t,toStage));
        uniforms.push.value=state.push;
        uniforms.clock.value=state.time; uniforms.flash.value=state.flash*.60;
        uniforms.limit.value=state.ceiling+.054;
        uniforms.tunnel.value=Number(state.rush.active);
        uniforms.surge.value=state.rush.energy;
        uniforms.uScrollZ.value=state.rush.scroll;
        uniforms.burst.value=state.rush.burst;
        dt=state.effectStep??dt;
        display(state);
        reward(state);
        sky(state,dt);
        const spine = pip(state,dt,eye);
        effects.update(state,dt,spine);
        audio.update(state);
        if(state.controller && state.events.includes('recall'))
          hands?.find(h=>h.id===state.hand)?.buzz?.(.16,34);
        if(state.events.includes('ring')) {
          const source=hands?.find(h=>h.id===state.hand);
          const strength=state.struck.precision;
          if(source && !source.hand) {
            source.buzz?.(.24+.19*strength+(state.events.includes('lap') ? .08:0),Math.round(39+18*strength));
          }
        }
      },
      dispose() {
        audio.dispose();
        // PlaySystem disposes the whole group, including cue textures.
      },
    };
  },
};
