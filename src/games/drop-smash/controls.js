import * as T from 'three';
import { Grabbed, GrabSystem, OneHandGrabbable, PokeInteractable, Pressed } from '@iwsdk/core';
import { clamp, colors, stock } from './layout.js';
import { matter, palettes } from './palette.js';
import { slosh } from './slosh.js';

const sides=['left','right'], vertical=new T.Vector3(0,1,0), spot=new T.Vector3();
// Seconds the wash button is held before it answers.
export const dwell=.3;
// Left to right along the top shelf, and the empties behind everything.
const shades=[0xf22b35,0xff7a14,0xffcf12,0x25b84a,0x1c86ee];
const spareColors=[0xff5fa2,0x35c4f0,0x8a4df0,0xffcf12,0x18b7a0,0xf22b35,0xf4efe4,0x25b84a];
// How many things are taken from the rack before the golden bottle shows.
export const golden={first:7,least:11,spread:7};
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
    const m=matter[type],p=L.slots[i].clone();p.y+=(m.neck||type==='eggs'?m.half:m.r)*L.size;
    // The paint bottles make a row of colours, and each comes back the same.
    const n=stock.indexOf(type), own=type==='paint-bottle'?shades[i-n]:null;
    return {type,m,p,own,key:i>n?type+'-'+(i-n+1):type,color:own??(type==='balloon'?colors[3]:m.color),
      scale:1,fill:.78,q:new T.Quaternion(),cool:0};
  });
  // Empty bottles behind the stock. They are only looked at.
  const spares=L.spares.map((at,i)=>{
    const m=matter['paint-bottle'],p=at.clone();p.y+=m.half*L.size;
    return {type:'paint-bottle',m,p,color:spareColors[i*3%spareColors.length],scale:1,fill:0,empty:true,
      coat:i%3?null:s.film.coatOf(spareColors[(i*5+2)%spareColors.length],9),q:new T.Quaternion().setFromAxisAngle(vertical,i*2.4)};
  });
  const targets=Object.entries(L.handles).map(([key,p])=>({key,p,radius:L.pad}));
  for(const item of rack)targets.push({key:item.key,p:item.p,item,
    radius:Math.max(.048,item.m.r*L.size*.85)});
  for(const t of targets){t.rotation=new T.Quaternion();t.captured=false;t.held=0;t.done=false;}
  const sdk=proxies(world,root,targets),tip=new T.Vector3(),point=new T.Vector3(),stroke=new T.Vector3(),euler=new T.Euler();
  const span=new T.Vector3(),pose=new T.Quaternion(),turning=new T.Quaternion(),along=new T.Vector3();
  const grips=sides.map(id=>({id,t:null,b:null,lost:0,owns:false,at:new T.Vector3(),turn:new T.Quaternion(),closed:false,interrupted:false,
    last:new T.Vector3(),base:new T.Vector3(),offset:new T.Vector3(),v:new T.Vector3(),
    ring:new T.Mesh(new T.TorusGeometry(.071,.004,6,24),new T.MeshBasicMaterial({color:0xffec85}))}));
  // Both hands on one thing: the line between them when the second one took
  // hold, and how the thing was turned at that moment.
  const both={b:null,line:new T.Vector3(),q:new T.Quaternion(),offset:new T.Vector3()};
  s.pressed={};
  for(const g of grips)root.add(g.ring);
  let hue=0, taken=0, due=golden.first;
  // Every so often the middle one of the paint bottles is golden.
  const bottle=rack[2];
  function become(a,type){a.type=type;a.m=matter[type];a.color=type==='gold-bottle'?a.m.color:a.own;a.q.identity();}
  function shine(){
    become(bottle,'gold-bottle');bottle.cool=.6;bottle.scale=0;
    taken=0;due=golden.least+Math.floor(golden.spread*s.random());
    s.play('chime',spot.copy(bottle.p).applyMatrix4(inverse),.8);
  }
  function candidate(h,g){
    const ray=h.dir&&!h.hand&&!h.shape;
    if(ray)dir.copy(h.dir);else dir.subVectors(point,eye);
    const from=ray?point:eye;
    let best=Infinity, selected=null;
    for(const t of targets){
      if(t.item?.cool>0||!t.item&&(grips[0].t===t||grips[1].t===t))continue;
      const d=point.distanceTo(t.p);
      let score=Infinity;
      // The SDK has given this one to the other hand already.
      const taken=grips[0].t===t&&grips[0].owns||grips[1].t===t&&grips[1].owns;
      if(t.captured&&!taken&&d<.19)score=d-.08;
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
  // How the hand itself is turned: from the SDK when it holds the item, or
  // worked out from how far the hand has moved.
  const handPose=(g,at)=>g.owns&&g.t.captured?pose.copy(g.t.rotation)
    :pose.setFromEuler(euler.set((g.base.z-at.z)*2,(at.x-g.base.x)*2,g.base.x-at.x));
  const other=g=>grips[g===grips[0]?1:0];
  // The next hand on something that is already held, if it is close enough.
  function shared(g){
    const o=other(g), b=o.b;
    if(!b||g.t||both.b||b.mode!=='held')return null;
    // Distance to the middle line of the vessel, so either end will do.
    along.set(0,1,0).applyQuaternion(b.q);span.subVectors(point,b.p);
    const reach=b.m.neck?(b.m.half-b.m.r*.5)*L.size:0;
    span.addScaledVector(along,-clamp(span.dot(along),-reach,reach));
    const gap=span.length()-b.m.r*L.size;
    // Something else on the rack may be closer.
    for(const t of targets)if(t.item&&!(t.item.cool>0)&&point.distanceTo(t.p)-t.radius<gap)return null;
    return gap<.075?o:null;
  }
  function join(g,o,h){
    g.b=o.b;g.t=o.t;g.owns=false;g.lost=0;g.v.copy(o.v);
    g.last.copy(point);g.at.copy(point);
    both.b=g.b;both.q.copy(g.b.q);both.line.subVectors(grips[1].at,grips[0].at);
    both.offset.lerpVectors(g.at,o.at,.5).sub(g.b.p).negate();
    h.buzz?.(.18,20);
  }
  // One hand lets go and the other carries on from exactly where it is.
  function leave(g){
    const o=other(g), b=g.b;
    both.b=null;
    o.base.copy(o.at);o.offset.subVectors(b.p,o.at);
    if(g.owns){sdk?.release(g.t);g.t.captured=false;}
    o.turn.copy(handPose(o,o.at)).invert().multiply(b.q);
    g.t=g.b=null;g.owns=false;
  }
  function release(g,lost){
    const {t,b}=g;
    let gone=false;
    if(lost)g.interrupted=true;
    if(b&&both.b===b){leave(g);return;}
    if(b){
      if(lost){s.retire(b);gone=true;}
      else{
        b.p.applyMatrix4(inverse);
        b.v.copy(g.v).divideScalar(L.size);
        b.w.set(clamp(b.v.z*2,-9,9),0,clamp(-b.v.x*2,-6,6));
        gone=!s.drop(b);
      }
    }
    // Let go of somewhere in the room, it comes straight back.
    if(gone&&b.type==='gold-bottle')taken=due;
    if(g.owns)sdk?.release(t);
    g.t=g.b=null;g.owns=false;
  }
  function grab(g,t,h) {
    const a=t.item;
    if(a){
      const b=s.spawn(a.type,a.p.x,a.p.y,a.p.z,a.color);
      if(!b)return;
      b.mode='held';b.q.copy(a.q);b.fill=a.fill;
      g.b=b;g.offset.subVectors(a.p,point);
      a.cool=.6;a.scale=0;
      // The golden bottle is there once, then the paint is back.
      if(a.type==='gold-bottle')become(a,'paint-bottle');
      const list=a.own?null:palettes[a.type];
      if(list)a.color=list[hue++%list.length];
      if(++taken>=due&&a!==bottle&&!(bottle.cool>0)&&bottle.type==='paint-bottle')shine();
    }else t.touch=true;
    g.t=t;g.owns=other(g).t!==t;g.turn.identity();g.last.copy(point);g.at.copy(point);g.base.copy(point);g.v.setScalar(0);g.lost=0;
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
    if(bottle.type==='gold-bottle')bottle.q.multiply(turning.setFromAxisAngle(vertical,dt*.9));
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
        const o=shared(g), t=o?null:candidate(h,g);
        if(o){
          if(pressed&&!g.closed)join(g,o,h);
          else{ring.visible=true;ring.position.copy(point);ring.scale.setScalar(.8);}
        }else if(t&&(t.captured||pressed&&!g.closed))grab(g,t,h);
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
      g.at.copy(point);
      const end=!pressed&&(!(g.owns&&g.t.captured)||h.end);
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
        if(both.b===g.b){
          // Carried between two hands. The line from one to the other steers
          // it, like a tray, and both hands have to let go before it falls.
          const o=other(g);
          span.subVectors(grips[1].at,grips[0].at);along.copy(both.line);
          if(span.lengthSq()>.0016&&along.lengthSq()>.0016)
            turning.setFromUnitVectors(along.normalize(),span.normalize());
          else turning.identity();
          if(!end)both.offset.multiplyScalar(Math.exp(-dt*7));
          g.b.q.copy(turning).multiply(both.q);
          g.b.p.lerpVectors(g.at,o.at,.5).add(both.offset);
        }else{
          if(!end)g.offset.multiplyScalar(Math.exp(-dt*14));
          g.b.p.copy(point).add(g.offset);
          g.b.q.copy(handPose(g,point)).multiply(g.turn);
        }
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
  return {targets,rack,spares,grips,update,dispose(){sdk?.dispose();}};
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
