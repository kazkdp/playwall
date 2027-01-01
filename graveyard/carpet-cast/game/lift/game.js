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
import {miniature,recess,control} from './inset.js';

export function createLift(ctx){
  const {PW,PH,group,head,room,listener,space,world,planes}=ctx;
  const eye=new Vector3();
  function readEye(){group.worldToLocal(head.getWorldPosition(eye));}
  function scanRoom(){
    return survey(group,room,{...space(),width:PW,height:PH},planes?.(world));
  }
  readEye();
  let scan=scanRoom();
  const full=layout(scan,eye),l=full||miniature();
  const frame=new Group(),root=new Group(),machine=new Group(),o=l.hole;
  root.name='Lift-net reef';machine.name='Crane and flume';
  group.add(frame);frame.add(root);root.add(machine);frame.visible=false;
  const shared=uniforms(l),portal=windows(frame,root,scan,shared),{disk}=portal;
  ocean(root,shared,l)(o,1);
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
    if(event==='enter'||event==='family')fx.pop(p);
    if(event==='enter'||event==='slide')water.burst(p,-1);
  }
  const rig=mechanism(l,cue),{s}=rig,school=shoal(root,shared,l,s,cue);
  const remote=control(frame,mat,shared,l);
  function moveInside(){
    rig.release();
    s.compact=true;
    recess(root,l,scan,eye,shared);
    portal.recess();
    s.control=remote.place(scan,eye);
    rig.position();
  }
  if(!full)moveInside();
  // Keep diagnostic records serializable without exposing mesh trees.
  const records=school.fish.map(f=>({id:f.i,kind:f.kind,p:f.p,get state(){return f.state;}}));
  const state={fish:records};
  for(const name of Object.keys(s))Object.defineProperty(state,name,{get:()=>s[name],enumerable:true});
  let started=false,disposed=false,refresh=0,valid=true,blocked=0;
  function update(dt,t,touches,hands=[]){
    if(disposed||!(dt>0))return;
    if(!started){started=true;room.setPortal?.(false);}
    dt=Math.min(.065,dt);
    readEye();
    refresh-=dt;
    const tracked=finite(eye)&&eye.z>room.glassZ+.035;
    if(refresh<=0){
      scan=scanRoom();
      valid=s.compact||fits(scan,l);
      refresh=valid?1.06:.38;
      if(s.compact&&tracked&&Number.isFinite(scan.floor)){
        const mount=remote.check(scan,eye,s.control);
        if(mount!==s.control){rig.release();s.control=mount;rig.position();}
      }
    }
    const usable=tracked&&Number.isFinite(scan.floor);
    s.placementValid=usable&&(s.compact||(valid&&headClear(l,eye)));
    if(!s.placementValid){
      rig.release();masks?.update();frame.visible=false;
      // Brief tracking losses leave the ratchet locked. A persistent
      // obstruction moves the same live shoal and rig into the wall once.
      if(!usable){blocked=0;return;}
      blocked+=dt;
      if(blocked<2.25)return;
      moveInside();s.placementValid=true;
    }
    blocked=0;frame.visible=true;
    // Bound the sweep and the spring integrator through missed display frames.
    const steps=Math.ceil(dt*90),part=dt/steps;
    for(let i=0;i<steps;i++){
      rig.step(part,hands,eye,scan);
      school.step(part);
    }
    root.updateWorldMatrix(true,false);
    shared.stage.value.copy(root.matrixWorld).invert();shared.time.value=s.time;
    hoist(s,rope);basket(s,rope);remote.update(s);water.step(s,dt);
    fx.update(o,dt,s.time,s,l);
    audio.step(s,dt);masks?.update(hands);
  }
  return {state,update,dispose(){
    if(disposed)return;
    disposed=true;frame.visible=false;rig.release();audio.dispose();masks?.dispose();
    // PlaySystem.disposeGame owns the attached tree and its sampler textures.
  }};
}
