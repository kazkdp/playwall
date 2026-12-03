import { Group, Mesh, SphereGeometry, MeshBasicMaterial, Sprite, SpriteMaterial, CanvasTexture, Vector3, Quaternion, Matrix4, Raycaster, Plane } from 'three';
import { WALL } from '../core/config.js';
import { createWall } from './create-wall.js';
import { resizeFromCorner, pointInPolygon } from './placement-math.js';

const UP = new Vector3(0, 1, 0);
const FRONT = new Vector3(0, 0, 1);
const v = p => new Vector3(p.x, p.y, p.z);
const PROBE_OFFSET = 0.15; // Provisional offset for snap only. Free movement is always available.
const HANDLE_RADIUS = 0.055;

function label(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#13263e'; ctx.fillRect(0,0,512,128);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text,256,64);
  const texture = new CanvasTexture(canvas);
  const sprite = new Sprite(new SpriteMaterial({map:texture, depthTest:false}));
  sprite.scale.set(.32,.08,1);
  return sprite;
}

export function installWallSetup(world) {
  const root = new Group();
  root.name = 'PlayWall setup';
  const visual = createWall();
  visual.position.set(0,0,0);
  root.add(visual);
  let width = WALL.width, height = WALL.height;
  let session = null, reference = null, drag = null, blocked = false, placed = false;
  const handles = [];
  const geometry = new SphereGeometry(HANDLE_RADIUS,16,12);
  function handle(type, color, sx=0, sy=0) {
    const mesh = new Mesh(geometry,new MeshBasicMaterial({color}));
    mesh.userData = {type,sx,sy,color};
    root.add(mesh); handles.push(mesh);
    if (type !== 'resize') {
      mesh.userData.label = label(type.toUpperCase());
      mesh.add(mesh.userData.label);
      mesh.userData.label.position.set(0,-.105,0);
    }
    return mesh;
  }
  const move = handle('move',0x65dfbd);
  const rotate = handle('rotate',0x75b7ff);
  const snap = handle('snap',0xe6a1f5);
  for(const sx of [-1,1]) for(const sy of [-1,1]) handle('resize',0xffcc54,sx,sy);
  function layout() {
    visual.scale.set(width/WALL.width,height/WALL.height,1);
    move.position.set(0,0,.06);
    rotate.position.set(0,height/2+.12,.06);
    snap.position.set(0,-height/2-.12,.06);
    for(const h of handles) if(h.userData.type==='resize') h.position.set(h.userData.sx*width/2,h.userData.sy*height/2,.06);
    root.updateMatrixWorld(true);
  }
  layout();
  root.position.set(0,WALL.centerY,-WALL.distance);
  world.createTransformEntity(root);
  const raycaster = new Raycaster();

  function tip(frame,source) {
    try {
      const joint = source.hand?.get('index-finger-tip');
      const pose = joint && frame.getJointPose?.(joint,reference);
      return pose ? v(pose.transform.position) : null;
    } catch { return null; }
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
    try { return frame.getViewerPose(reference)?.transform ?? null; } catch { return null; }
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
    root.updateMatrixWorld(true);
    return true;
  }
  function selectHandle(frame,source) {
    root.updateMatrixWorld(true);
    const t=tip(frame,source);
    if(t) {
      let nearest=null, distance=HANDLE_RADIUS+.055;
      for(const h of handles) {
        const d=h.getWorldPosition(new Vector3()).distanceTo(t);
        if(d<distance) {nearest=h;distance=d;}
      }
      if(nearest) return {h:nearest,point:t,mode:'direct'};
    }
    const r=ray(frame,source);
    if(!r) return null;
    raycaster.set(r.origin,r.direction);
    const hit=raycaster.intersectObjects(handles,false)[0];
    return hit ? {h:hit.object,point:hit.point,mode:'ray',distance:hit.distance} : null;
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
    root.rotation.y=Math.atan2(best.n.x,best.n.z);
    root.updateMatrixWorld(true);
    return true;
  }
  function onStart(e) {
    if(blocked || !placed || drag || !reference) return;
    const hit=selectHandle(e.frame,e.inputSource);
    if(!hit) return;
    const {h,point,mode,distance}=hit;
    if(h.userData.type==='snap') {
      h.material.color.setHex(snapToPlane(e.frame)?0x65dfbd:0xff766e);
      return;
    }
    const initialMatrix=root.matrixWorld.clone();
    const inverse=initialMatrix.clone().invert();
    const normal=FRONT.clone().transformDirection(initialMatrix);
    const plane=new Plane().setFromNormalAndCoplanarPoint(normal,root.position);
    const {sx,sy,type}=h.userData;
    drag={source:e.inputSource,h,type,mode,distance,point:point.clone(),initialMatrix,inverse,plane,position:root.position.clone(),yaw:root.rotation.y,
      fixed:{x:-sx*width/2,y:-sy*height/2},sx,sy,
      // Offset prevents the wall jumping to the pointer's exact position.
      offset:point.clone().applyMatrix4(inverse).sub(h.position)};
    h.material.color.setHex(0xffffff);
  }
  function cancel() {
    if(drag) drag.h.material.color.setHex(drag.h.userData.color);
    drag=null;
  }
  function onEnd(e) { if(drag?.source===e.inputSource) cancel(); }
  function onReset() { cancel(); blocked=true; root.visible=false; }
  function onVisibility() { if(session?.visibilityState!=='visible') cancel(); }
  function detach() {
    cancel();
    if(session) {
      session.removeEventListener('selectstart',onStart);
      session.removeEventListener('selectend',onEnd);
      session.removeEventListener('visibilitychange',onVisibility);
      session.removeEventListener('end',onSessionEnd);
    }
    reference?.removeEventListener('reset',onReset);
    session=null; reference=null; placed=false; blocked=false;
  }
  function onSessionEnd() {
    detach();
    root.visible=true;
    root.position.set(0,WALL.centerY,-WALL.distance);
    root.rotation.set(0,0,0);
    root.updateMatrixWorld(true);
  }
  world.onXRFrame(frame=>{
    const ref=world.xrReferenceSpace, current=world.xrSession;
    if(!ref || !current) return;
    if(current!==session) {
      detach(); session=current; reference=ref; root.visible=false;
      session.addEventListener('selectstart',onStart);
      session.addEventListener('selectend',onEnd);
      session.addEventListener('visibilitychange',onVisibility);
      session.addEventListener('end',onSessionEnd);
      reference.addEventListener('reset',onReset);
    } else if(ref!==reference) {
      onReset(); // Never silently relocate on a tracking-space change.
      return;
    }
    if(blocked || session.visibilityState!=='visible') return;
    if(!placed) {placed=resetFromHead(frame);return;}
    if(!viewer(frame)) {cancel();return;}
    if(!drag) return;
    if(!Array.from(session.inputSources).includes(drag.source)) {cancel();return;}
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
  return root;
}
