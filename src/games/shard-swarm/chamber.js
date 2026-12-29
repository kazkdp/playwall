import { DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { disposeGame } from '../kit.js';
import { applyPortalStencil, enforcePortalMaskMaterial } from './materials.js';
import { ceiling, floor, frame, guide, rails, shutter } from './architecture.js';
import { R, DOOR, HEIGHT, ENTRY, MOUTHS, passage } from './layout.js';
import { routeBlocked } from './placement.js';

export function createChamber({group, room, world, head, width}) {
  room?.setPortal?.(false);
  const root=new Group(), inside=new Group(), preview=new Group(), threshold=new Group();
  group.add(root);
  root.add(inside,preview,threshold);
  const leds=floor(root);
  const showGuide=guide(preview);
  ceiling(inside);
  const track=passage(), motion=track.s;
  const gates=[], sockets=[], indicators=[];
  for(const def of MOUTHS){
    const socket=new Group();
    socket.rotation.y=def.yaw;
    socket.position.set(-R*Math.sin(def.yaw),HEIGHT/2,-R*Math.cos(def.yaw));
    if(def.kind==='exit'){
      threshold.add(socket);
      frame(socket,DOOR/2,def.color);
      const width=R-DOOR/2;
      // Actual void in the rear wall. No quad or captured camera texture in the opening.
      for(const side of [-1,1]){
        const panel=new Mesh(new PlaneGeometry(width,HEIGHT),new MeshBasicMaterial({color:0x112338}));
        panel.position.x=side*(R-width/2);
        socket.add(panel);
      }
      continue;
    }
    inside.add(socket);
    frame(socket,R,def.color);
    indicators.push(rails(socket,def.color));
    const lane=def.kind==='tunnel';
    if(!lane || sockets.length) gates.push(shutter(socket,def.color,lane));
    if(lane) sockets.push({socket,def,content:new Group()});
  }
  for(const lane of sockets) lane.socket.add(lane.content);
  const aperture=new Mesh(new PlaneGeometry(DOOR,HEIGHT),
    enforcePortalMaskMaterial(new MeshBasicMaterial({side:DoubleSide})));
  aperture.renderOrder=-90;
  aperture.position.set(0,HEIGHT/2,R);
  threshold.add(aperture);

  // From the room, the entire junction and all its branches share one mask.
  // Past the sill, ordinary depth occlusion handles every line of sight.
  const materials=new Set();
  let clipped;
  function clip(value) {
    if(value===clipped) return;
    clipped=value;
    aperture.visible=value;
    for(const m of materials) {
      if (value) applyPortalStencil(m);
      else m.stencilWrite=false;
    }
  }
  function mounted(){
    inside.traverse(o=>{ if(o.material) materials.add(o.material); });
    clip(true);
  }

  const eye=new Vector3(), look=new Vector3(), lastEye=new Vector3();
  const local=new Vector3(), toStage=new Matrix4(), toPad=new Matrix4();
  const pose = {phase:'place', open:0, active:false, blocked:false, warning:0};
  let placed=false, hold=0, seen=false, released=false, scanIn=0;
  let wasHeld=false;
  function reset() {
    placed=false; hold=0; released=false; scanIn=0;
    track.reset();
    pose.phase='place'; pose.active=false; pose.open=0; pose.warning=0;
    leds.solid.value=0;
    leds.signal.value.fill(0);
  }
  function blocked(){
    try { return routeBlocked(world,room,group,root,width); }
    catch { return true; } // a room entity disappeared during the scan
  }
  function update(dt,t,hands) {
    group.updateWorldMatrix(true,false);
    toStage.copy(group.matrixWorld).invert();
    if(head) {
      head.getWorldPosition(eye).applyMatrix4(toStage);
      look.set(0,0,-1).transformDirection(head.matrixWorld).transformDirection(toStage);
    }
    const y0=-group.matrixWorld.elements[13]; // local-floor, wall has yaw only
    const height=eye.y-y0;
    if(!head || !Number.isFinite(eye.x+eye.y+eye.z+look.z) || height<.55 || height>2.3) {
      reset(); root.visible=false; seen=false;
      return pose;
    }
    if(seen && lastEye.distanceToSquared(eye)>.35**2) reset();
    lastEye.copy(eye); seen=true;
    root.visible=true;
    leds.clock.value=t;
    const held=hands.some(h=>h.active || h.shape?.pinch>.8);
    if(!held) released=true;
    if(!placed) {
      const horiz=Math.hypot(look.x,look.z);
      if(!hold) {
        root.rotation.y=Math.atan2(-look.x,-look.z);
        root.position.set(eye.x-ENTRY*Math.sin(root.rotation.y),y0,eye.z-ENTRY*Math.cos(root.rotation.y));
        root.updateMatrix();
      }
      if((scanIn-=dt)<=0 || (held&&!wasHeld)) {
        pose.blocked=blocked();
        scanIn=.12;
      }
      if(!pose.blocked && released && held && horiz>.36) hold+=dt;
      else hold=0;
      showGuide(pose.blocked,Math.min(1,hold/.45),height);
      leds.preview.value=pose.blocked?1:0;
      leds.danger.value=0;
      leds.retreat.value=0;
      if(hold>=.45) {
        const p=local.copy(eye).applyMatrix4(toPad.copy(root.matrix).invert());
        if(Math.hypot(p.x,p.z-ENTRY)<.18 && !blocked()) {
          placed=true;
          scanIn=.6;
        }
        hold=0;
      }
    }
    wasHeld=held;
    if(placed){
      if((scanIn-=dt)<=0){
        scanIn=.65;
        if(blocked()) reset();
      }
      if(placed) {
        toPad.copy(root.matrix).invert();
        local.copy(eye).applyMatrix4(toPad);
        track.step(local.x,local.z,dt);
        // Tracking discontinuity, walking off the route, or leaving the
        // entrance area returns to placement with no artificial camera move.
        if(motion.phase==='clear' || local.z>ENTRY+.65) reset();
        else {
          pose.phase=motion.phase;
          pose.open=motion.open;
          pose.active=motion.fighting;
          pose.warning=motion.entered && local.z<.5 ? motion.warning : 0;
          const outside=local.z>R+.095;
          clip(outside);
          for(const move of gates) move(motion.open);
          for(let i=1;i<sockets.length;i++) sockets[i].content.visible=motion.open>.001;
          leds.preview.value=0;
          leds.danger.value=pose.warning;
          leds.retreat.value=motion.open>0 && motion.entered ? 1 : 0;
          for(let i=0;i<indicators.length;i++) indicators[i](pose.warning,leds.signal.value[i],t);
          leds.solid.value=motion.phase==='centre' ? Math.min(1,leds.solid.value+dt*3) : 0;
        }
      }
    }
    preview.visible=!placed;
    threshold.visible=inside.visible=placed;
    return pose;
  }
  function dispose() {
    root.removeFromParent();
    disposeGame(root);
  }
  return {root,sockets,pose,leds,toPad,update,mounted,dispose};
}
