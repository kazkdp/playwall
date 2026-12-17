// The wall as an IWSDK system: the adult sets the wall up by direct manipulation.
// - Pinch any edge of the frame (IWSDK OneHandGrabbable) and drag to move it;
//   the wall keeps its angle while held, then turns once to face you on release.
// - Pinch a yellow corner and drag to resize; the opposite corner stays put.
// - Press the SET WALL button in the middle (IWSDK PokeInteractable) to lock.
//   Hold the small EDIT button above the wall's top-right corner for five
//   seconds to unlock. It is hidden while a game is on.
// - A line at the bottom tells the adult where the wall goes (Kas,
//   2026-12-07): near the room's edge so the whole room is in play, but not
//   on a real wall (children tap and slap it). When the SDK's room scan sees a
//   real wall less than 50 cm behind it, the line turns orange and says so
//   (play-space.js). It is advice only; Set Wall still works.
// The SDK owns grabbing and pressing; this system turns where the grabbed handle
// is into wall size and position, then puts every handle back in its place.
// Custom code kept on purpose: the native anchor adapter that saves and restores
// the locked wall, and hides it when tracking is lost (see docs/SDK.md).
import {
  createSystem, RayInteractable, PokeInteractable, OneHandGrabbable, Grabbed, Hovered, Pressed,
  CanvasTexture, BoxGeometry, PlaneGeometry, Mesh, MeshBasicMaterial, Group, Vector3, Quaternion, Color, SRGBColorSpace, Matrix4,
} from '@iwsdk/core';
import { readPlanes, wallGapBehind, TOO_CLOSE } from './play-space.js';
import { WallControl } from './wall-control.js';
import { Wall } from './wall-state.js';
import { clamp, resizeFromCorner, moveFrame, swingFrame, toLocal } from './placement-math.js';
import { readSaved, saveWall, usablePose, shouldFollow, reachable, wallLost, takeForgotten } from './wall-anchor.js';

const white = 0xffffff;
const yAxis = new Vector3(0,1,0);
const EDGE = .045, CORNER = .11, GAP = .16; // metres; edges stop short of corners
// A pencil, drawn for the Edit button instead of a word.
function pencil(ctx,w,h,ink) {
  const s=Math.min(w,h)*.62;
  ctx.save(); ctx.translate(w/2,h/2); ctx.rotate(-Math.PI/4);
  ctx.fillStyle=ink; ctx.beginPath(); ctx.roundRect(-s*.5,-s*.11,s*.78,s*.22,s*.05); ctx.fill();
  ctx.beginPath(); ctx.moveTo(s*.32,-s*.11); ctx.lineTo(s*.52,0); ctx.lineTo(s*.32,s*.11); ctx.closePath(); ctx.fill();
  ctx.restore();
}
const label = (width, height, text, background='#112d39', size=58, ink='#effbff') => {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = Math.round(512*height/width);
  const ctx = canvas.getContext('2d');
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(width,height), new MeshBasicMaterial({map,transparent:background===null}));
  let last;
  function update(value) {
    if (last === value) return;
    last = value;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if (background) { ctx.fillStyle = background; ctx.fillRect(0,0,canvas.width,canvas.height); }
    if (value === 'EDIT') pencil(ctx,canvas.width,canvas.height,ink);
    else {
      ctx.fillStyle = ink; ctx.font = `bold ${size}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(value,256,canvas.height/2+2,476);
    }
    map.needsUpdate = true;
  }
  update(text);
  return {mesh,update};
};
const box = (w,h,d,color) => new Mesh(new BoxGeometry(w,h,d),new MeshBasicMaterial({color}));
const finite = p => p && [p.x,p.y,p.z].every(Number.isFinite);

// Short, quiet click made in the browser; no audio files or network.
let audio;
function click(pitch=520) {
  try {
    audio ??= new AudioContext();
    const t=audio.currentTime, osc=audio.createOscillator(), gain=audio.createGain();
    osc.frequency.setValueAtTime(pitch,t); osc.frequency.exponentialRampToValueAtTime(pitch*.6,t+.06);
    gain.gain.setValueAtTime(.12,t); gain.gain.exponentialRampToValueAtTime(.001,t+.08);
    osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t+.09);
  } catch { /* Sound is optional feedback. */ }
}

export class WallSystem extends createSystem({
  controls: { required: [WallControl] },
}) {
  init() {
    const world = this.world;
    const queries = this.queries;
    const panel = new Group();
    const surface = box(1,1,1,0x244653);
    const caption = label(.9,.09,'PLACE YOUR WALL',null,40);
    const hint = label(.9,.07,'NEAR THE ROOM\'S EDGE · NOT ON A REAL WALL',null,30,'#cfe9f0');
    const warn = label(.9,.07,'TOO CLOSE TO THE REAL WALL · PULL IT OUT',null,30,'#ffb45c');
    panel.add(surface,caption.mesh,hint.mesh,warn.mesh);
    const toWall=new Matrix4(), wallM=new Matrix4(), one=new Vector3(1,1,1);
    let tooClose=false, scanT=0;
    // The panel entity publishes the wall's size and lock state for the play system.
    const wallEntity=world.createTransformEntity(panel,{persistent:true}).addComponent(Wall);

    const center = new Vector3(0,1.39,-.8);
    const forward = new Vector3(), viewer = new Vector3(), local = new Vector3();
    const quat = new Quaternion();
    let width=1.1,height=.66,yaw=0,locked=false,session=null,ref=null,placed=false;
    let unlockStart=null,active=false,drag=null,lockedAt=0,wasLocked=false;
    let anchor=null, pendingAnchor=null, restoreUntil=0, epoch=0, saveRequested=false, recovery=false;
    let lockStatus='SET FOR THIS SESSION';
    // Holding still: see shouldFollow. snapNext = take the anchor's pose on the
    // next good frame (after a reset or a tracking gap); gapAt = when the gap began.
    const follow={since:null}, seen={x:0,y:0,z:0,yaw:0}, heldPose={x:0,y:0,z:0,yaw:0};
    let snapNext=false, gapAt=null;
    const lost={since:null}; // see wallLost
    let storage;
    try { storage=window.localStorage; } catch {}
    const controls=[], handles=[], buttons=[];
    const byEntity=new Map();
    const actions={};

    // Frame edges and corners: SDK grab handles. Visual = hit volume.
    function handle(name,color,spec) {
      const mesh=box(1,1,1,color); mesh.name=name;
      const entity=world.createTransformEntity(mesh,{persistent:true})
        .addComponent(RayInteractable).addComponent(OneHandGrabbable,{translate:true,rotate:false})
        .addComponent(WallControl,{action:name,kind:'handle'});
      const result={title:name,mesh,entity,color,ready:false,on:true,...spec};
      controls.push(result); handles.push(result); byEntity.set(entity,result); return result;
    }
    const edges=[['top',0,1],['bottom',0,-1],['left',-1,0],['right',1,0]]
      .map(([side,ex,ey])=>handle('EDGE '+side.toUpperCase(),0x7ddcc8,{type:'edge',ex,ey}));
    const corners=[[-1,1],[1,1],[-1,-1],[1,-1]]
      .map(([sx,sy])=>handle(`CORNER ${sx<0?'LEFT':'RIGHT'} ${sy<0?'BOTTOM':'TOP'}`,0xffcb72,{type:'corner',sx,sy}));
    // Where a handle sits in wall-local space for the current size.
    function handleLocal(h,into) {
      return h.type==='edge' ? into.set(h.ex*width/2,h.ey*height/2,.03) : into.set(h.sx*width/2,h.sy*height/2,.04);
    }

    // Push buttons: a fixed, invisible press volume (the SDK target) with a
    // visible cap that sinks in while pressed, so the hit area never moves.
    function button(title,color,w,h,kind,action=()=>{},face=['#112d39','#effbff',58]) {
      const depth=.05;
      const volume=new Mesh(new BoxGeometry(w,h,depth),new MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
      volume.name=title;
      const base=box(w+.02,h+.02,.012,kind==='unlock'?0xcfc5b8:0x0d2129); base.position.z=-depth/2+.006;
      const cap=box(w,h,.03,color); cap.position.z=.0;
      const faceLabel=label(w-.014,h-.014,title,face[0],face[2],face[1]);
      cap.add(faceLabel.mesh); faceLabel.mesh.position.z=.0155;
      volume.add(base,cap);
      const entity=world.createTransformEntity(volume,{persistent:true})
        .addComponent(RayInteractable).addComponent(PokeInteractable).addComponent(WallControl,{action:title,kind});
      actions[title]=action;
      const result={title,mesh:volume,cap,entity,color,face:faceLabel,kind,wasPressed:false,push:0,on:true};
      controls.push(result); buttons.push(result); byEntity.set(entity,result); return result;
    }
    const lock=button('SET WALL',0xffcb72,.30,.14,'setup',()=>{
      if(!drag){locked=true;lockStatus='SET FOR THIS SESSION';saveRequested=true;click(660);}
    });
    if(import.meta.env.DEV)window.__setWall=()=>actions['SET WALL']?.(); // dev: press SET WALL
    // Edit: a small cream pencil button above the top-right corner (hold five seconds).
    const unlock=button('EDIT',0xf3ece2,.085,.085,'unlock',()=>{},['#f3ece2','#7d746a',150]);

    // A hidden wall control is not an SDK target at all: its Ray/Grab/Poke
    // components come off, so a hand reaching into a game near the wall's edge
    // can never grab or press an invisible wall handle (three.js raycasts
    // ignore visibility). The SDK releases a grab cleanly when they go.
    function interactive(c,on) {
      if(c.on===on)return;
      c.on=on;
      const e=c.entity, use=c.type?OneHandGrabbable:PokeInteractable;
      if(on){e.addComponent(RayInteractable);if(use===OneHandGrabbable)e.addComponent(use,{translate:true,rotate:false});else e.addComponent(use);}
      else{if(e.hasComponent(use))e.removeComponent(use);if(e.hasComponent(RayInteractable))e.removeComponent(RayInteractable);
        for(const tag of [Hovered,Pressed])if(e.hasComponent(tag))e.removeComponent(tag); // the SDK leaves these
        if(c.type)c.ready=false;}
    }
    function offset(x,y,z,into) { return into.set(x,y,z).applyAxisAngle(yAxis,yaw); }
    function place(control,x,y,z,show) {
      control.mesh.visible=show;
      control.mesh.position.copy(offset(x,y,z,local).add(center));
      control.mesh.rotation.set(0,yaw,0);
    }
    function layout() {
      panel.visible=active;
      panel.position.copy(center); panel.rotation.y=yaw;
      surface.scale.set(width,height,.035);
      // Once locked, the honeycomb shelf (PlaySystem) is the wall; the setup board hides.
      surface.visible=!locked;
      caption.mesh.position.set(0,height/2-.075,.019);
      if(locked&&!wasLocked)lockedAt=performance.now();
      wasLocked=locked;
      caption.update(locked ? lockStatus : recovery?'PLACE WALL AGAIN':'TOP MOVES · SIDES TURN');
      // Once locked, the status shows briefly, then the honeycomb has the wall to itself.
      caption.mesh.visible=!locked||performance.now()-lockedAt<2500;
      hint.mesh.position.set(0,-height/2+.065,.019); warn.mesh.position.copy(hint.mesh.position);
      hint.mesh.scale.setScalar(Math.min(1,(width-.12)/.9)); warn.mesh.scale.copy(hint.mesh.scale);
      hint.mesh.visible=!locked&&!tooClose; warn.mesh.visible=!locked&&tooClose;
      wallEntity.setValue(Wall,'width',width); wallEntity.setValue(Wall,'height',height);
      wallEntity.setValue(Wall,'locked',locked); wallEntity.setValue(Wall,'active',active);
      const showSetup=active&&!locked;
      for(const h of handles) {
        if(drag?.handle===h){h.mesh.visible=showSetup;continue;} // the SDK owns a held handle
        handleLocal(h,local); place(h,local.x,local.y,local.z,showSetup);
        if(h.type==='edge') h.mesh.scale.set(h.ex?EDGE:Math.max(.05,width-GAP),h.ey?EDGE:Math.max(.05,height-GAP),.05);
        else h.mesh.scale.set(CORNER,CORNER,.06);
      }
      place(lock,0,-.02,.045,showSetup);
      for(const h of handles)interactive(h,showSetup);
      interactive(lock,showSetup);
      // Edit sits just above the wall's top-right corner: easy for an adult, out of a child's way.
      place(unlock,width/2-.05,height/2+.07,.045,active&&locked&&!wallEntity.getValue(Wall,'playing'));
      interactive(unlock,unlock.mesh.visible);
    }
    function clearInput() {
      unlockStart=null; drag=null;
      for(const h of handles)h.ready=false;
      for(const c of buttons)c.wasPressed=true;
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
    // The room's coordinates were reset (recentre, or the Quest re-found the
    // room). With an anchor the wall takes the anchor's pose on the next frame.
    // Without one, move the wall by the reset's own transform (the new origin
    // in the old coordinates) so it stays on the same spot in the room; if the
    // browser gives none, ask the adult to place it again. (It used to hide the
    // wall for the rest of the session, which looked like the wall vanishing.)
    const resetM=new Matrix4(), wallPoseM=new Matrix4();
    function onReset(event) {
      const t=event?.transform;
      if(anchor) snapNext=true;
      else if(placed&&t?.matrix) {
        quat.setFromAxisAngle(yAxis,yaw);
        wallPoseM.compose(center,quat,one);
        resetM.fromArray(t.matrix).invert().multiply(wallPoseM);
        center.setFromMatrixPosition(resetM);
        forward.set(0,0,-1).transformDirection(resetM);
        if(Math.hypot(forward.x,forward.z)>.001)yaw=Math.atan2(-forward.x,-forward.z);
      } else if(locked) { cancelAnchor(); locked=false; recovery=true; }
      clearInput();layout();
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
    // Read the anchor's pose into `seen`; false if it isn't tracked right now.
    function anchorSeen(frame,value=anchor) {
      let pose; try {pose=frame.getPose(value.anchorSpace,ref);}catch{}
      if(!usablePose(pose))return false;
      const {position,orientation}=pose.transform;
      forward.set(0,0,-1).applyQuaternion(quat.set(orientation.x,orientation.y,orientation.z,orientation.w));
      seen.x=position.x;seen.y=position.y;seen.z=position.z;
      seen.yaw=Math.hypot(forward.x,forward.z)>.001?Math.atan2(-forward.x,-forward.z):yaw;
      return true;
    }
    // Move the wall to the anchor's pose (only on restore, reset, a tracking
    // gap or a real re-localisation; never for a passing wobble).
    function takeSeen() { center.set(seen.x,seen.y,seen.z); yaw=seen.yaw; follow.since=null; }
    function anchoredPose(frame,value=anchor) {
      if(!anchorSeen(frame,value))return false;
      if(snapNext){takeSeen();snapNext=false;return true;}
      heldPose.x=center.x;heldPose.y=center.y;heldPose.z=center.z;heldPose.yaw=yaw;
      if(shouldFollow(heldPose,seen,performance.now(),follow))takeSeen();
      return true;
    }
    function end() {
      ref?.removeEventListener('reset',onReset);
      cancelAnchor();session=null;ref=null;placed=false;locked=false;recovery=false;snapNext=false;gapAt=null;
      active=false;clearInput();layout();
    }
    // Turn the held handle's position into wall position, yaw and size.
    function applyDrag() {
      const h=drag.handle, p=h.mesh.position;
      if(!finite(p))return;
      if(h.type==='edge'&&h.ex) {
        // a side edge swings the wall like a door round its other side edge
        const sw=swingFrame(p,drag.pivot,h.ex,drag.width,viewer);
        if(sw){yaw=sw.yaw;center.set(sw.x,drag.center.y,sw.z);}
      } else if(h.type==='edge') {
        // the top or bottom edge moves it
        const c=moveFrame(p,drag.local,drag.yaw);
        center.set(c.x,clamp(c.y,.48,2.5),c.z);
      } else {
        const d=toLocal({x:p.x-drag.center.x,y:p.y-drag.center.y,z:p.z-drag.center.z},drag.yaw);
        const r=resizeFromCorner({x:-h.sx*drag.width/2,y:-h.sy*drag.height/2},d,h.sx,h.sy);
        width=r.width; height=r.height;
        offset(r.centerX,r.centerY,0,local); center.copy(drag.center).add(local);
        center.y=clamp(center.y,.48,2.5);
      }
    }
    layout();
    const tint=new Color();
    this.tick = (frame,delta)=>{
      const current=world.xrSession, reference=world.xrReferenceSpace;
      if(!current||!reference)return;
      if(current!==session) {
        end(); session=current; ref=reference;
        ref.addEventListener('reset',onReset); current.addEventListener('end',()=>{if(session===current)end();},{once:true});
        // "Place the wall again" on the start page: delete the Quest's copy of the old spot.
        const forgotten=takeForgotten(storage);
        if(forgotten)discardSaved(current,forgotten);
        const saved=readSaved(storage);
        if(saved.kind==='saved'&&typeof current.restorePersistentAnchor==='function')void restore(saved);
        else if(saved.kind==='saved'||saved.kind==='invalid')recovery=true;
      } else if (reference!==ref) {
        ref.removeEventListener('reset',onReset);ref=reference;ref.addEventListener('reset',onReset);onReset();
      }
      let pose;
      try {pose=frame.getViewerPose(ref);} catch {pose=null;}
      // Hide only when the headset itself has lost tracking or the session is
      // hidden. 'visible-blurred' (a Quest system prompt, e.g. while switching
      // between controllers and hands) still shows the wall; input just pauses.
      if(!pose || pose.emulatedPosition || !finite(pose.transform.position) || current.visibilityState==='hidden') {
        gapAt??=performance.now();active=false;clearInput();layout();return;
      }
      // Back from a tracking gap of over a second (headset off, Quest menu):
      // the room coordinates may have shifted, so take the anchor's pose once.
      if(gapAt!==null){if(performance.now()-gapAt>1000)snapNext=true;gapAt=null;}
      const {position,orientation}=pose.transform;
      viewer.set(position.x,position.y,position.z);
      active=true;
      if(restoreUntil) {
        if(anchor&&anchorSeen(frame)) {
          // A saved wall from another room can come back somewhere unreachable:
          // then start setup fresh in front of the adult instead.
          if(!reachable(seen,viewer)){cancelAnchor();recovery=true;placed=false;}
          else {
            takeSeen();snapNext=false;restoreUntil=0;placed=true;locked=true;lockStatus='WALL SAVED';
            clearInput();layout();return;
          }
        }
        if(performance.now()<restoreUntil){active=false;layout();return;}
        cancelAnchor();recovery=true;
      }
      // An anchor that is not tracked for a moment (hands or a controller in
      // front of the cameras) leaves the wall where it is: no hiding, no flicker.
      if(locked&&anchor)anchoredPose(frame);
      // A set wall that ends up far away for a while comes back to be placed again.
      if(locked&&wallLost(center,viewer,performance.now(),lost)){cancelAnchor();locked=false;recovery=true;placed=false;lost.since=null;}
      else if(!locked)lost.since=null;
      if(locked&&pendingAnchor) {
        const {value,until}=pendingAnchor;
        // The new anchor was made where the wall stands: adopt it, don't move.
        if(anchorSeen(frame,value)){anchor=value;follow.since=null;pendingAnchor=null;void persistTrackedAnchor(value);}
        else if(performance.now()>=until){releaseAnchor(value);pendingAnchor=null;}
      }
      if(current.visibilityState==='visible-blurred'){clearInput();layout();return;}
      if(!placed) {
        quat.set(orientation.x,orientation.y,orientation.z,orientation.w);
        forward.set(0,0,-1).applyQuaternion(quat);forward.y=0;
        if(forward.lengthSq()<.01){active=false;layout();return;}
        forward.normalize();center.copy(viewer).addScaledVector(forward,.79);
        center.y=Math.max(.72,viewer.y-.24);yaw=Math.atan2(-forward.x,-forward.z);
        width=1.1;height=.66;locked=false;placed=true;layout();return;
      }
      const now=performance.now();
      // One handle at a time. A handle must be seen released once before it can
      // be grabbed, so nothing moves straight after setup opens.
      let held=null;
      for(const h of handles){
        const g=h.entity.hasComponent(Grabbed);
        if(!g)h.ready=true; else if(h.ready&&!locked&&!held&&(!drag||drag.handle===h))held=h;
      }
      if(held&&!drag) {
        drag={handle:held,local:handleLocal(held,new Vector3()).clone(),center:center.clone(),yaw,width,height};
        // a side edge turns the wall round the other side edge, which stays put
        if(held.type==='edge'&&held.ex)drag.pivot=offset(-held.ex*width/2,0,0,new Vector3()).add(center);
        click(380);
      }
      if(!held&&drag) {
        // The wall never turns by itself (Kas, 2026-12-15: it turned sideways
        // to face him when he stood to one side). It turns only while a side
        // edge is swung by hand (Kas 2026-12-17), always upright.
        drag=null;
      }
      if(drag)applyDrag();
      // Twice a second while setting up: is a real wall too close behind?
      if(!locked&&now-scanT>500) {
        scanT=now;
        quat.setFromAxisAngle(yAxis,yaw);
        toWall.copy(wallM.compose(center,quat,one)).invert();
        tooClose=wallGapBehind(readPlanes(world,toWall),width)<TOO_CLOSE;
      }
      for(const entity of queries.controls.entities) {
        const c=byEntity.get(entity); if(!c)continue;
        const kind=entity.getValue(WallControl,'kind');
        if(kind==='handle') {
          c.mesh.material.color.setHex(c.mesh.visible&&(entity.hasComponent(Hovered)||entity.hasComponent(Grabbed))?white:c.color);
          continue;
        }
        const down=entity.hasComponent(Pressed);
        const eligible=kind==='setup'&&!locked;
        if(eligible&&c.mesh.visible&&down&&!c.wasPressed&&!drag)actions[entity.getValue(WallControl,'action')]();
        c.wasPressed=down;
        // Cap sinks about 2 cm while pressed and springs back on release.
        c.push+=((down&&c.mesh.visible?1:0)-c.push)*Math.min(1,(delta||.016)*(down?28:14));
        c.cap.position.z=-.02*c.push;
        tint.setHex(c.color);
        if(c.mesh.visible&&entity.hasComponent(Hovered)) tint.lerp(new Color(white),.35);
        if(c.push>.05) tint.multiplyScalar(1-.25*c.push);
        c.cap.material.color.copy(tint);
      }
      if(saveRequested)void savePlacement(frame);
      if(locked&&unlock.mesh.visible&&unlock.entity.hasComponent(Pressed)) {
        unlockStart??=now;
        const left=Math.max(0,5-Math.floor((now-unlockStart)/1000));
        unlock.face.update(String(left));
        if(now-unlockStart>=5000){cancelAnchor();locked=false;recovery=false;unlockStart=null;click(520);}
      } else {unlockStart=null;unlock.face.update('EDIT');}
      layout();
    };

    // Development-only state probe for emulator checks; removed from production builds.
    if(import.meta.env.DEV){
      window.__unlockWall=()=>{cancelAnchor();locked=false;recovery=false;}; // dev: as holding EDIT
      window.__wallReset=t=>onReset({transform:t}); // dev: a reference-space reset
      window.__wallTargets=()=>controls.map(c=>[c.title,c.entity.hasComponent(RayInteractable),c.entity.hasComponent(OneHandGrabbable)||c.entity.hasComponent(PokeInteractable)]);
    }
    if(import.meta.env.DEV)window.__wallPreview=()=>({session:Boolean(session),placed,locked,width,height,yaw,dragging:Boolean(drag),lockStatus,
      center:center.toArray(),controls:Object.fromEntries(controls.map(c=>[c.title,{position:c.mesh.position.toArray(),visible:c.mesh.visible,push:c.push}]))});
  }

  update(delta) {
    const frame=this.xrFrame;
    if(frame)this.tick(frame,delta);
  }
}
