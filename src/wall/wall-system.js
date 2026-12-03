// Wall 01 as an IWSDK system. Logic is ported unchanged from the
// headset-tested src/main.js (58a1aa5); only the structure changed:
// - runs as a registered ECS system after the SDK input and grab systems
//   (same order as the old world.onXRFrame callback),
// - every wall button carries a WallControl component and is read through a query,
// - wall entities are persistent, so they survive future game level changes.
// Custom code kept on purpose: the native anchor adapter (see docs/SDK.md, v0.3).
import {
  createSystem, RayInteractable, PokeInteractable, OneHandGrabbable, Grabbed, Hovered, Pressed,
  CanvasTexture, BoxGeometry, PlaneGeometry, Mesh, MeshBasicMaterial, Group, Vector3, Quaternion, SRGBColorSpace,
} from '@iwsdk/core';
import { WallControl } from './wall-control.js';
import { LIMITS, clamp, facingYaw } from './placement-math.js';
import { readSaved, saveWall, usablePose } from './wall-anchor.js';

const white = 0xffffff;
const yAxis = new Vector3(0,1,0);
const label = (width, height, text, background='#112d39') => {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(width,height), new MeshBasicMaterial({map}));
  let last;
  function update(value) {
    if (last === value) return;
    last = value;
    ctx.fillStyle = background; ctx.fillRect(0,0,512,160);
    ctx.fillStyle = '#effbff'; ctx.font = 'bold 58px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(value,256,82,476);
    map.needsUpdate = true;
  }
  update(text);
  return {mesh,update};
};
const box = (w,h,d,color) => new Mesh(new BoxGeometry(w,h,d),new MeshBasicMaterial({color}));
const setPart = (m,x,y,z,w,h,d) => {m.position.set(x,y,z);m.scale.set(w,h,d);};
const finite = p => p && [p.x,p.y,p.z].every(Number.isFinite);

export class WallSystem extends createSystem({
  controls: { required: [WallControl] },
}) {
  init() {
    const world = this.world;
    const queries = this.queries;
    const panel = new Group();
    const surface = box(1,1,1,0x244653);
    const rails = Array.from({length:4},()=>box(1,1,1,0x7ddcc8));
    const caption = label(.58,.13,'PLAYWALL');
    panel.add(surface,...rails,caption.mesh);
    world.createTransformEntity(panel,{persistent:true});

    const center = new Vector3(0,1.39,-.8);
    const forward = new Vector3(), viewer = new Vector3(), local = new Vector3();
    const quat = new Quaternion(), moveOffset = new Vector3(), target = new Vector3();
    let width=1.1,height=.66,yaw=0,locked=false,session=null,ref=null,placed=false,resetBlocked=false;
    let unlockStart=null,touchCount=0,active=false,dragging=false,readyToGrab=false;
    let anchor=null, pendingAnchor=null, restoreUntil=0, epoch=0, saveRequested=false, recovery=false;
    let lockStatus='SET FOR THIS SESSION';
    let storage;
    try { storage=window.localStorage; } catch {}
    const controls=[];
    const byEntity=new Map();
    const actions={};
    function button(title,color,w=.17,h=.10,kind='setup',action=()=>{}) {
      const depth=.05;
      const mesh=box(w,h,depth,color);
      mesh.name=title;
      const face=label(w-.012,h-.012,title,'#112d39');
      mesh.add(face.mesh); face.mesh.position.z=depth/2+.001;
      const entity=world.createTransformEntity(mesh,{persistent:true})
        .addComponent(RayInteractable).addComponent(WallControl,{action:title,kind});
      if (kind==='move') entity.addComponent(OneHandGrabbable,{translate:true,rotate:false});
      else entity.addComponent(PokeInteractable);
      actions[title]=action;
      const result={title,mesh,entity,color,face,kind,wasPressed:false,flashUntil:0};
      controls.push(result); byEntity.set(entity,result); return result;
    }
    const move=button('PINCH TO MOVE',0x8beca4,.32,.13,'move');
    const resize=(dw,dh)=>()=>{width=clamp(width+dw,LIMITS.minWidth,LIMITS.maxWidth);height=clamp(height+dh,LIMITS.minHeight,LIMITS.maxHeight);};
    const widthDown=button('WIDTH −',0x80c2ed,.16,.10,'setup',resize(-.15,0));
    const widthUp=button('WIDTH +',0x80c2ed,.16,.10,'setup',resize(.15,0));
    const heightDown=button('HEIGHT −',0x80c2ed,.17,.10,'setup',resize(0,-.10));
    const heightUp=button('HEIGHT +',0x80c2ed,.17,.10,'setup',resize(0,.10));
    const face=button('FACE ME',0x80c2ed,.18,.10,'setup',()=>{
      const desired=facingYaw(center,viewer); if(desired!==null)yaw=desired;
    });
    const turnLeft=button('TURN −',0x80c2ed,.15,.10,'setup',()=>{yaw-=Math.PI/12;});
    const turnRight=button('TURN +',0x80c2ed,.15,.10,'setup',()=>{yaw+=Math.PI/12;});
    const lock=button('SET WALL',0xffcb72,.26,.12,'setup',()=>{
      if(!dragging){locked=true;touchCount=0;lockStatus='SET FOR THIS SESSION';saveRequested=true;}
    });
    const unlock=button('HOLD TO EDIT',0xffcb72,.28,.12,'unlock');
    const pads=[0x76dfb6,0xffcd85,0x99bdff].map((color,i)=>button('TOUCH '+(i+1),color,.18,.14,'play',()=>{
      pads[i].flashUntil=performance.now()+450; ++touchCount;
    }));
    function offset(x,y,z,into) { return into.set(x,y,z).applyAxisAngle(yAxis,yaw); }
    function place(control,x,y,z,show) {
      control.mesh.visible=show;
      control.mesh.position.copy(offset(x,y,z,local).add(center));
      control.mesh.rotation.set(0,yaw,0);
    }
    function toolbarY() { return Math.max(.91, center.y-height/2-.115)-center.y; }
    function moveY() { return toolbarY()+.16; }
    function layout() {
      panel.visible=active;
      panel.position.copy(center); panel.rotation.y=yaw;
      setPart(surface,0,0,0,width,height,.035);
      setPart(rails[0],0,height/2,0,width,.015,.05);
      setPart(rails[1],0,-height/2,0,width,.015,.05);
      setPart(rails[2],-width/2,0,0,.015,height,.05);
      setPart(rails[3],width/2,0,0,.015,height,.05);
      caption.mesh.position.set(0,height/2-.085,.024);
      caption.update(locked ? (touchCount ? 'TOUCHES  '+touchCount:lockStatus) : recovery?'PLACE WALL AGAIN':'PLACE YOUR WALL');
      const row=toolbarY(), showSetup=active&&!locked;
      if (!dragging) place(move,-.20,moveY(),.106,showSetup);
      else move.mesh.visible=showSetup;
      place(lock,.16,moveY(),.106,showSetup);
      place(turnLeft,-.47,moveY(),.106,showSetup);
      place(turnRight,.43,moveY(),.106,showSetup);
      [widthDown,widthUp,heightDown,heightUp,face].forEach((c,i)=>place(c,(i-2)*.186,row,.106,showSetup));
      const editRow=Math.max(.90,center.y-height/2-.12)-center.y;
      place(unlock,editRow > -.20 ? .54 : 0,editRow,.106,active&&locked);
      pads.forEach((c,i)=>place(c,(i-1)*Math.min(.29,width/3.4),-.025,.055,active&&locked));
    }
    function clearInput() {
      unlockStart=null; dragging=false; readyToGrab=false;
      for(const c of controls)c.wasPressed=true;
    }
    function releaseAnchor(value) { try { value?.delete?.(); } catch {} }
    function discardSaved(owner,id) {
      if(!id||!owner?.deletePersistentAnchor)return;
      try { Promise.resolve(owner.deletePersistentAnchor(id)).catch(()=>{}); } catch {}
    }
    function cancelAnchor() {
      epoch++; restoreUntil=0; saveRequested=false;
      releaseAnchor(pendingAnchor?.value);pendingAnchor=null;releaseAnchor(anchor);anchor=null;
    }
    function onReset() {
      if(!anchor) { resetBlocked=true; cancelAnchor(); }
      active=false;clearInput();layout();
    }
    async function restore(saved) {
      const owner=session, generation=++epoch;
      restoreUntil=performance.now()+7000;
      try {
        const value=await owner.restorePersistentAnchor(saved.handle);
        if(owner!==session||epoch!==generation){releaseAnchor(value);return;}
        if(!value)throw Error('No saved anchor');
        anchor=value;width=saved.width;height=saved.height;
      } catch {
        if(owner===session&&epoch===generation){restoreUntil=0;recovery=true;}
      }
    }
    async function savePlacement(frame) {
      const owner=session, generation=++epoch;
      saveRequested=false;
      if(!frame.createAnchor||typeof XRRigidTransform==='undefined'){
        lockStatus='SET FOR THIS SESSION';return;
      }
      try {
        quat.setFromAxisAngle(yAxis,yaw);
        const value=await frame.createAnchor(new XRRigidTransform(
          {x:center.x,y:center.y,z:center.z}, {x:quat.x,y:quat.y,z:quat.z,w:quat.w}),ref);
        if(owner!==session||epoch!==generation){releaseAnchor(value);return;}
        if(value)pendingAnchor={value,until:performance.now()+1800};
      } catch {
        if(owner===session&&epoch===generation)lockStatus='SET FOR THIS SESSION';
      }
    }
    async function persistTrackedAnchor(value) {
      const owner=session,generation=epoch;
      if(!value.requestPersistentHandle)return;
      try {
        const id=await value.requestPersistentHandle();
        if(owner!==session||epoch!==generation){discardSaved(owner,id);return;}
        const old=readSaved(storage);
        if(id&&saveWall(storage,id,width,height)){
          lockStatus='WALL SAVED';
          if(old.kind==='saved'&&old.handle!==id)discardSaved(owner,old.handle);
        }else if(id)discardSaved(owner,id);
      } catch { /* The session-only wall remains locked. */ }
    }
    function anchoredPose(frame,value=anchor) {
      let pose; try {pose=frame.getPose(value.anchorSpace,ref);}catch{}
      if(!usablePose(pose))return false;
      const {position,orientation}=pose.transform;
      center.set(position.x,position.y,position.z);
      forward.set(0,0,-1).applyQuaternion(quat.set(orientation.x,orientation.y,orientation.z,orientation.w));
      if(Math.hypot(forward.x,forward.z)>.001) yaw=Math.atan2(-forward.x,-forward.z);
      return true;
    }
    function end() {
      ref?.removeEventListener('reset',onReset);
      cancelAnchor();session=null;ref=null;placed=false;locked=false;resetBlocked=false;recovery=false;
      active=false;clearInput();layout();
    }
    layout();
    this.tick = frame=>{
      const current=world.xrSession, reference=world.xrReferenceSpace;
      if(!current||!reference)return;
      if(current!==session) {
        end(); session=current; ref=reference;
        ref.addEventListener('reset',onReset); current.addEventListener('end',()=>{if(session===current)end();},{once:true});
        const saved=readSaved(storage);
        if(saved.kind==='saved'&&typeof current.restorePersistentAnchor==='function')void restore(saved);
        else if(saved.kind==='saved'||saved.kind==='invalid')recovery=true;
      } else if (reference!==ref) {
        ref.removeEventListener('reset',onReset);ref=reference;ref.addEventListener('reset',onReset);onReset();
      }
      let pose;
      try {pose=frame.getViewerPose(ref);} catch {pose=null;}
      if(resetBlocked || !pose || pose.emulatedPosition || !finite(pose.transform.position) || (current.visibilityState&&current.visibilityState!=='visible')) {
        active=false;clearInput();layout();return;
      }
      const {position,orientation}=pose.transform;
      viewer.set(position.x,position.y,position.z);
      active=true;
      if(restoreUntil) {
        if(anchor&&anchoredPose(frame)) {
          restoreUntil=0;placed=true;locked=true;lockStatus='WALL SAVED';touchCount=0;
          clearInput();layout();return;
        }
        if(performance.now()<restoreUntil){active=false;layout();return;}
        cancelAnchor();recovery=true;
      }
      if(locked&&anchor&&!anchoredPose(frame)){active=false;clearInput();layout();return;}
      if(locked&&pendingAnchor) {
        const {value,until}=pendingAnchor;
        if(anchoredPose(frame,value)){anchor=value;pendingAnchor=null;void persistTrackedAnchor(value);}
        else if(performance.now()>=until){releaseAnchor(value);pendingAnchor=null;}
      }
      if(!placed) {
        quat.set(orientation.x,orientation.y,orientation.z,orientation.w);
        forward.set(0,0,-1).applyQuaternion(quat);forward.y=0;
        if(forward.lengthSq()<.01){active=false;layout();return;}
        forward.normalize();center.copy(viewer).addScaledVector(forward,.79);
        center.y=Math.max(.72,viewer.y-.24);yaw=Math.atan2(-forward.x,-forward.z);
        width=1.1;height=.66;locked=false;touchCount=0;placed=true;layout();return;
      }
      const now=performance.now(), sdkGrabbed=move.entity.hasComponent(Grabbed);
      if(!sdkGrabbed)readyToGrab=true;
      const grabbed=!locked&&readyToGrab&&sdkGrabbed;
      if(grabbed&&!dragging) {
        offset(-.20,moveY(),.106,moveOffset);
        dragging=true;
      }
      if(dragging&&finite(move.mesh.position)&&!locked) {
        target.copy(move.mesh.position).sub(moveOffset);
        target.y=clamp(target.y,.48,2.5);
        center.copy(target);
      }
      dragging=grabbed;
      for(const entity of queries.controls.entities) {
        const c=byEntity.get(entity); if(!c)continue;
        const kind=entity.getValue(WallControl,'kind');
        const down=entity.hasComponent(Pressed);
        const eligible=kind==='setup'?!locked:kind==='play'?locked:false;
        if(eligible&&c.mesh.visible&&down&&!c.wasPressed&&!dragging)actions[entity.getValue(WallControl,'action')]();
        c.wasPressed=down;
        c.mesh.material.color.setHex(now<c.flashUntil || (c.mesh.visible&&(down||entity.hasComponent(Hovered)||entity.hasComponent(Grabbed)))?white:c.color);
      }
      if(saveRequested)void savePlacement(frame);
      if(locked&&unlock.mesh.visible&&unlock.entity.hasComponent(Pressed)) {
        unlockStart??=now;
        const left=Math.max(0,5-Math.floor((now-unlockStart)/1000));
        unlock.face.update('HOLD  '+left);
        if(now-unlockStart>=5000){cancelAnchor();locked=false;recovery=false;unlockStart=null;}
      } else {unlockStart=null;unlock.face.update('HOLD TO EDIT');}
      layout();
    };

    // Development-only state probe for emulator checks; removed from production builds.
    if(import.meta.env.DEV)window.__wallPreview=()=>({session:Boolean(session),placed,locked,width,height,yaw,dragging,touchCount,lockStatus,
      center:center.toArray(),controls:Object.fromEntries(controls.map(c=>[c.title,{position:c.mesh.position.toArray(),visible:c.mesh.visible}]))});
  }

  update() {
    const frame=this.xrFrame;
    if(frame)this.tick(frame);
  }
}
