import * as T from 'three';
import { Grabbed, GrabSystem, OneHandGrabbable, PokeInteractable, Pressed } from '@iwsdk/core';
import { clamp, colors, stock } from './layout.js';
import { matter, rainbow } from './palette.js';
import { slosh } from './slosh.js';

const sides=['left','right'];
// Seconds the wash button is held before it answers.
export const dwell=.3;
function proxies(world,root,targets){
  if(!world?.createTransformEntity) return null;
  const system=world.getSystem?.(GrabSystem);
  const mat=new T.MeshBasicMaterial({visible:false});
  const facing=new T.Quaternion(),inv=new T.Quaternion(),point=new T.Vector3();
  for(const t of targets){
    const proxy=new T.Mesh(new T.SphereGeometry(t.radius,8,6),mat);
    proxy.position.y=-100;
    const e=world.createTransformEntity(proxy);
    if(t.item)e.addComponent(OneHandGrabbable,{translate:true,rotate:true});
    if(!t.item)e.addComponent(PokeInteractable);
    t.e=e;t.proxy=proxy;
  }
  function release(t){if(t.e.hasComponent(Grabbed))system?.forceRelease(t.e);}
  return {release,
    sync(){
      root.getWorldQuaternion(facing);inv.copy(facing).invert();
      for(const t of targets){
        const o=t.proxy;
        t.captured=t.e.hasComponent(Grabbed);
        t.poked=!t.item&&t.e.hasComponent(Pressed);
        point.copy(t.p).applyMatrix4(root.matrixWorld);
        if(!t.captured){
          o.position.copy(point);o.quaternion.copy(facing);
          if(t.item?.cool>0)o.position.y=-100;
        }else if(t.item)t.rotation.copy(inv).multiply(o.quaternion);
      }
    },
    dispose(){
      for(const t of targets){release(t);t.e.dispose({disposeResources:false});t.proxy.geometry.dispose();}
      mat.dispose();
    }};
}

export function controls(s,root,world,eye) {
  const {L}=s, inverse=L.dock.clone().invert(), hit=new T.Vector3(), dir=new T.Vector3();
  const rack=stock.map((type,i)=>{
    const m=matter[type],p=L.slots[i].clone();p.y+=(m.neck||type==='mug'||type==='eggs'?m.half:m.r)*L.size;
    return {type,m,p,color:type==='paint-bottle'?colors[1]:type==='jug'?0x35c9d6:type==='balloon'?colors[3]:type==='mug'?colors[4]:m.color,
      scale:1,fill:.78,q:new T.Quaternion(),cool:0};
  });
  const targets=Object.entries(L.handles).map(([key,p])=>({key,p,radius:L.pad}));
  for(const item of rack)targets.push({key:item.type,p:item.p,item,
    radius:Math.max(.048,item.m.r*L.size*.85)});
  for(const t of targets){t.rotation=new T.Quaternion();t.captured=false;t.held=0;t.done=false;}
  const sdk=proxies(world,root,targets),tip=new T.Vector3(),point=new T.Vector3(),stroke=new T.Vector3(),euler=new T.Euler();
  const grips=sides.map(id=>({id,t:null,b:null,lost:0,closed:false,interrupted:false,
    last:new T.Vector3(),base:new T.Vector3(),offset:new T.Vector3(),v:new T.Vector3(),
    ring:new T.Mesh(new T.TorusGeometry(.071,.004,6,24),new T.MeshBasicMaterial({color:0xffec85}))}));
  s.pressed={};
  for(const g of grips)root.add(g.ring);
  let hue=0;
  function candidate(h,g){
    const ray=h.dir&&!h.hand&&!h.shape;
    if(ray)dir.copy(h.dir);else dir.subVectors(point,eye);
    const from=ray?point:eye;
    let best=Infinity, selected=null;
    for(const t of targets){
      if(t.item?.cool>0||grips[0].t===t||grips[1].t===t)continue;
      const d=point.distanceTo(t.p);
      let score=Infinity;
      if(t.captured&&d<.19)score=d-.08;
      else if(d<(t.item?t.radius+.039:t.radius+.022))score=d;
      // Only a controller may work the button from a distance.
      else if((t.item||ray) && dir.z<-.09 && !g.closed && point.z>t.p.z && dir.lengthSq()>.042){
        const k=(t.p.z-from.z)/dir.z;
        if(k<8){
          const miss=hit.copy(dir).multiplyScalar(k).add(from).distanceTo(t.p);
          if(miss<t.radius+.019)score=.16+miss;
        }
      }
      if(score<best){best=score;selected=t;}
    }
    return selected;
  }
  function release(g,lost){
    const {t,b}=g;
    if(lost)g.interrupted=true;
    if(b){
      if(lost)s.retire(b);
      else{
        b.p.applyMatrix4(inverse);
        b.v.copy(g.v).divideScalar(L.size);
        b.w.set(clamp(b.v.z*2,-9,9),0,clamp(-b.v.x*2,-6,6));
        s.drop(b);
      }
    }
    sdk?.release(t);g.t=g.b=null;
  }
  function grab(g,t,h) {
    const a=t.item;
    if(a){
      const b=s.spawn(a.type,a.p.x,a.p.y,a.p.z,a.color);
      if(!b)return;
      b.mode='held';b.q.copy(a.q);b.fill=a.fill;
      g.b=b;g.offset.subVectors(a.p,point);
      a.cool=.6;a.scale=0;
      if(rainbow(a.type)&&a.type!=='jug')a.color=colors[hue++%colors.length];
    }else t.touch=true;
    g.t=t;g.last.copy(point);g.base.copy(point);g.v.setScalar(0);g.lost=0;
    h.buzz?.(.18,20);
  }
  const palm=new T.Vector3(),finger=new T.Vector3();
  const over=p=>Math.abs(p.x)<L.half+.1&&p.y>-.1&&p.y<.6&&p.z>-.2&&p.z<L.front+.2;
  function sweep(index,pose,end){
    if(!pose){s.hand(index,null);return;}
    palm.copy(pose).applyMatrix4(inverse);
    if(end)finger.copy(end).applyMatrix4(inverse);
    s.hand(index,over(palm)||end&&over(finger)?palm:null,end?finger:null);
  }
  function update(dt,hands){
    for(const a of rack)if(a.cool>0){
      a.cool=Math.max(0,a.cool-dt);a.scale=1-clamp(a.cool/.32)**3;
    }
    sdk?.sync();
    for(const t of targets)if(!t.item){
      t.touch=t.poked||t.captured;
    }
    for(let i=0;i<2;i++){
      const g=grips[i],ring=g.ring;ring.visible=false;
      let h;
      for(const a of hands)if(a.id===g.id)h=a;
      const open=h?.shape&&!g.t&&!h.active&&h.shape.curl<.64&&h.shape.pinch<.63;
      // Bare hands push with palm and fingertip, a controller with its tip.
      const tool=h&&!h.shape&&!g.t&&!h.active&&Number.isFinite(h.x+h.y+h.z);
      sweep(i,open?h.shape.palm:tool?tip.set(h.x,h.y,h.z):null,open?h.shape.tip:null);
      if(!h){
        if(g.t&&(g.lost+=dt)>.135)release(g,true);
        g.closed=false;continue;
      }
      const shape=h.shape;
      const pressed=!h.end&&(h.start||h.active||shape?.pinch>.71||shape?.curl>.73);
      point.copy(shape?(shape.curl>.73&&shape.pinch<.68?shape.palm:shape.tip):h);
      if(!Number.isFinite(point.lengthSq())){if(g.t)release(g,true);continue;}
      if(g.interrupted){if(pressed&&!h.start)continue;g.interrupted=false;}
      if(!g.t){
        const t=candidate(h,g);
        if(t&&(t.captured||pressed&&!g.closed))grab(g,t,h);
        else if(t){
          if(!t.item&&open&&point.distanceTo(t.p)<t.radius+.019)t.touch=true;
          ring.visible=true;ring.position.copy(t.p);ring.position.z+=t.radius;
          ring.scale.setScalar(t.radius/.062);
        }
      }
      g.closed=!!pressed;
      if(!g.t)continue;
      if(g.lost){g.last.copy(point);g.v.setScalar(0);g.lost=0;}
      if(g.last.distanceToSquared(point)>.43**2){release(g,true);continue;}
      const end=!pressed&&(!g.t.captured||h.end);
      if(g.b){
        stroke.subVectors(point,g.last).divideScalar(Math.max(dt,.008)).clampLength(0,3.4);
        if(!end||stroke.lengthSq()>.0025)g.v.lerp(stroke,end?.58:.43);
        // Sample the existing smoothed hand velocity without changing
        // the grip, throw calculation or input thresholds.
        if(g.b.liquid){
          g.b.incoming.copy(g.b.v);
          g.b.v.copy(g.v);
          slosh(g.b,Math.min(dt,1/30));
        }
        if(!end)g.offset.multiplyScalar(Math.exp(-dt*14));
        g.b.p.copy(point).add(g.offset);
        if(g.t.captured)g.b.q.copy(g.t.rotation);
        else g.b.q.setFromEuler(euler.set((g.base.z-point.z)*2,(point.x-g.base.x)*2,g.base.x-point.x));
      }else g.t.touch=true;
      if(end)release(g,false);
      else g.last.copy(point);
    }
    // The button has to be held for a moment, so brushing past does nothing.
    for(const t of targets)if(!t.item){
      t.held=t.touch?t.held+dt:Math.max(0,Math.min(t.held,dwell)-dt*2.4);
      if(!t.touch)t.done=false;
      else if(t.held>=dwell&&!t.done){t.done=true;s.wash();}
      s.pressed[t.key]=clamp(t.held/dwell);
    }
  }
  return {targets,rack,grips,update,dispose(){sdk?.dispose();}};
}

// Clear passthrough pixels at the depth of the SDK skin. Borrow its skeleton
// only while active. Never dispose the SDK's geometry or alter its materials.
export function handsInFront(world) {
  const skins=new Map();
  const mat=new T.MeshBasicMaterial({color:0,opacity:0,transparent:true,blending:T.NoBlending,depthWrite:false});
  let skin;
  function findSkin(o){if(!skin && o.isSkinnedMesh && o.renderOrder<998)skin=o;}
  function drop(id) { skins.get(id)?.copy.removeFromParent(); skins.delete(id); }
  return {
    update() {
      for(const id of sides) {
        const model=world?.input?.xr?.visualAdapters?.hand?.[id]?.visual?.model;
        skin=null;
        model?.traverse(findSkin);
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
