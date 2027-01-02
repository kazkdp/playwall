import { Mesh } from 'three';
import { group,Clay } from './craft.js';
import { shape } from './berths.js';
import { film } from './film.js';
import { ease } from './layout.js';
import { fittings,keyhole,finish } from './shipyard.js';
import { lily } from './lily-harbour.js';
import { hive } from './hive-harbour.js';
import { hollow } from './hollow-harbour.js';
import { meadow } from './meadow-harbour.js';
import { grove } from './grove-harbour.js';
import { frost } from './frost-harbour.js';

// Same order as landscape.maps. Only the film lives across visits.
export const styles=[lily,hive,hollow,meadow,grove,frost];

function* grow(set,style,l,wallLeaf,u){
  const {root}=set;
  for(const part of ['ship','door','room','wall']){
    const g=new (style.model??Clay)();
    if(part==='ship'){
      yield* style.ship(g);
      yield* fittings(g,style.plank);
    }else if(part==='door'){
      yield* style.door(g);
      keyhole(g,style.lock);
      for(let i=0;i<g.parts.length;i++)g.parts[i]+=100;
    }else yield* style.dock(g,l,part==='wall'?wallLeaf:null);
    yield;
    const geometry=yield* g.pour();
    const mesh=set[part]=new Mesh(geometry,set.material??=finish(u,style));
    mesh.name=part==='wall'?'Wall dock':part==='room'?'Room dock':style.name+' '+part;
    root.add(mesh);
    yield;
  }
  set.ship.geometry.boundingSphere.center.set(0,.12,0);
}

function release(set){
  if(!set)return;
  set.job?.return();
  set.root.removeFromParent();
  for(const m of set.root.children)m.geometry.dispose();
  set.material?.dispose();
}

export function harbour(root,u){
  const stage=group(root);stage.name='Floating docks';
  const glow=film(stage);
  let current,next;
  function prepare(s,trip){
    const l={...s.layout,trip};
    l.dock=shape(l);
    // Lane flips only affect placement. Both pads are local to their
    // centre, and wallLeaf width, depth and corner radius never change.
    const map=trip%styles.length,set={root:group(stage),trip};
    set.root.visible=false;set.root.name=styles[map].name;
    set.job=grow(set,styles[map],l,s.wallLeaf,u);
    return set;
  }
  function update(s){
    const l=s.layout,f=s.ship;
    if(current?.trip!==l.trip){
      release(current);
      if(next?.trip!==l.trip){release(next);next=prepare(s,l.trip)}
      current=next;next=null;
      // Initial load and developer jumps can skip any number of steps.
      if(current.job){
        for(const step of current.job){} // finish an unprepared visit
        current.job=null;
      }
      current.root.visible=true;
    }
    if(s.phase==='crossing'){
      next??=prepare(s,l.trip+1);
      if(next.job?.next().done)next.job=null;
    }
    const {ship,room,wall,door,material}=current;
    const {call,wave,gang,fog}=material.uniforms;
    room.position.set(l.x,l.y,l.sill-l.roomLength*.5);
    room.scale.setScalar(s.fold);room.visible=s.fold>0;
    wall.position.set(l.x+l.sign*(s.wallLeaf.lo+s.wallLeaf.hi)/2,l.y+.0003,l.depth-l.sill/2);
    // Fold away the empty wall dock before the crossing changes.
    const leave=s.phase==='close'?ease(s.reveal*6):s.phase==='next'?0:1;
    wall.scale.setScalar(leave);wall.visible=leave>0;
    ship.visible=f.scale>.001;
    ship.position.copy(f.p);ship.rotation.set(0,f.yaw,f.bank,'YXZ');ship.scale.setScalar(f.scale);
    gang.value.set(f.side,(f.length-.112)*f.plank,.13*(1-f.plank));
    ship.geometry.boundingSphere.radius=Math.max(.44,f.length*f.plank+.16);
    fog.value=ease(1-f.time/1.33)+ease((f.leaving-2.35)/1.1);
    door.position.set(l.x,l.y,l.depth-.032);
    door.visible=s.phase!=='enter'&&s.phase!=='close'&&s.phase!=='next'&&(s.phase!=='open'||s.elapsed<.46);
    call.value=s.arrived/s.folk.length*(.94+.06*Math.sin(s.world.time*3));
    wave.value=s.phase==='open'?Math.min(.999,ease(s.elapsed/.46)):9;
    for(const m of current.root.children){
      const g=m.geometry,full=g.userData.full;
      if(!full)continue;
      // Leave a little hysteresis so a rocking head cannot toggle detail.
      const far=m.position.distanceToSquared(s.eye)>(g.drawRange.start?.85:.95)**2;
      g.setDrawRange(far?full:0,far?g.index.count-full:full);
    }
    glow(s);
  }
  update.dispose=()=>{
    release(current);release(next);current=next=null;
    stage.removeFromParent();
    for(const m of stage.children){m.geometry.dispose();m.material.dispose()}
  };
  return update;
}
