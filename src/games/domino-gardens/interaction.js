import { Vector3 } from 'three';
import { clamp } from './settings.js';

export function grip(id){
  return {id,held:null,closed:false,missing:0,
    ring:Array.from({length:12},()=>new Vector3()),times:new Float64Array(12),
    pos:new Vector3(),v:new Vector3(),index:0,count:0};
}

function motion(g,now){
  const last=(g.index+11)%12;
  g.v.set(0,0,0);
  let weight=0;
  for(let k=1;k<g.count;k++){
    const j=(last-k+12)%12,elapsed=now-g.times[j];
    if(elapsed>.125)break;
    if(elapsed<.02)continue;
    const a=g.ring[j],b=g.ring[last];
    g.v.x+=(b.x-a.x)/elapsed;g.v.y+=(b.y-a.y)/elapsed;g.v.z+=(b.z-a.z)/elapsed;
    weight++;
  }
  if(weight)g.v.multiplyScalar(1/weight);
  g.v.clampLength(0,2.9);
}

// PlaySystem's grip/select and curl readings share a single ownership latch.
// A missing hand never counts as an intentional release.
export function input(g,h,objects,time,dt,release,sound){
  const p=h?.shape?.palm??h;
  if(!p||!Number.isFinite(p.x+p.y+p.z)){
    g.missing+=dt;g.count=0;
    if(g.missing>.19){
      if(g.held){g.held.mode='return';g.held.age=0;g.held=null;}
      g.closed=false;
    }
    return;
  }
  const gap=g.missing;g.missing=0;
  g.pos.copy(p);
  const curl=h.shape?.curl??0;
  const closed=!!(h.active||h.start||curl>(g.closed?.38:.67)||(h.shape?.pinch??0)>(g.closed?.5:.78))&&!h.end;
  let nearest=null,dist=.135;
  if(!g.held){
    for(let i=0;i<objects.length;i++){
      const o=objects[i];
      if(o.mode!=='ready')continue;
      const d=o.p.distanceTo(g.pos);
      if(d<dist){nearest=o;dist=d;}
    }
    if(nearest){
      nearest.near=Math.max(nearest.near,1-dist/.135);
      if(closed&&(!g.closed||h.start)){
        g.held=nearest;g.count=0;nearest.mode='held';nearest.age=0;
        sound(nearest.ball?'chime':'pick',nearest.p);
        h.buzz?.(.23,26);
      }
    }
  }
  if(g.held){
    const item=g.held;
    if(g.count>0&&g.ring[(g.index+11)%12].distanceTo(g.pos)>.29)g.count=0;
    g.ring[g.index].copy(g.pos);g.times[g.index]=time;
    g.index=(g.index+1)%12;g.count=Math.min(12,g.count+1);
    item.p.lerp(g.pos,1-Math.exp(-dt*38));
    item.yaw=g.id==='left'?.29:-.29;
    if(!closed){
      if(gap>.065){item.mode='return';item.age=0;}
      else{motion(g,time);release(item,g.v);}
      g.held=null;
    }
  }
  g.closed=closed;
}

export function launch(o,velocity,floor){
  o.mode='flying';o.age=0;o.v.copy(velocity);
  o.v.y=clamp(o.v.y,-1.6,2.3);
  o.p.y=Math.max(o.p.y,floor+o.r);
  o.bounces=0;o.spin=0;
}

// Substeps keep bounces predictable on a long frame. Positions here are
// stage-local (including Y). The graph uses floor-relative Y.
export function fly(o,dt,room,contact,sound){
  const steps=Math.ceil(dt*100), d=dt/steps;
  const min=room.floor+o.r;
  for(let j=0;j<steps;j++){
    const a=o.previous.copy(o.p);
    o.v.y-=8.6*d;
    o.p.addScaledVector(o.v,d);
    o.spin+=d*(o.ball?o.v.length()/o.r:6.5);
    const p=o.p, r=o.r;
    if(p.x<room.x0+r||p.x>room.x1-r){o.v.x*=-.38;p.x=clamp(p.x,room.x0+r,room.x1-r);}
    if(p.z<room.z0+r||p.z>room.z1-r){o.v.z*=-.38;p.z=clamp(p.z,room.z0+r,room.z1-r);}
    if(p.y>room.floor+room.ceiling-r){p.y=room.floor+room.ceiling-r;o.v.y=-Math.abs(o.v.y)*.35;}
    for(const b of room.obstacles){
      if(p.y-room.floor-r>b.top||p.y-room.floor+r<b.bottom||p.x<b.x0-r||p.x>b.x1+r||p.z<b.z0-r||p.z>b.z1+r)continue;
      if(a.y-room.floor-r>=b.top){p.y=room.floor+b.top+r;o.v.y=Math.abs(o.v.y)*.27;}
      else {p.x=a.x;p.z=a.z;o.v.x*=-.4;o.v.z*=-.4;}
    }
    if(p.y<=min){
      p.y=min;
      if(o.v.y<-.45){sound(o.ball?'bounce':'land',p);o.bounces++;}
      o.v.y=o.v.y<-.45?-o.v.y*(o.ball?.32:.19):0;
      const friction=Math.exp(-d*3.8);
      o.v.x*=friction;o.v.z*=friction;
    }
    if(o.ball&&contact(a,p))return;
    if(!o.ball&&(o.bounces>=2||p.y<=min+.001&&Math.abs(o.v.y)<.32||o.age>1.35)){
      o.mode='landed';return;
    }
  }
}
