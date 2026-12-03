import { Group, Mesh, BoxGeometry, PlaneGeometry, MeshBasicMaterial, Sprite, SpriteMaterial, CanvasTexture, Vector3, Quaternion, Matrix4, Raycaster, Plane } from 'three';
import { WALL } from '../core/config.js';
import { createWall } from './create-wall.js';
import { resizeFromCorner, pointInPolygon, setupControlY, facingYaw } from './placement-math.js';
import { readSaved, saveWall, clearWall, usablePose } from './wall-anchor.js';
import { activeSources, pinchActive, controllerDown } from './setup-input.js';

const UP = new Vector3(0, 1, 0);
const FRONT = new Vector3(0, 0, 1);
const v = p => new Vector3(p.x, p.y, p.z);
const PROBE_OFFSET = 0.15; // Provisional offset for snap only. Free movement is always available.
const HANDLE_RADIUS = 0.075;

function label(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#13263e'; ctx.fillRect(0,0,512,128);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text,256,64,490);
  const texture = new CanvasTexture(canvas);
  const sprite = new Sprite(new SpriteMaterial({map:texture, depthTest:false}));
  sprite.scale.set(.32,.08,1);
  return sprite;
}

export function installWallSetup(world, {onStatus = () => {}} = {}) {
  const root = new Group();
  root.name = 'PlayWall setup';
  const visual = createWall();
  visual.position.set(0,0,0);
  root.add(visual);
  let width = WALL.width, height = WALL.height;
  let session = null, reference = null, drag = null, blocked = false, placed = false;
  const handles = [];
  const inputStates=new Map(), eventHeld=new Set();
  let lastDiagnostic='', armed=false, feedbackUntil=0;
  let mode='setup', anchor=null, handleId=null, epoch=0, hold=null, requestLock=false, deadline=0;
  const storage={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)};
  // Flat labelled controls: the visible face and hit target agree.
  function handle(type, color, sx=0, sy=0) {
    const corner=type==='resize';
    const w=corner?.13:.245, h=corner?.13:.145;
    const mesh=new Mesh(new BoxGeometry(w,h,.024),new MeshBasicMaterial({color}));
    mesh.userData={type,sx,sy,color,w,h};
    root.add(mesh);handles.push(mesh);
    const names={move:'MOVE',distance:'CLOSER',rotate:'ROTATE',snap:'ALIGN WALL',straighten:'FACE ME',lock:'LOCK & PLAY',unlock:'HOLD TO EDIT'};
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=corner?512:256;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#14283c';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
    if(corner) {
      ctx.fillStyle='#ffcc54';
      // L-shaped corner bracket plus diagonal direction; no round handles.
      ctx.fillRect(sx<0?35:410,sy>0?35:410,67,67);
      ctx.fillRect(sx<0?35:110,sy>0?35:410,367,67);
      ctx.fillRect(sx<0?35:410,sy>0?35:110,67,367);
      ctx.font='bold 210px sans-serif';ctx.fillText(sx===sy?'↗':'↖',256,256,360);
    } else {
      ctx.font='bold 55px sans-serif';ctx.fillText(names[type],256,128,475);
    }
    const face=new Mesh(new PlaneGeometry(w-.012,h-.012),new MeshBasicMaterial({map:new CanvasTexture(canvas)}));
    face.position.z=.013;mesh.add(face);
    return mesh;
  }
  const move = handle('move',0x65dfbd);
  const distanceHandle = handle('distance',0x65c9ed);
  const rotate = handle('rotate',0x75b7ff);
  const snap = handle('snap',0xe6a1f5);
  const straighten = handle('straighten',0xa9d9f5);
  const lock = handle('lock',0x87e5cf);
  const unlock = handle('unlock',0x8293a8);
  const notice = label('SETUP'); notice.scale.set(.7,.12,1); root.add(notice);
  const recovery = label('Exit XR to reset saved wall'); recovery.scale.set(.85,.18,1); recovery.visible=false;
  world.createTransformEntity(recovery,{persistent:true});
  function textOn(sprite,text) {
    const texture=sprite.material.map, canvas=texture.image, ctx=canvas.getContext('2d');
    ctx.fillStyle='#13263e';ctx.fillRect(0,0,512,128);ctx.fillStyle='#fff';ctx.font='bold 48px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64,490);texture.needsUpdate=true;
  }
  function setMode(next,message) {
    mode=next; hold=null; feedbackUntil=0;lastDiagnostic='';
    for(const h of handles) h.visible=next==='setup'?h!==unlock:next==='locked'?h===unlock:false;
    layout();textOn(notice,message); onStatus(message);
  }
  function hideFor(message) {
    root.visible=false; recovery.visible=true; textOn(recovery,message); onStatus(message);
  }
  function releaseAnchor(a) {try {a?.delete();} catch {}}
  function discardPersistent(owner,id) {if(id) {try {Promise.resolve(owner?.deletePersistentAnchor?.(id)).catch(()=>{});} catch {}}}
  function failRestore(message) {epoch++;releaseAnchor(anchor);anchor=null;blocked=true;setMode('blocked',message);hideFor('Exit XR to reset saved wall');}
  function forgetSaved() {
    if(session) return false;
    const ok=clearWall(storage);onStatus(ok?'Saved wall cleared. Enter mixed reality to set up again.':'Could not clear saved wall. Check browser storage.');return ok;
  }
  for(const sx of [-1,1]) for(const sy of [-1,1]) handle('resize',0xffcc54,sx,sy);
  function layout() {
    visual.scale.set(width/WALL.width,height/WALL.height,1);
    // Keep the adult toolbar centred horizontally, but above the floor
    // even for low or partially below-floor walls. Never move the wall itself.
    const y=setupControlY(root.position.y), z=.18;
    move.position.set(0,y+.115,z);
    rotate.position.set(-.285,y+.115,z);
    snap.position.set(.285,y+.115,z);
    distanceHandle.position.set(-.285,y-.115,z);
    lock.position.set(0,y-.115,z);
    straighten.position.set(.285,y-.115,z);
    unlock.position.set(0,y,z);
    notice.position.set(0,Math.max(height/2+.18,y+.31),z);
    for(const h of handles) if(h.userData.type==='resize') h.position.set(h.userData.sx*width/2,h.userData.sy*height/2,.065);
    root.updateMatrixWorld(true);
  }
  layout();
  root.position.set(0,WALL.centerY,-WALL.distance);
  world.createTransformEntity(root,{persistent:true});
  setMode('setup','SETUP');
  const raycaster = new Raycaster();

  function joint(frame,source,name) {
    try {
      const space=source.hand?.get(name),pose=space && frame.getJointPose?.(space,reference);
      return pose && usablePose(pose)?v(pose.transform.position):null;
    } catch {return null;}
  }
  function tip(frame,source) {
    const index=joint(frame,source,'index-finger-tip'), thumb=joint(frame,source,'thumb-tip');
    return index && thumb?index.add(thumb).multiplyScalar(.5):index;
  }
  function ray(frame,source) {
    try {
      const pose = frame.getPose(source.targetRaySpace,reference);
      if (!pose) return null;
      const q = pose.transform.orientation;
      return {origin:v(pose.transform.position), direction:new Vector3(0,0,-1).applyQuaternion(new Quaternion(q.x,q.y,q.z,q.w)).normalize()};
    } catch { return null; }
  }
  function viewer(frame) {
    try { const pose=frame.getViewerPose(reference);return usablePose(pose)?pose.transform:null; } catch { return null; }
  }
  function resetFromHead(frame) {
    const pose = viewer(frame);
    if (!pose) return false;
    const q=pose.orientation;
    const forward = new Vector3(0,0,-1).applyQuaternion(new Quaternion(q.x,q.y,q.z,q.w));
    forward.y=0;
    if (forward.lengthSq()<.01) return false;
    forward.normalize();
    const p=v(pose.position);
    root.position.copy(p).addScaledVector(forward,WALL.distance);
    root.position.y=Math.max(.6,p.y-.18);
    root.rotation.set(0,Math.atan2(-forward.x,-forward.z),0);
    root.visible=true;
    layout();
    return true;
  }
  function selectHandle(frame,source) {
    root.updateMatrixWorld(true);
    const t=tip(frame,source);
    if(t) {
      let nearest=null, distance=HANDLE_RADIUS+.075;
      for(const h of handles) {
        if(!h.visible) continue;
        const d=h.getWorldPosition(new Vector3()).distanceTo(t);
        if(d<distance) {nearest=h;distance=d;}
      }
      if(nearest) return {h:nearest,point:t,mode:'direct'};
    }
    const r=ray(frame,source);
    if(!r) return null;
    raycaster.set(r.origin,r.direction);
    // Give distance selection a forgiving hit radius, independent of visual mesh.
    let best=null;
    for(const h of handles) {
      if(!h.visible) continue;
      const center=h.getWorldPosition(new Vector3());
      const distance=center.clone().sub(r.origin).dot(r.direction);
      if(distance<=0) continue;
      const point=r.origin.clone().addScaledVector(r.direction,distance);
      const error=point.distanceTo(center);
      // Prefer the closest target centre rather than a neighbouring button
      // just because its face happens to be a few centimetres closer.
      if(error<=HANDLE_RADIUS+.055 && (!best||error<best.error))
        best={h,point,mode:'ray',distance,error};
    }
    return best;
  }
  function snapToPlane(frame) {
    let planes;
    try { planes=frame.detectedPlanes; } catch { return false; }
    const head=viewer(frame);
    if(!planes || !head) return false;
    const eye=v(head.position);
    let best=null;
    for(const p of planes) {
      let pose;
      try { pose=frame.getPose(p.planeSpace,reference); } catch { continue; }
      if(!pose || !p.polygon || p.polygon.length<3) continue;
      const m=new Matrix4().fromArray(pose.transform.matrix);
      const inv=m.clone().invert();
      const n=UP.clone().transformDirection(m);
      if(Math.abs(n.y)>.20) continue; // vertical planes only
      const local=root.position.clone().applyMatrix4(inv);
      if(!pointInPolygon(local.x,local.z,p.polygon)) continue;
      const surface=new Vector3(local.x,0,local.z).applyMatrix4(m);
      const distance=surface.distanceTo(root.position);
      if(distance>1.0 || (best && distance>=best.distance)) continue;
      if(n.dot(eye.clone().sub(surface))<0) n.negate();
      n.y=0; n.normalize();
      best={surface,n,distance};
    }
    if(!best) return false;
    root.position.copy(best.surface).addScaledVector(best.n,PROBE_OFFSET);
    root.rotation.set(0,Math.atan2(best.n.x,best.n.z),0);
    layout();
    return true;
  }
  function onStart(e) {
    if(blocked || !placed || drag || hold || !reference || !root.visible || !['setup','locked'].includes(mode)) return;
    const hit=selectHandle(e.frame,e.inputSource);
    if(!hit) return;
    const {h,point,mode:interactionMode,distance}=hit;
    if(h===distanceHandle && mode==='setup') { bringCloser(e.frame);return; }
    if(h===straighten && mode==='setup') {
      const head=viewer(e.frame);if(!head)return;
      const yaw=facingYaw(root.position,head.position);
      if(yaw!==null) {root.rotation.set(0,yaw,0);layout();feedback('Facing you - position unchanged');}
      return;
    }
    if(h===lock && mode==='setup') {requestLock=true;setMode('saving','Locking wall...');return;}
    if(h===unlock && mode==='locked') {hold={source:e.inputSource,start:performance.now()};return;}
    if(mode!=='setup') return;
    if(h.userData.type==='snap') {
      const ok=snapToPlane(e.frame);
      h.material.color.setHex(ok?0x65dfbd:0xff766e);
      feedback(ok?'Aligned to real wall':'No nearby wall found - use Face me');
      return;
    }
    const initialMatrix=root.matrixWorld.clone();
    const inverse=initialMatrix.clone().invert();
    const normal=FRONT.clone().transformDirection(initialMatrix);
    const plane=new Plane().setFromNormalAndCoplanarPoint(normal,root.position);
    const {sx,sy,type}=h.userData;
    drag={source:e.inputSource,h,type,mode:interactionMode,distance,point:point.clone(),initialMatrix,inverse,plane,position:root.position.clone(),yaw:root.rotation.y,
      fixed:{x:-sx*width/2,y:-sy*height/2},sx,sy,
      // Offset prevents the wall jumping to the pointer's exact position.
      offset:point.clone().applyMatrix4(inverse).sub(h.position)};
    h.material.color.setHex(0xffffff);
  }
  function bringCloser(frame) {
    const head=viewer(frame);if(!head)return;
    const toward=v(head.position).sub(root.position);toward.y=0;
    const d=toward.length();if(d>.85) root.position.addScaledVector(toward.normalize(),Math.min(.35,d-.85));
    layout();
  }
  function feedback(text) {feedbackUntil=performance.now()+2200;lastDiagnostic='';textOn(notice,text);onStatus(text);}
  function noteInput(text) {
    if(performance.now()<feedbackUntil && !drag)return;
    if(text===lastDiagnostic)return;
    lastDiagnostic=text;
    if(mode==='setup')textOn(notice,text);
    onStatus(text);
  }
  function pollInput(frame) {
    const sdk=world.input?.xr, sources=activeSources(session,sdk);
    const alive=new Set(sources);
    for(const [src] of inputStates) if(!alive.has(src)) {onEnd({inputSource:src});inputStates.delete(src);}
    let hands=0, selected=0, hovering=null;
    const pending=[];
    for(const source of sources) {
      const prev=inputStates.get(source)??{pinch:false,down:false,ready:false};
      const index=joint(frame,source,'index-finger-tip'),thumb=joint(frame,source,'thumb-tip');
      const hasJoints=Boolean(index&&thumb);
      if(hasJoints) hands++;
      const pinch=hasJoints && pinchActive(index.distanceTo(thumb),prev.pinch);
      const primary=sdk?.getPrimaryInputSource?.(source.handedness)===source;
      const sdkSelect=primary && sdk?.getSelectState?.(source.handedness)?.active;
      const near=hasJoints && handles.some(h=>h.visible && h.getWorldPosition(new Vector3()).distanceTo(index)<.15);
      const down=Boolean(sdkSelect || eventHeld.has(source) || controllerDown(source) ||
        (pinch && (near || (drag?.source===source && drag.mode==='direct') || hold?.source===source)));
      const tracked=Boolean(hasJoints || ray(frame,source));
      if(!tracked) {onEnd({inputSource:source});inputStates.set(source,{pinch:false,down:false,ready:false});continue;}
      const hit=selectHandle(frame,source);
      if(hit && !hovering)hovering=hit.h;
      if(down)selected++;
      // Require release after tracking acquisition; never start from an already held gesture.
      const ready=prev.ready||!down;
      if(!down&&prev.down)onEnd({inputSource:source});
      if(down&&!prev.down&&ready)pending.push(source);
      inputStates.set(source,{pinch,down,ready});
    }
    if(!armed){armed=true;return sources;}
    for(const source of pending)onStart({frame,inputSource:source});
    if(mode==='setup'&&!drag)noteInput(hovering?'Pinch: '+hovering.userData.type.toUpperCase():
      hands?'Hands ready - pinch a handle':sources.length?'Aim and select a handle':'No tracked hands or controllers');
    if(mode==='setup'&&drag)noteInput('Moving: '+drag.type.toUpperCase());
    return sources;
  }
  function nativeStart(e){eventHeld.add(e.inputSource);}
  function nativeEnd(e){eventHeld.delete(e.inputSource);onEnd(e);}
  function cancel() {
    if(drag) drag.h.material.color.setHex(drag.h.userData.color);
    drag=null;
  }
  function onEnd(e) { if(drag?.source===e.inputSource) cancel(); if(hold?.source===e.inputSource) hold=null; }
  function onReset() {
    cancel();hold=null;
    if(anchor && mode==='locked') {root.visible=false;return;}
    failRestore('Tracking reset. Exit and enter again.');
  }
  function onVisibility() { if(session?.visibilityState!=='visible') {cancel();hold=null;inputStates.clear();eventHeld.clear();armed=false;root.visible=false;recovery.visible=false;} }
  async function beginLock(frame) {
    const owner=session, ref=reference, token=++epoch;
    requestLock=false;deadline=performance.now()+15000;
    if(!frame.createAnchor || typeof XRRigidTransform==='undefined') {
      setMode('locked','LOCKED - session only');return;
    }
    let created, id;
    try {
      const p=root.position,q=root.quaternion;
      created=await frame.createAnchor(new XRRigidTransform({x:p.x,y:p.y,z:p.z},{x:q.x,y:q.y,z:q.z,w:q.w}),ref);
      if(!created) throw Error('Anchor not created');
      if(token!==epoch || owner!==session) {releaseAnchor(created);return;}
      anchor=created;
      if(created.requestPersistentHandle) {
        try {id=await created.requestPersistentHandle();} catch {}
      }
      if(token!==epoch || owner!==session) {discardPersistent(owner,id);releaseAnchor(created);return;}
      handleId=id && saveWall(storage,id,width,height)?id:null;
      if(id && !handleId) discardPersistent(owner,id);
      setMode('locked',handleId?'LOCKED - saved':'LOCKED - session only');
    } catch {
      if(token!==epoch || owner!==session) {releaseAnchor(created);return;}
      releaseAnchor(created);anchor=null;
      setMode('setup','Anchor failed - retry lock');
    }
  }
  async function restore(saved) {
    const owner=session, token=++epoch;
    deadline=performance.now()+15000; setMode('restoring','Finding saved wall...');
    hideFor('Finding saved wall...');
    try {
      if(!owner.restorePersistentAnchor) throw Error('Restore unavailable');
      const restored=await owner.restorePersistentAnchor(saved.handle);
      if(token!==epoch || owner!==session) {releaseAnchor(restored);return;}
      if(!restored) throw Error('No anchor');
      anchor=restored;handleId=saved.handle;width=saved.width;height=saved.height;layout();
      // Do not show or mark locked until a valid tracked anchor pose exists.
    } catch {if(token===epoch && owner===session) failRestore('Saved wall not found. Exit XR to reset.');}
  }
  function unlockWall() {
    if(!clearWall(storage)) {textOn(notice,'Cannot clear saved wall');hold=null;return;}
    discardPersistent(session,handleId);releaseAnchor(anchor);anchor=null;handleId=null;epoch++;
    setMode('setup','SETUP');
  }
  function trackAnchor(frame) {
    let pose;
    try {pose=frame.getPose(anchor.anchorSpace,reference);} catch {}
    if(!usablePose(pose)) {hideFor('Waiting for wall tracking...');hold=null;return false;}
    const t=pose.transform;
    root.position.copy(v(t.position));root.quaternion.set(t.orientation.x,t.orientation.y,t.orientation.z,t.orientation.w);
    layout();return true;
  }
  function detach() {
    cancel();hold=null;epoch++;requestLock=false;releaseAnchor(anchor);anchor=null;handleId=null;recovery.visible=false;inputStates.clear();eventHeld.clear();armed=false;lastDiagnostic='';
    if(session) {
      session.removeEventListener('selectstart',nativeStart);
      session.removeEventListener('selectend',nativeEnd);
      session.removeEventListener('visibilitychange',onVisibility);
      session.removeEventListener('end',onSessionEnd);
    }
    reference?.removeEventListener('reset',onReset);
    session=null; reference=null; placed=false; blocked=false;setMode('setup','SETUP');
  }
  function onSessionEnd() {
    detach();
    root.visible=true;
    root.position.set(0,WALL.centerY,-WALL.distance);
    root.rotation.set(0,0,0);
    layout();
  }
  world.onXRFrame(frame=>{
    const ref=world.xrReferenceSpace, current=world.xrSession;
    if(!ref || !current) return;
    if(current!==session) {
      detach(); session=current; reference=ref; root.visible=false;
      session.addEventListener('selectstart',nativeStart);
      session.addEventListener('selectend',nativeEnd);
      session.addEventListener('visibilitychange',onVisibility);
      session.addEventListener('end',onSessionEnd);
      reference.addEventListener('reset',onReset);
      const saved=readSaved(storage);
      if(saved.kind==='saved') {placed=true;void restore(saved);}
      else if(saved.kind==='invalid') {placed=true;failRestore('Saved wall data invalid. Exit XR to reset.');}
    } else if(ref!==reference) {
      reference.removeEventListener('reset',onReset);reference=ref;reference.addEventListener('reset',onReset);onReset();
    }
    if(session.visibilityState && session.visibilityState!=='visible') return;
    const head=viewer(frame);
    if(!head) {cancel();hold=null;inputStates.clear();eventHeld.clear();armed=false;root.visible=false;recovery.visible=false;return;}
    const hq=head.orientation, forward=new Vector3(0,0,-1).applyQuaternion(new Quaternion(hq.x,hq.y,hq.z,hq.w));
    recovery.position.copy(v(head.position)).addScaledVector(forward,1.2);
    if(blocked) {recovery.visible=true;root.visible=false;return;}
    if(mode==='restoring' || mode==='saving') {
      if(requestLock) void beginLock(frame);
      if(mode==='restoring' && anchor && trackAnchor(frame)) setMode('locked','LOCKED - restored');
      if((mode==='restoring'||mode==='saving') && performance.now()>deadline && !requestLock) {failRestore('Anchor timed out. Exit XR to retry.');return;}
      if(mode==='restoring') return;
    }
    if(!placed) {placed=resetFromHead(frame);return;}
    if(anchor && mode==='locked' && !trackAnchor(frame)) return;
    recovery.visible=false;root.visible=true;
    const sources=pollInput(frame);
    if(hold) {
      const hit=selectHandle(frame,hold.source);
      if(!sources.includes(hold.source)||hit?.h!==unlock) hold=null;
      else if(performance.now()-hold.start>=5000) unlockWall();
    }
    if(!drag || mode!=='setup') return;
    if(!sources.includes(drag.source)) {cancel();return;}
    let point;
    if(drag.mode==='direct') point=tip(frame,drag.source);
    else {
      const r=ray(frame,drag.source);
      if(r) {
        if(drag.type==='resize') {
          raycaster.set(r.origin,r.direction);
          point=raycaster.ray.intersectPlane(drag.plane,new Vector3());
        } else point=r.origin.clone().addScaledVector(r.direction,drag.distance);
      }
    }
    if(!point) {cancel();return;}
    if(drag.type==='move') {
      root.position.copy(drag.position).add(point.clone().sub(drag.point));
    } else if(drag.type==='rotate') {
      const delta=point.clone().applyMatrix4(drag.inverse).x-drag.point.clone().applyMatrix4(drag.inverse).x;
      root.rotation.y=drag.yaw+delta*3;
    } else if(drag.type==='resize') {
      const local=point.clone().applyMatrix4(drag.inverse).sub(drag.offset);
      const result=resizeFromCorner(drag.fixed,local,drag.sx,drag.sy);
      width=result.width; height=result.height;
      root.position.copy(new Vector3(result.centerX,result.centerY,0).applyMatrix4(drag.initialMatrix));
    }
    layout();
  });
  return {root,forgetSaved,savedState:()=>readSaved(storage)};
}
