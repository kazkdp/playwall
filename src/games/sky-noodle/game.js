import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { flightTrial } from './trial.js';
import { modeButton } from './mode-button.js';
import { makePip } from './pip.js';
import { skyWorld } from './sky.js';
import { magic } from './magic.js';
import { roomScan } from './room.js';
import { song } from './song.js';
import { hud } from './hud.js';

export default {
  create({ PW, PH, group, room, head, listener, space, world }) {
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
    };
    const mode=new URLSearchParams(globalThis.location?.search ?? '').get('flight')==='assisted'?'assisted':'relative';
    const trial = flightTrial(PW, PH, {glass,mode});
    const button = modeButton(root,world,PW,PH,glass);
    const sky = skyWorld(root,PW,PH,glass,uniforms);
    const effects = magic(root,uniforms,trial.state.all.length);
    const display = hud(root,PW,PH,glass);
    const pip = makePip(root,uniforms,effects.tailSpark);
    const audio = song(root,listener);
    const scan = roomScan(space,room);
    let opened = false;
    return {
      get state(){return trial.state;},
      ready:true,
      update(dt,t,touches,hands) {
        if(!opened) { room?.setPortal(false); opened = true; }
        toStage.copy(group.matrixWorld).invert();
        if(head) head.getWorldPosition(eye).applyMatrix4(toStage);
        root.visible = eye.z > glass;
        const state = trial.step(dt,hands,touches,eye,scan(t,toStage),button.read(eye,touches));
        button.draw(trial);
        uniforms.clock.value=state.time; uniforms.flash.value=state.flash*.60;
        uniforms.limit.value=state.ceiling+.054;
        sky(state,dt);
        const spine = pip(state,dt,eye);
        effects.update(state,dt,spine);
        display(state,trial.settling);
        audio.update(state);
        if(state.controller && state.events.includes('recall'))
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
        button.dispose();
        audio.dispose();
        // PlaySystem disposes the whole group, including cue textures.
      },
    };
  },
};
