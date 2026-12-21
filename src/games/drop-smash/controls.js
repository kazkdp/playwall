import * as T from 'three';
import { Grabbed, OneHandGrabbable, GrabSystem } from '@iwsdk/core';
import { shelfY, stock, clamp, floorY } from './layout.js';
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

// Assist only the safe direction. Above the tray a quiet release loads it.
// Left of the split, aim for the movable dais. Right, for the upper flight.
// Saturating response makes a small gesture enough even on a low release.
export function letGo(s,b,v) {
  const {p,m}=b, {tray}=s.L;
  b.age=0; b.sleep=false; b.load=0;
  if (Math.abs(p.x-tray.x)<tray.half+.024 && -p.z<tray.pivot+.025 && -p.z>tray.near-.115 &&
      p.y<tray.y+.23 && s.tip<.15 && s.pool.filter(a=>a.mode==='tray').length<5) {
    b.mode='tray';
    p.x=clamp(p.x,tray.x-tray.half+m.r,tray.x+tray.half-m.r);
    p.z=clamp(p.z,-tray.pivot+m.r,-tray.near-m.r);
    p.y=Math.max(p.y,tray.y+m.half);
    b.v.copy(v).clampLength(0,.16);
    return;
  }
  b.mode='free';
  b.release.copy(p);
  // Keep the true hand position for drawing. A distant or low release
  // gets the same short arc into the court as one beside the glass.
  p.x=clamp(p.x,-.65,.65);
  p.y=clamp(p.y,-.665,.12);
  p.z=clamp(p.z,-.64,-.27);
  const stair=p.x>.012;
  if(!stair) p.x=Math.min(-.48,p.x);
  const targetY=stair?s.L.top:floorY(s.L,s.lift);
  const vy=clamp(v.y*.34,-.43,.66);
  const time=Math.max(.18,(vy+Math.sqrt(vy*vy+19.62*Math.max(.08,p.y-targetY-m.r)))/9.81);
  b.launchY=p.y;
  b.flight=time;
  const intent=clamp(-v.z*.46);
  const d=stair ? .855+intent*.34:1.96+intent*.35;
  const x=stair?clamp(.36+p.x*.5+v.x*.046,.21,.76):clamp(-.49+p.x*.38+v.x*.056,-.93,-.53);
  b.v.set(clamp((x-p.x)/time,-1.7,1.7),vy,-clamp((d+p.z)/time,.65,stair ? 4.85:10.4));
  b.w.set(-4.6-intent*6,v.x*1.7,clamp(v.x*5,-4,4)+.79);
  if (stair && m.glass) startRoll(b,time);
  b.slosh.copy(b.v).multiplyScalar(-1.19);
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
  function candidate(hand,point,id,pressed) {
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
    if(pressed) for (const b of s.pool) if(b.mode==='tray') {
      const distance=b.p.distanceTo(point);
      if(distance<.124 && distance<best) {
        best=distance; nearest={key:b.type,p:b.p,body:b};
      }
    }
    return nearest;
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
    } else if(t.body) {
      b=t.body; b.mode='held'; b.v.setScalar(0); b.w.setScalar(0);
    } else if(t.key==='slow') s.slow=!s.slow;
    else if(t.key==='rinse' && s.wash<0) {
      s.wash=0; s.stats.washed++;
      s.play('wash',rinseSource,.56);
    }
    else if(t.key==='gate') s.gateInput(.34,true);
    else if(t.key==='tip') { s.tipTarget=1; s.tipping=.62; }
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
      else letGo(s,b,g.velocity);
    }
    if(t.key==='gate') s.gateInput(0,false);
    if(t.key==='tip') s.tipTarget=0;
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
        const t=candidate(hand,point,id,pressed);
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
      if(!pressed && (!t.captured || hand.end)) { release(id,g,false); continue; }
      const dx=point.x-g.base.x,dy=point.y-g.base.y,dz=point.z-g.base.z;
      if(b) {
        g.velocity.lerp(pull.copy(point).sub(g.last).divideScalar(Math.max(.008,dt)).clampLength(0,2.8),.39);
        b.p.copy(point).add(g.offset.multiplyScalar(Math.exp(-dt*12)));
        if (t.captured) b.q.copy(t.rotation);
        else b.q.setFromEuler(new T.Euler(-dz*2,dx*2,-dx));
        b.slosh.addScaledVector(g.velocity,dt*-4);
        b.load=.075;
        if((b.type==='water'||b.m.glass) && g.velocity.length()>1 && b.soundAt<s.clock) {
          const glass=b.m.glass;
          s.play(glass?.count ? glass.contents:b.type==='beads'?'beads':'slosh',b.p,.35,false,0,true);
          b.soundAt=s.clock+.26;
        }
      } else if(t.key==='gate') {
        s.gateInput(clamp(.34+Math.hypot(dz,dy,dx)*4.65),true);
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
