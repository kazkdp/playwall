import {Group,Vector3} from 'three';
import {survey,finite} from '../placement.js';
import {uniforms,windows} from '../portals.js';
import {ocean} from '../reef.js';
import {handMask} from '../hand-mask.js';
import {effects} from '../effects.js';
import {layout,fits,headClear} from './layout.js';
import {mechanism} from './mechanism.js';
import {shoal} from './shoal.js';
import {finish,cables} from './workshop.js';
import {crane} from './crane.js';
import {net} from './net.js';
import {flume} from './flume.js';
import {drainage} from './drain.js';
import {machineSound} from './audio.js';

export function createLift(ctx,bowl){
  const {PW,PH,group,head,room,listener,space,world,planes}=ctx;
  const eye=new Vector3();
  function readEye(){group.worldToLocal(head.getWorldPosition(eye));}
  function scanRoom(){
    return survey(group,room,{...space(),width:PW,height:PH},planes?.(world));
  }
  readEye();
  let scan=scanRoom();
  const l=layout(scan,eye);
  if(!l){
    const fallback=bowl.create(ctx);
    fallback.state.mode='bowl';fallback.state.placementValid=false;
    return fallback;
  }
  const root=new Group(),machine=new Group(),o=l.hole;
  root.name='Lift-net reef';machine.name='Crane and flume';
  group.add(root);root.add(machine);root.visible=false;
  const shared=uniforms(scan),disk=windows(root,scan,shared);
  ocean(root,shared,scan)(o,1);
  disk.position.copy(o);disk.scale.setScalar(o.r);
  shared.hole.value.set(o.x,o.y,o.z,o.r);
  const audio=machineSound(root,listener,l),fx=effects(root,shared);
  const masks=world?handMask(world):null;
  const mat=finish(shared),rope=cables(machine,mat);
  const hoist=crane(machine,l,mat),basket=net(machine,l,mat);
  flume(machine,l,mat,shared);
  const water=drainage(machine,l,shared,audio.play);
  function cue(event,p){
    audio.play(event,p);
    if(event==='enter'||event==='family')fx.pop(p,o,'family');
    if(event==='enter'||event==='slide')water.burst(p,-1);
  }
  const rig=mechanism(l,cue),{s}=rig,school=shoal(root,shared,l,s,cue);
  const scene={...school,state:s,idle:0};
  // Keep diagnostic records serializable without exposing mesh trees.
  const records=school.fish.map(f=>({id:f.i,kind:f.kind,p:f.p,get state(){return f.state;}}));
  const state={fish:records};
  for(const name of Object.keys(s))Object.defineProperty(state,name,{get:()=>s[name],enumerable:true});
  let started=false,disposed=false,refresh=0,valid=true;
  function update(dt,t,touches,hands=[]){
    if(disposed||!(dt>0))return;
    if(!started){started=true;room.setPortal?.(false);}
    dt=Math.min(.065,dt);
    readEye();
    refresh-=dt;
    if(refresh<=0){
      scan=scanRoom();valid=fits(scan,l);refresh=valid?1.06:.38;
    }
    s.placementValid=valid&&finite(eye)&&headClear(l,eye);
    root.visible=s.placementValid;
    if(!root.visible){rig.release();masks?.update();return;}
    // Bound the sweep and the spring integrator through missed display frames.
    const steps=Math.ceil(dt*90),part=dt/steps;
    for(let i=0;i<steps;i++){
      rig.step(part,hands,eye,scan);
      school.step(part);
    }
    shared.stage.value.copy(group.matrixWorld).invert();shared.time.value=s.time;
    hoist(s,rope);basket(s,rope);water.step(s,dt);
    fx.update(o,dt,s.time,scene,scan);
    audio.step(s,dt);masks?.update(hands);
  }
  return {state,update,dispose(){
    if(disposed)return;
    disposed=true;root.visible=false;rig.release();audio.dispose();masks?.dispose();
    // PlaySystem.disposeGame owns the attached tree and its sampler textures.
  }};
}
