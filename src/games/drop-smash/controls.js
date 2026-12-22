import * as T from 'three';
import { Grabbed, OneHandGrabbable, GrabSystem } from '@iwsdk/core';
import { shelfY, stock, clamp, limits } from './layout.js';
import { matter, colors } from './dynamics.js';
import { pocket, pack } from './cargo.js';
import { startRoll } from './rolling.js';

const sides=['left','right'];
const vec=new T.Vector3(), pull=new T.Vector3(), worldQ=new T.Quaternion();
const active=h=>h && (h.start || h.active || h.shape?.pinch>.71 || h.shape?.curl>.73);

export function supplyRack(columns) {
  return stock.map((type,i)=>{
    const m=matter[type],[x,z]=columns[i%columns.length];
    const p=new T.Vector3(x,shelfY(Math.floor(i/columns.length))+m.half,z);
    const item={type,m,loadout:pocket(),color:m.color,p,home:p.clone(),q:new T.Quaternion(),scale:1,fill:type==='soda' ? .78:.53+.06*(i%4),
      dent:0,pressed:new T.Vector3(0,-1,0),tilt:new T.Vector3(),w:new T.Vector3(),
      load:.065,damage:0,squash:-.068*m.softness,cool:0};
    pack(item);
    return item;
  });
}

// Convert the release pose exactly once. Preserve lateral velocity, including
// zero, and the up/down stroke. Only bridge the real gap in front of the wall
// so that a gentle let-go can still drop over the lip. No lane or impact aim.
export function letGo(s,b,v) {
  const {L}=s, {p,m}=b;
  b.mode='free'; b.age=0; b.sleep=false; b.load=0; b.entering=true;
  p.applyMatrix4(L.toCourt);
  const gain=L.scale/L.size;
  b.v.copy(v).multiplyScalar(gain);
  const vy=clamp(b.v.y,-2.4,2.4);
  const time=Math.max(.14,(vy+Math.sqrt(vy*vy+19.62*Math.max(.04,p.y-L.top-m.r)))/9.81);
  const gap=Math.max(0,p.z+limits.near);
  const flick=clamp(-b.v.z*1.85,0,5.2);
  b.v.set(clamp(b.v.x*1.2,-3.2,3.2),vy,-(gap>0 ? (gap+.105)/time:0)-flick);
  b.w.set(b.v.z*2.6,v.x*1.4,clamp(v.x*3,-5,5));
  if(m.glass) startRoll(b,time);
  b.slosh.copy(b.v).multiplyScalar(-.72);
}

// SDK grab proxies stay separate from the constrained physical mechanisms.
// Pinch midpoint / palm fallback also serves short reaches and tracking
// sources lacking a rendered model. No ray cast into the real room.
function proxies(world,root,targets) {
  if (!world?.createTransformEntity) return null;
  const system=world.getSystem?.(GrabSystem);
  const g=new T.SphereGeometry(.044,8,6), m=new T.MeshBasicMaterial({visible:false});
  const list=targets.map(t=>{
    const o=new T.Mesh(g,m);
    o.position.set(0,-100,0);
    const entity=world.createTransformEntity(o).addComponent(OneHandGrabbable,{translate:true,rotate:true});
    return {entity,o,t};
  });
  return {
    sync(){
      root.updateWorldMatrix(true,false);
      root.getWorldQuaternion(worldQ).invert();
      for(const {t,o,entity} of list) {
        t.captured=entity.hasComponent(Grabbed);
        if (!t.captured) {
          o.position.copy(t.p).applyMatrix4(root.matrixWorld);
          if (t.item?.cool>0) o.position.y=-100;
          o.quaternion.copy(worldQ).invert();
        } else t.rotation.copy(worldQ).multiply(o.quaternion);
      }
    },
    release(t){
      const e=list.find(a=>a.t===t)?.entity;
      if(e?.hasComponent(Grabbed)) system?.forceRelease(e);
    },
    dispose(){
      for(const {entity} of list) {
        if(entity.hasComponent(Grabbed)) system?.forceRelease(entity);
        entity.dispose({disposeResources:false});
      }
      g.dispose(); m.dispose();
    },
  };
}

export function controls(s,root,world,eye=s.L.eye) {
  const rack=supplyRack(s.L.columns);
  const targets=[...Object.entries(s.L.handles).map(([key,p])=>({key,p:new T.Vector3(...p)})),
    ...rack.map(item=>({key:item.type,p:item.p,item}))];
  for (const t of targets) t.rotation=new T.Quaternion();
  const sdk=proxies(world,root,targets);
  const grips=new Map(), closed=new Set(), interrupted=new Set();
  const inverse=new T.Matrix4();
  const gaze=new T.Vector3(), reach=new T.Vector3(), hit=new T.Vector3();
  // A highlight on the fixture previews the same selection used on press.
  // It is never attached to the player, nor is a ray drawn into the room.
  const focus=sides.map(()=>{
    const ring=new T.Mesh(new T.TorusGeometry(.098,.006,6,32),
      new T.MeshBasicMaterial({color:0xffec85}));
    ring.name='Pickup highlight';
    ring.visible=false;
    root.add(ring);
    return ring;
  });
  function candidate(hand,point,id) {
    // PlaySystem supplies wall-local SDK pointing directions for controllers.
    // A reaching hand pinches along the line from the eye to the fingers.
    const controller=hand.dir && !hand.hand && !hand.shape;
    if(controller) reach.copy(hand.dir);
    else reach.subVectors(point,gaze);
    const from=controller ? point:gaze;
    const aiming=!closed.has(id) && reach.z<-.13 && reach.lengthSq()>.22**2;
    let best=Infinity, nearest;
    for(const t of targets) if(free(t)) {
      const dist=point.distanceTo(t.p);
      let score=Infinity;
      if(t.captured && dist<.19) score=dist-.076;
      else if(dist<.123 && (!closed.has(id)||dist<.078)) score=dist;
      else if(aiming && point.z>t.p.z) {
        const k=(t.p.z-from.z)/reach.z;
        if(k>(s.L.blocked ? 9:7)) continue;
        const error=hit.copy(reach).multiplyScalar(k).add(from).distanceTo(t.p);
        if(error<(t.item ? .091:.116)) score=.15+error;
      }
      if(score<best){best=score;nearest=t;}
    }
    return nearest;
  }
  // A slow release inside a socket loads it. The same socket can be
  // selected from a distance with a steady reach. A throw always wins.
  function loadTarget(hand,point,velocity) {
    if(velocity.lengthSq()>1.15**2 || s.rack.opening>.02) return null;
    const controller=hand.dir && !hand.hand && !hand.shape;
    if(controller) reach.copy(hand.dir);
    else reach.subVectors(point,gaze);
    const from=controller?point:gaze;
    for(const slot of s.L.slots) {
      const y=slot.y+.115;
      if(Math.abs(point.x-slot.x)<slot.half && Math.abs(point.y-y)<.174 &&
         Math.abs(point.z-slot.z)<.19) return slot;
      if(reach.z>=-.13 || point.z<slot.z+.19) continue;
      const k=(slot.z-from.z)/reach.z;
      if(k>7)continue;
      hit.copy(reach).multiplyScalar(k).add(from);
      if(Math.abs(hit.x-slot.x)<slot.half && Math.abs(hit.y-y)<.15) return slot;
    }
    return null;
  }
  const rinseSource=new T.Vector3(0,s.L.top,-1.38);
  let draw=0;
  function acquire(id,t,hand,point) {
    let b;
    if(t.item) {
      const item=t.item;
      b=s.spawn(item.type,'held',...item.p.toArray(),item.color);
      if (!b) return;
      b.fill=item.fill;
      item.cool=.82; item.scale=0;
      if (['paint','dye','flask','bottle'].includes(item.type)) {
        item.level=undefined;
        item.color=colors[(++draw*4)%colors.length];
        item.fill=.44+.078*(draw%5);
      }

    } else if(t.key==='slow') s.slow=!s.slow;
    else if(t.key==='rinse' && s.wash<0) {
      s.wash=0; s.stats.washed++;
      s.play('wash',rinseSource,.56);
    }
    else if(t.key==='gate' || t.key==='tip') s.fire(t.key==='gate');
    else if(t.key==='lift') s.liftTarget=s.liftTarget>.5?0:1;
    grips.set(id,{t,b,last:point.clone(),base:point.clone(),velocity:new T.Vector3(),lost:0,
      offset:b?b.p.clone().sub(point):null,initial:s.lift});
    if(t.key!=='rinse') s.play(b?'pick':'click',t.p,.38,false,0,true);
    hand.buzz?.(.22,23);
  }
  function release(id,g,lost) {
    const {b,t}=g;
    if (lost) interrupted.add(id);
    if (b) {
      if(lost) b.mode='idle'; // retire in place, never launch on pose loss
      else if(!g.socket || !s.fill(b,g.socket.side)) letGo(s,b,g.velocity);
    }
    sdk?.release(t);
    grips.delete(id);
  }
  function free(t) {
    for(const g of grips.values()) if(g.t===t) return false;
    return !t.item || t.item.cool<=0;
  }

  function update(dt,hands) {
    for(const a of rack) if(a.cool>0) {
      a.cool=Math.max(0,a.cool-dt);
      const u=clamp(1-a.cool/.36);
      a.scale=1-(1-u)**3;
      // Rise out of the socket and settle with the foot on the felt.
      a.p.y=a.home.y-(1-a.scale)*a.m.half+.019*Math.sin(u*Math.PI);
    }
    sdk?.sync();
    inverse.copy(root.matrix).invert();
    gaze.copy(eye).applyMatrix4(inverse);
    for(const id of sides) {
      const ring=focus[id==='left'?0:1];
      ring.visible=false;
      const hand=hands.find(h=>h.id===id);
      let g=grips.get(id);
      if(!hand) {
        if(g && (g.lost+=dt)>.135) release(id,g,true);
        closed.delete(id);
        continue;
      }
      const pose=hand.shape ? (hand.shape.curl>.73 && hand.shape.pinch<.68?hand.shape.palm:hand.shape.tip) : hand;
      const point=vec.copy(pose).applyMatrix4(inverse);
      if(!Number.isFinite(point.lengthSq())) { if(g) release(id,g,true); continue; }
      const pressed=active(hand) && !hand.end;
      if (interrupted.has(id)) {
        if(pressed && !hand.start) continue;
        interrupted.delete(id);
      }
      if(!g) {
        const t=candidate(hand,point,id);
        if(t && (pressed || t.captured)) {
          acquire(id,t,hand,point);
          g=grips.get(id);
        } else if(t) {
          ring.visible=true;
          ring.position.copy(t.p);
          ring.position.z+=t.item ? .081:.047;
          ring.scale.setScalar(t.item ? .9:.69);
        }
      }
      if(pressed) closed.add(id); else closed.delete(id);
      if(!g) continue;
      if(g.lost) { g.last.copy(point); g.velocity.setScalar(0); g.lost=0; }
      if(g.last.distanceTo(point)>.41) { release(id,g,true); continue; }
      const {t,b}=g;
      const releasing=!pressed && (!t.captured || hand.end);
      const dx=point.x-g.base.x,dy=point.y-g.base.y,dz=point.z-g.base.z;
      if(b) {
        // Include the last stroke. Some runtimes repeat the previous pose
        // with the select-end event. Keep its momentum in that case.
        pull.copy(point).sub(g.last).divideScalar(Math.max(.008,dt)).clampLength(0,2.8);
        if(!releasing || pull.lengthSq()>.05**2) g.velocity.lerp(pull,releasing?.55:.39);
        if(!releasing) g.offset.multiplyScalar(Math.exp(-dt*12));
        b.p.copy(point).add(g.offset);
        g.socket=loadTarget(hand,point,g.velocity);
      }
      if(releasing) { release(id,g,false); continue; }
      if(b) {
        if (t.captured) b.q.copy(t.rotation);
        else b.q.setFromEuler(new T.Euler(-dz*2,dx*2,-dx));
        b.slosh.addScaledVector(g.velocity,dt*-4);
        if(g.socket) {
          ring.visible=true; ring.scale.setScalar(1.42);
          ring.position.set(g.socket.x,g.socket.y+.115,g.socket.z+.095);
        }
        b.load=.075;
        if((b.type==='water'||b.m.glass) && g.velocity.length()>1 && b.soundAt<s.clock) {
          const glass=b.m.glass;
          s.play(glass?.count ? glass.contents:b.type==='beads'?'beads':'slosh',b.p,.35,false,0,true);
          b.soundAt=s.clock+.26;
        }

      } else if(t.key==='lift' && Math.abs(dy)>.04) {
        s.liftTarget=clamp(g.initial+dy*4.7);
      }
      g.last.copy(point);
    }
  }
  return {rack,targets,grips,update,dispose(){ sdk?.dispose(); grips.clear(); }};
}

// Clear passthrough pixels at the depth of the SDK skin. Borrow its skeleton
// only while active. Never dispose the SDK's geometry or alter its materials.
export function handsInFront(world) {
  const skins=new Map();
  const mat=new T.MeshBasicMaterial({color:0,opacity:0,transparent:true,blending:T.NoBlending,depthWrite:false});
  function drop(id) { skins.get(id)?.copy.removeFromParent(); skins.delete(id); }
  return {
    update() {
      for(const id of sides) {
        const model=world?.input?.xr?.visualAdapters?.hand?.[id]?.visual?.model;
        let skin;
        model?.traverse(o=>{ if(!skin && o.isSkinnedMesh && o.renderOrder<998) skin=o; });
        if(skin!==skins.get(id)?.skin) {
          drop(id);
          if(!skin?.parent) continue;
          const copy=skin.clone();
          copy.material=mat; copy.renderOrder=998; copy.frustumCulled=false;
          skin.parent.add(copy); skins.set(id,{skin,copy});
        }
        if (skin) skins.get(id).copy.visible=skin.visible;
      }
    },
    dispose(){ for(const id of sides) drop(id); mat.dispose(); },
  };
}
