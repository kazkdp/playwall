import { Vector3, Quaternion } from '@iwsdk/core';
import { play } from './play.js';
import { skyWindow } from './sky.js';
import { automatons } from './robots.js';
import { boomerang } from './boomerang.js';
import { sound } from './audio.js';

export default {
  create({PW, PH, group, fx, room, head, listener, world}) {
    const eye = new Vector3(), up = new Vector3(), orientation = new Quaternion();
    function locate() {
      head.getWorldPosition(eye);
      group.worldToLocal(eye);
    }
    locate();
    const sky = skyWindow(group,room,PW,PH,eye);
    const bots = automatons(group);
    const stick = boomerang(group);
    let audio=null, hands=[], elapsed=0;
    const game=play(PW,PH,eye,sky.gate,(type,p,combo,side)=>{
      audio?.cue(type,p,combo);
      const hand=hands.find(h=>h.id===side);
      if (type==='key' || type==='shield' || type==='catch') {
        const key=type==='key', hit=type==='shield';
        hand?.buzz?.(hit ? .39 : key ? .28 : .17, hit ? 60 : 35);
        fx.burst(p, {
          n: key ? 10 : 6, tex: 'star', speed: key ? .39 : .23, life: key ? .54 : .31,
          size: key ? .018 : .013, grav: .44, spin: 5, up: .33,
          colors: hit ? [0xffffff,0x84dbff] : [0xffb222,0xffffff,0xffed86],
        });
      }
    });
    return {
      state:game.state,
      get ready(){ return sky.ready; },
      update(dt,t,touches,tracked) {
        locate();
        elapsed+=dt;
        if (!audio && listener()) audio=sound(group,listener());
        // Use the SDK grip's up axis for Touch controller roll. Tracked
        // hands already carry the palm normal in stage coordinates.
        hands=tracked.map(h=>{
          const grip=world.player.gripSpaces[h.id];
          if (h.hand || !grip) return h;
          grip.getWorldQuaternion(orientation);
          up.set(0,1,0).applyQuaternion(orientation);
          group.getWorldQuaternion(orientation);
          up.applyQuaternion(orientation.invert());
          return {...h,roll:up.x*(h.id==='left'?-1:1)};
        });
        game.update(Math.min(.065,dt),hands);
        sky.update(elapsed);
        bots.update(game.wave,dt);
        stick.update(game,eye,elapsed,dt);
        audio?.tick(game,elapsed);
      },
      dispose() {
        audio?.dispose();
        bots.dispose();
        stick.dispose();
        sky.dispose();
      },
    };
  },
};
