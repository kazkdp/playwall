import { Box3, Group, Matrix4, Quaternion } from '@iwsdk/core';
import { foundry, vec } from './craft.js';
import { estate } from './estate.js';
import { troupe } from './spirits.js';
import { owner, vacuum } from './vacuum.js';
import { airflow } from './effects.js';
import { orchestra } from './audio.js';
import { clamp } from './math.js';
import { walls } from './haunts.js';
import { outline } from './outline.js';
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
  const box=field.box??=new Box3();
  for(const b of boxes??[]) {
    if(!/table|desk|couch|sofa|bed|shelf|cabinet|counter/i.test(b.label) || !b.min || !b.max) continue;
    box.min.fromArray(b.min);box.max.fromArray(b.max);
    box.applyMatrix4(inverse);
    const x=(box.min.x+box.max.x)*.5,z=(box.min.z+box.max.z)*.5,y=box.max.y;
    if(!Number.isFinite(x+y+z) || y<field.floor || y>field.ceil-.39 || y<eye.y-1.15
      || x<field.left+.15 || x>field.right-.15 || z<.085 || (!field.scanned && z>eye.z-.14)
      || z>field.back-.2 || (!field.scanned && Math.abs(x-eye.x)>1.37)
      || Math.hypot(x-eye.x,y+.2-eye.y,z-eye.z)<.67) continue;
    const p=field.perchPool[field.perches.length]??={};
    p.x=x;p.y=y;p.z=z;
    p.left=box.min.x;p.right=box.max.x;p.back=box.max.z;
    p.edge=Math.max(.01,box.min.z);p.span=Math.min(.24,(box.max.x-box.min.x)*.4);
    field.perches.push(p);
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
    const nextEye=vec(),gaze=vec(),look={x:0,z:-1},turned=new Quaternion();
    function view(){
      glass.updateWorldMatrix(true,false);
      base.glass.value.copy(glass.matrixWorld).invert();
      if(head) {
        head.getWorldPosition(nextEye).applyMatrix4(base.glass.value);
        if(Number.isFinite(nextEye.x+nextEye.y+nextEye.z)) eye.copy(nextEye);
        // Where the player looks, flat on the floor. Straight down keeps the last.
        gaze.set(0,0,-1).applyQuaternion(head.getWorldQuaternion(turned)).transformDirection(base.glass.value);
        const flat=Math.hypot(gaze.x,gaze.z);
        if(flat>.2) {look.x=gaze.x/flat;look.z=gaze.z/flat;}
      }
    }
    view();
    const house=estate(glass,cast,base,PW,PH,eye);
    const ghosts=troupe(glass,cast,base);
    const tool=vacuum(glass,cast,base,room.glassZ);
    const fx=airflow(glass,cast,base);
    const bottles=shelf(PW,PH);
    const rack=display(glass,cast,base,bottles,PW,PH);
    const deck=season();
    const round=newRound(playfield(eye,space?.()),house.doors,deck,true,bottles);
    round.field.look=look;
    const state={round,hand:null,ray:null};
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
      if(name==='tickle') hand?.buzz?.(.2,160);
      if(name==='split') {fx.burst(g,g.kind);hand?.buzz?.(.5,90);}
      if(name==='newcomer') fx.burst(origin.copy(house.doors[0]).setZ(.03),g.kind);
      if(name==='night') {
        for(const b of s.bottles) fx.burst(b,b.kinds[0]);
        hand?.buzz?.(.4,180);
      }
      if(name==='cheer') {
        fx.burst(origin.set(0,.03,.09),4,s.personalBest);
        hand?.buzz?.(.26,85);
      }
      if(name==='opening') fx.reset();
      if(name==='knock') fx.tap(g.wall,g.kind);
      if(name==='hook') hand?.buzz?.(.4,70);
      if(name==='snap') hand?.buzz?.(.3,40);
      if(name==='jam') hand?.buzz?.(.19,79);
      if(name==='play') {
        fx.burst(origin.set(0,0,.01),s.room.kinds[0]);
        hand?.buzz?.(.17,49);
      }
      if(name==='boost') fx.burst(state.ray,4);
      if(name==='tornado') hand?.buzz?.(.36,108);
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
        const s=state.round;
        if((scanIn-=dt)<=0) {
          scanIn=1.5;
          const f=playfield(eye,space?.(),s.field);
          outline(f,world,base.glass.value);
          scan(f,room.furniture?.(),base.glass.value);
          walls(f,world,base.glass.value);
        }
        const ray=state.ray=tool.track(hand,dt,time,s);
        step(s,dt,ray,event);
        if(ray && s.phase==='finale') ray.on=false;
        house.update(s,time,dt);
        ghosts.update(s,eye,ray);
        tool.tank.move(s,dt);
        rack.update(s,tool.frame,dt);
        fx.update(dt,time,ray,s,tool.frame);
        audio?.update(time,ray,tool.spin,s);
      },
      dispose() {
        if(disposed) return;
        disposed=true;
        tool.tank.dispose();audio?.dispose();fx.dispose();ghosts.dispose();
        hand=state.hand=state.ray=null;
        room.setPortal(true);
        // PlaySystem frees attached geometry, maps and materials on removal.
      },
    };
  },
};
