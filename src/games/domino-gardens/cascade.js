import { clamp, ballRadius } from './settings.js';

// Transform the swept centre into each upright's local frame, then clip the
// motion against its expanded slabs. First time of entry wins, not array order.
export function strike(tiles,a,b,r=ballRadius){
  let first=Infinity,hit=-1;
  for(let i=0;i<tiles.length;i++){
    const t=tiles[i],dx=a.x-t.x,dz=a.z-t.z;
    if(Math.min(a.y,b.y)>t.y+t.h+r||Math.max(a.y,b.y)<t.y-r||
       Math.abs(dx)>Math.abs(b.x-a.x)+r+t.w||Math.abs(dz)>Math.abs(b.z-a.z)+r+t.w)continue;
    const c=Math.cos(t.yaw),s=Math.sin(t.yaw);
    let lo=0,hi=1;
    for(let axis=0;axis<3;axis++){
      const x=axis===0?dx*c-dz*s:axis===1?a.y-t.y-t.h/2:dx*s+dz*c;
      const v=axis===0?(b.x-a.x)*c-(b.z-a.z)*s:axis===1?b.y-a.y:(b.x-a.x)*s+(b.z-a.z)*c;
      const h=(axis===0?t.w:axis===1?t.h:t.d)/2+r;
      if(Math.abs(v)<1e-8){if(Math.abs(x)>h){hi=-1;break;}continue;}
      const u=(-h-x)/v,w=(h-x)/v;
      lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));
      if(lo>hi)break;
    }
    if(lo<=hi&&lo<first){first=lo;hit=i;}
  }
  return hit<0?null:{id:hit,time:first};
}

function delay(a,b,edge){
  if(edge.delay)return edge.delay;
  const reach=Math.hypot(a.x-b.x,a.z-b.z)-(a.d+b.d)*.5;
  const angle=Math.asin(clamp(reach/a.h,.1,.97));
  return .144*Math.sqrt(angle/(Math.PI/2))+(a.rocker?.033:0);
}

// Shortest contact times, with a decrease-key heap. This runs once per strike.
// Multiple fronts may meet, but each tile can enter the motion list only once.
export function cascade(g,impacts,emit=()=>{}){
  const tiles=g.tiles,heap=[],order=[],active=[];
  function swap(i,j){
    const a=heap[i],b=heap[j];heap[i]=b;heap[j]=a;a.slot=j;b.slot=i;
  }
  function push(t,time,from){
    if(t.at<=time)return;
    t.at=time;t.from=from;
    if(t.slot===-1){t.slot=heap.length;heap.push(t);}
    let i=t.slot;
    while(i>0){
      const p=(i-1)>>1;
      if(heap[p].at<=time)break;
      swap(i,p);i=p;
    }
  }
  for(const t of tiles){t.at=Infinity;t.slot=-1;t.fell=false;t.settled=false;}
  for(const id of impacts)if(tiles[id])push(tiles[id],0,-1);
  while(heap.length){
    const t=heap[0];
    swap(0,heap.length-1);heap.pop();order.push(t);
    let i=0;
    while(i*2+1<heap.length){
      let k=i*2+1;
      if(k+1<heap.length&&heap[k+1].at<heap[k].at)k++;
      if(heap[k].at>=heap[i].at)break;
      swap(k,i);i=k;
    }
    for(const e of t.edges)push(tiles[e.to],t.at+delay(t,tiles[e.to],e),t.id);
  }
  let end=0,next=0,settled=0;
  for(const t of order){
    const prev=tiles[t.from];
    let target=null;
    for(const e of t.edges){
      const u=tiles[e.to];
      if(u.from===t.id && (!target||u.at<target.at))target=u;
    }
    const toward=target??prev;
    const sign=target?1:-1;
    const dot=toward?((toward.x-t.x)*Math.sin(t.yaw)+(toward.z-t.z)*Math.cos(t.yaw))*sign:1;
    t.sign=t.stack?((t.col+Math.floor(t.id/9))%3===0?-1:1):(dot>=0?1:-1);
    t.duration=t.stack?.31+Math.sqrt(2*t.y/7):.212;
    // Rest on the tile in front. Descending steps permit a steeper fall.
    t.angle=target&&!t.stack?clamp(Math.acos(clamp(t.d/t.unit))-
      Math.atan2(target.y-t.y,t.unit),.87,Math.PI/2):Math.PI/2;
    end=Math.max(end,t.at+t.duration,t.at+(t.bell?.62:0));
  }
  return {order,end,active,
    get settled(){return settled;},
    step(time,draw){
      while(next<order.length&&order[next].at<=time){
        const t=order[next++];t.fell=true;active.push(t);
        emit(t.bell?'bell':t.stack?'heavy':t.rocker?'lever':t.kind==='bridge'?'bridge':'click',t,t.id);
      }
      for(let i=active.length-1;i>=0;i--){
        const t=active[i],u=clamp((time-t.at)/t.duration);
        draw(t,u);
        if(u>=1){t.settled=true;settled++;active[i]=active[active.length-1];active.pop();}
      }
      return settled===tiles.length&&time>=end;
    }};
}

// Lower-edge pivot, followed by a damped rebound. Unsupported upper courses
// pitch and drop independently into a low debris pile rather than hovering.
export function fallPose(t,u,out){
  const f=clamp(u/.72), settle=clamp((u-.72)/.28);
  const angle=t.sign*(t.angle*f*f-.068*Math.sin(Math.PI*settle));
  const s=Math.sin(angle),c=Math.cos(angle), pivot=t.sign*t.d*.5;
  let forward=pivot*(1-c)+t.h*.5*s;
  let y=t.y+t.h*.5*c+pivot*s;
  let yaw=t.yaw;
  if(t.stack){
    const drop=clamp((u-.04)/.85),impact=clamp((u-.89)/.11);
    y-=t.y*drop*drop;
    y+=t.d*(.32*Math.sin(impact*Math.PI)+drop*drop*(t.row%3)*.28);
    forward+=t.sign*t.unit*drop*(.24+t.row*.34);
    yaw+=drop*((t.id%7)-3)*.14;
  }
  out.x=t.x+Math.sin(yaw)*forward;
  out.z=t.z+Math.cos(yaw)*forward;
  out.y=y;out.yaw=yaw;out.tilt=angle;
  return out;
}
