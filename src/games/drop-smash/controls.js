import * as T from 'three';
import { Grabbed, OneHandGrabbable, GrabSystem } from '@iwsdk/core';
import { columns, shelfY, stock, clamp, floorY } from './layout.js';
import { matter, colors } from './dynamics.js';
import { pocket, pack } from './cargo.js';
import { startRoll } from './rolling.js';

const sides=['left','right'];
const vec=new T.Vector3(), pull=new T.Vector3(), worldQ=new T.Quaternion();
const active=h=>h && (h.start || h.active || h.shape?.pinch>.71 || h.shape?.curl>.73);

export function supplyRack() {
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
  if (Math.abs(p.x-tray.x)<tray.half+.024 && -p.z<tray.pivot+.025 &&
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
  const stair=p.x>.012;
  const targetY=stair?s.L.top:floorY(s.L,s.lift);
  const vy=clamp(v.y*.34,-.43,.66);
  const time=Math.max(.18,(vy+Math.sqrt(vy*vy+19.62*Math.max(.08,p.y-targetY-m.r)))/9.81);
  b.flight=time;
  const intent=clamp(-v.z*.46);
  const d=stair ? .855+intent*.34:1.79+intent*.35;
  const x=stair?clamp(.36+p.x*.5+v.x*.046,.21,.76):clamp(-.24+p.x*.31+v.x*.056,-.64,-.19);
  b.v.set(clamp((x-p.x)/time,-1.7,1.7),vy,-clamp((d+p.z)/time,.65,4.85));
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

export function controls(s,root,world) {
  const rack=supplyRack();
  const targets=[...Object.entries(s.L.handles).map(([key,p])=>({key,p:new T.Vector3(...p)})),
    ...rack.map(item=>({key:item.type,p:item.p,item}))];
  for (const t of targets) t.rotation=new T.Quaternion();
  const sdk=proxies(world,root,targets);
  const grips=new Map(), closed=new Set(), interrupted=new Set();
  const inverse=new T.Matrix4();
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
    for(const id of sides) {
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
      if (!g && (pressed || targets.some(t=>t.captured && free(t)))) {
        let nearest, best=.124;
        for (const t of targets) if(free(t)) {
          let dist=point.distanceTo(t.p);
          // The back cradles will come the last few centimetres to a
          // reaching pinch. A nearer direct grab always wins.
          if(t.item && pressed && dist>.12 && dist<.36 && point.lengthSq()>.117) {
            const projected=pull.copy(point).setLength(t.p.length()).distanceTo(t.p);
            if(projected<.087 && point.length()<t.p.length()) dist=.084+.4*projected;
          }
          if(dist>(t.captured ? .19:.123)) continue;
          const score=dist-(t.captured ? .076:0);
          if(score<best && (t.captured || (pressed && (!closed.has(id)||dist<.078)))) {
            best=score; nearest=t;
          }
        }
        if(pressed) for (const b of s.pool) if(b.mode==='tray' && b.p.distanceTo(point)<best) {
          best=b.p.distanceTo(point); nearest={key:b.type,p:b.p,body:b};
        }
        if(nearest) acquire(id,nearest,hand,point);
        g=grips.get(id);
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
