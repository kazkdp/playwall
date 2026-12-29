import { Box3, Group, Matrix4 } from '@iwsdk/core';
import { foundry, vec } from './craft.js';
import { estate } from './estate.js';
import { troupe } from './spirits.js';
import { owner, prizes, vacuum } from './vacuum.js';
import { airflow } from './effects.js';
import { orchestra } from './audio.js';
import { clamp } from './math.js';
import { walls } from './haunts.js';
import { playfield } from './flight.js';
import { season } from './cast.js';
import { shelf } from './bottles.js';
import { display } from './shelf.js';
import { newRound, step } from './round.js';

// PlaySystem supplies optional world-space boxes from SceneUnderstanding.
// Refresh only between frames at low frequency. No room data is retained
// outside the session or required for play.
export function scan(field,boxes,inverse) {
  field.perches.length=0;
  const eye=field.eye;
  const box=new Box3();
  for(const b of boxes??[]) {
    if(!/table|desk|couch|sofa|bed|shelf|cabinet|counter/i.test(b.label) || !b.min || !b.max) continue;
    box.min.fromArray(b.min);box.max.fromArray(b.max);
    box.applyMatrix4(inverse);
    const x=(box.min.x+box.max.x)*.5,z=(box.min.z+box.max.z)*.5,y=box.max.y;
    if(!Number.isFinite(x+y+z) || y<field.floor || y>field.ceil-.39 || y<eye.y-1.15
      || x<field.left+.15 || x>field.right-.15 || z<.085 || (!field.scanned && z>eye.z-.14)
      || z>field.back-.2 || (!field.scanned && Math.abs(x-eye.x)>1.37)
      || Math.hypot(x-eye.x,y+.2-eye.y,z-eye.z)<.67) continue;
    field.perches.push({x,y,z,left:box.min.x,right:box.max.x,back:box.max.z,edge:Math.max(.01,box.min.z),span:Math.min(.24,(box.max.x-box.min.x)*.4)});
  }
}

export default {
  create({PW,PH,group,head,listener,room,space,world}) {
    const glass=new Group(),cast=foundry();
    glass.name='GHOST GULP';
    glass.position.z=room.glassZ;
    group.add(glass);
    room.setPortal(false);
    const eye=vec(0,.18,.91);
    const base={
      glass:{value:new Matrix4()},clock:{value:0},
      aperture:{value:vec(PW/2-.004,PH/2-.004,Math.min(.05,.08*Math.min(PW,PH))-.004)},
    };
    const nextEye=vec();
    function view(){
      glass.updateWorldMatrix(true,false);
      base.glass.value.copy(glass.matrixWorld).invert();
      if(head) {
        head.getWorldPosition(nextEye).applyMatrix4(base.glass.value);
        if(Number.isFinite(nextEye.x+nextEye.y+nextEye.z)) eye.copy(nextEye);
      }
    }
    view();
    const house=estate(glass,cast,base,PW,PH,eye);
    const ghosts=troupe(glass,cast,base);
    const tool=vacuum(glass,cast,base,room.glassZ);
    const award=prizes(glass,cast,base,ghosts,world,room.glassZ);
    const fx=airflow(glass,cast,base);
    const bottles=shelf(PW,PH);
    const rack=display(glass,cast,base,bottles);
    const deck=season();
    const night=practice=>newRound(playfield(eye,space?.()),house.doors,deck,practice,bottles);
    const state={round:night(true),hand:null,ray:null,prize:null};
    let disposed=false,audio,time=0,hand=null,scanIn=0;
    const origin=vec();
    function event(name,g) {
      const s=state.round;
      audio?.event(name,g,s);
      if(name==='pop' || name==='practice') {
        fx.burst(state.ray,g.kind);
        hand?.buzz?.(.44,63);
      }
      if(name==='bottle'){
        fx.burst(g,g.kinds[g.units-1]);
        hand?.buzz?.(.48,112);
      }
      if(name==='uncork') fx.burst(g,g.kinds[0]);
      if(name==='cheer') {
        fx.burst(origin.set(0,.03,.09),4,s.personalBest);
        hand?.buzz?.(.26,85);
      }
      if(name==='opening') fx.reset();
      if(name==='knock') fx.tap(g.wall,g.kind);
      if(name==='jam') hand?.buzz?.(.19,79);
      if(name==='play') {
        fx.burst(origin.set(0,0,.01),s.room.kinds[0]);
        hand?.buzz?.(.17,49);
      }
      if(name==='slip' || name==='crown') {
        hand?.buzz?.(.33,91);
        fx.burst(g,name==='crown'?4:g.kind);
      }
      if(name==='boost') fx.burst(state.ray,4);
      if(name==='tornado') hand?.buzz?.(.36,108);
      if(name==='award') {
        state.prize=s.prize;
        award.present(tool.frame,eye,state.prize,s.best);
        fx.burst(origin.set(0,0,.03),state.prize,true);
        hand?.buzz?.(.42,115);
      }
    }
    return {
      state,hidesControllers:true,
      update(delta,t,touches=[],hands=[]) {
        if(disposed || !Number.isFinite(delta)) return;
        const dt=clamp(delta,0,.1);
        base.clock.value=time+=dt;
        view();
        if(!audio && listener) audio=orchestra(glass,listener());
        hand=owner(hands,state.hand);
        state.hand=hand?.id??null;
        let s=state.round;
        if(s.phase==='award') {
          award.handle(s,hands,dt);
          if(!s.held && hand && (award.ring(hands,touches) || s.time>11)) {
            audio?.event('bell');fx.reset();award.reset();
            s=state.round=night(false);
            state.prize=null;
            scanIn=0;
          }
        }
        if((scanIn-=dt)<=0) {
          scanIn=1.5;
          const f=playfield(eye,space?.());
          f.size=s.field.size;
          scan(f,room.furniture?.(),base.glass.value);
          walls(f,world,base.glass.value);
          s.field=f;
        }
        const ray=state.ray=tool.track(hand,dt,time,s);
        step(s,dt,ray,event);
        if(ray && s.phase==='finale') ray.on=false;
        house.update(s,time,dt);
        ghosts.update(s,eye,ray);
        tool.tank.move(s,dt,time);
        rack.update(s,tool.frame);
        award.display(s,time,state.prize,eye,event);
        fx.update(dt,time,ray,s,tool.frame);
        audio?.update(time,ray,tool.spin,s);
      },
      dispose() {
        if(disposed) return;
        disposed=true;
        rack.dispose();tool.tank.dispose();award.dispose();audio?.dispose();fx.dispose();ghosts.dispose();
        room.setPortal(true);
        // PlaySystem frees attached geometry, maps and materials on removal.
      },
    };
  },
};
