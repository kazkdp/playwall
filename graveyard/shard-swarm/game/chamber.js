import { DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { disposeGame } from '../kit.js';
import { applyPortalStencil, enforcePortalMaskMaterial } from './materials.js';
import { ceiling, floor, frame, rails, returnDoor, shutter } from './architecture.js';
import { R, DOOR, HEIGHT, ENTRY, MOUTHS, passage } from './layout.js';
import { routeBlocked } from './placement.js';

export function createChamber({group, world, space, head, width, height}) {
  // The locked stage owns every transform. In stage space the window is at
  // z=0 and the centre of the square is always (0, floorY, -ENTRY).
  group.updateWorldMatrix(true,false);
  const wallY=group.matrixWorld.elements[13];
  const root=new Group(), inside=new Group(), junction=new Group(), rear=new Group();
  root.position.set(0,-wallY,-ENTRY);
  root.updateMatrix();
  const toPad=root.matrix.clone().invert();
  group.add(root);
  root.add(inside,rear);
  inside.add(junction);
  const leds=floor(junction);
  ceiling(junction);
  const track=passage(), motion=track.s;
  const gates=[], sockets=[], indicators=[];
  for(const def of MOUTHS){
    if(def.kind==='exit'){
      returnDoor(rear,junction,def.color);
      continue;
    }
    const socket=new Group();
    socket.rotation.y=def.yaw;
    socket.position.set(-R*Math.sin(def.yaw),HEIGHT/2,-R*Math.cos(def.yaw));
    inside.add(socket);
    const trim=new Group();
    trim.position.copy(socket.position);
    trim.quaternion.copy(socket.quaternion);
    junction.add(trim);
    frame(trim,R,def.color);
    indicators.push(rails(trim,def.color));
    const lane=def.kind==='tunnel';
    if(!lane || sockets.length) gates.push(shutter(trim,def.color,lane));
    if(lane) {
      // The player's charge, shots and debris can cross the glass. Keeping
      // them out of the window stencil preserves the powers in passthrough.
      const content=new Group(), free=new Group();
      free.position.copy(socket.position);
      free.quaternion.copy(socket.quaternion);
      root.add(free);
      socket.add(content);
      sockets.push({socket,def,content,free});
    }
  }
  const mask=enforcePortalMaskMaterial(new MeshBasicMaterial({side:DoubleSide}));
  function windowAt(w,h,y){
    const mesh=new Mesh(new PlaneGeometry(w,h),mask);
    mesh.renderOrder=-90;
    mesh.position.set(0,y,ENTRY);
    root.add(mesh);
    return mesh;
  }
  const aperture=windowAt(width,height,wallY);
  aperture.name='Shard Swarm PlayWall';
  // A raised or small PlayWall must still reveal the floor at close range.
  // Extend ONLY the doorway down to the floor after the first kill.
  const sill=Math.max(.001,wallY-height/2+.002);
  const opening=windowAt(Math.min(width,DOOR),sill,sill/2);
  const materials=new Set();
  let clipped;
  function clip(value) {
    // The host takes over material stencils for its normal launch/collapse.
    // Restore our bit once it hands the stage back, even on an unchanged pose.
    const unfolding=mask.userData.pwClip===true;
    aperture.visible=value && !unfolding;
    opening.visible=aperture.visible && junction.visible;
    if(unfolding){
      // The host writes its own reference during the unfold. Comparing
      // only our high bit here would also admit untouched background.
      if(clipped!==undefined) for(const m of materials) m.stencilFuncMask=0xff;
      clipped=undefined;
      return;
    }
    if(clipped===value && (!value || mask.stencilWrite)) return;
    clipped=value;
    enforcePortalMaskMaterial(mask);
    for(const m of materials) {
      if(value) applyPortalStencil(m);
      else m.stencilWrite=false;
    }
  }
  function mounted(){
    inside.traverse(o=>{ if(o.material) materials.add(o.material); });
    rear.visible=junction.visible=false;
    for(let i=1;i<sockets.length;i++) sockets[i].socket.visible=sockets[i].free.visible=false;
    clip(true);
  }

  const eye=new Vector3(), toStage=new Matrix4();
  const pose={phase:'wall',open:0,active:true,blocked:false,warning:0,unlocked:false,wall:true};
  let scanIn=0;
  function update(dt,t) {
    group.updateWorldMatrix(true,false);
    toStage.copy(group.matrixWorld).invert();
    if(head) head.getWorldPosition(eye).applyMatrix4(toStage).applyMatrix4(toPad);
    const valid=head && Number.isFinite(eye.x+eye.y+eye.z) && eye.y>.55 && eye.y<2.4;
    if((scanIn-=dt)<=0){
      scanIn=.5;
      try { pose.blocked=routeBlocked(world,root,space); }
      catch { pose.blocked=true; }
    }
    const reveal=pose.unlocked && !pose.blocked;
    const outside=eye.z>=ENTRY;
    if(valid && reveal) track.step(eye.x,eye.z,dt);
    else track.interrupt();

    pose.wall=!reveal;
    pose.phase=!valid ? 'clear' : reveal ? motion.phase : outside ? 'wall' : 'clear';
    pose.open=motion.open;
    pose.active=pose.phase==='wall' || (reveal && motion.fighting);
    pose.warning=motion.warning;
    // If a user leaves the route, expose passthrough. Re-enter across
    // the same threshold; never recalculate its location from the viewer.
    root.visible=!!valid;
    inside.visible=pose.phase!=='clear';
    sockets[0].free.visible=inside.visible;
    junction.visible=reveal;
    const atDoor=reveal && eye.z<ENTRY+.095 && Math.abs(eye.x)<DOOR/2;
    rear.visible=atDoor || (reveal && !outside);
    clip(!atDoor);
    for(const move of gates) move(motion.open);
    for(let i=1;i<sockets.length;i++)
      sockets[i].socket.visible=sockets[i].free.visible=inside.visible && reveal && motion.open>.001;
    leds.clock.value=t;
    leds.danger.value=pose.warning;
    leds.retreat.value=motion.open>0 && motion.entered ? 1 : 0;
    for(let i=0;i<indicators.length;i++) indicators[i](pose.warning,leds.signal.value[i],t);
    leds.solid.value=motion.phase==='centre' ? Math.min(1,leds.solid.value+dt*3) : 0;
    return pose;
  }
  function dispose() {
    root.removeFromParent();
    disposeGame(root);
  }
  return {root,sockets,pose,leds,toPad,wallY,update,mounted,dispose,
    unfolding:()=>mask.userData.pwClip===true};
}
