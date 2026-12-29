import { clamp, pitch, distance, LIMIT, paint, random } from './settings.js';
import { shape, sample } from './structures.js';

export function garden(){
  return {tiles:[],parts:[],plots:[],taps:[],paths:[],finish:0};
}

function joins(g,a,b,delay=0){
  g.tiles[a].edges.push({to:b,delay});
  g.tiles[b].edges.push({to:a,delay});
}

// A reversible graph needs only a flood and a reciprocity check, even for
// multiple simultaneous impacts. All piece IDs are dense within a round.
export function connected(g){
  const tiles=g.tiles, seen=new Uint8Array(tiles.length), todo=[0];
  if(!tiles.length)return false;
  seen[0]=1;
  for(let i=0;i<todo.length;i++){
    const t=tiles[todo[i]];
    for(const e of t.edges){
      if(!tiles[e.to]?.edges.some(b=>b.to===t.id)||!Number.isFinite(e.delay))return false;
      if(!seen[e.to]){seen[e.to]=1;todo.push(e.to);}
    }
  }
  return todo.length===tiles.length;
}

function corridor(g,room,plug,other,step,curve,elbow=null){
  const len=distance(plug,other), midX=(plug.x+other.x)/2,midZ=(plug.z+other.z)/2;
  if(len<step*1.6||len>step*(LIMIT.path-6))return null;
  const dx=(other.x-plug.x)/len,dz=(other.z-plug.z)/len;
  const bend=curve*Math.min(len*.29,.43);
  const raw=[];
  for(let i=0;i<=12;i++){
    const t=i/12,s=4*t*(1-t)*bend;
    if(elbow){
      const a=(1-t)**2,b=2*(1-t)*t;
      raw.push([a*plug.x+b*elbow.x+t*t*other.x,a*plug.z+b*elbow.z+t*t*other.z]);
      continue;
    }
    raw.push([midX+(t-.5)*len*dx-s*dz,midZ+(t-.5)*len*dz+s*dx]);
  }
  const line=sample(raw,step);
  if(line.length>LIMIT.path)return null;
  for(let i=1;i<line.length-1;i++){
    const [x,z]=line[i];
    if(!room.clear(x,z,.039))return null;
    if(i===line.length-2 && Math.hypot(other.x-x,other.z-z)<.5*other.unit+.225*step)return null;
    for(const p of g.plots){
      const destination=other.kind!=='root'&&other.owner===p.owner;
      if(!destination&&(x-p.x)**2+(z-p.z)**2<(p.r+.006)**2)return null;
      if(destination&&(x-p.x)**2+(z-p.z)**2<p.r*p.r){
        // A lead may approach sideways but never pass through a support,
        // including the low treads on the way up to a crossing.
        for(const b of p.low){
          const dx=x-b.x,dz=z-b.z;
          if(Math.abs(dx*b.cos-dz*b.sin)<b.w/2+.035&&Math.abs(dx*b.sin+dz*b.cos)<b.d/2+.035)return null;
        }
      }
    }
    // Check the actual near end of a port and every prior corridor.
    for(let j=0;j<g.tiles.length;j++){
      const t=g.tiles[j];
      if(t===other||t.y>.13||t.owner!==other.owner&&t.kind!=='root')continue;
      if((t.x-x)**2+(t.z-z)**2<(.54*step+.58*t.unit)**2)return null;
    }
  }
  return line;
}

function free(g,room,x,z,r,h){
  if(!room.clear(x,z,r,h)||h>room.eye.y-room.floor-.14)return false;
  if(h>.34 && (room.eye.x-x)**2+(room.eye.z-z)**2<(r+.16)**2)return false;
  for(const p of g.plots)if((x-p.x)**2+(z-p.z)**2<(r+p.r+.028)**2)return false;
  for(const t of g.paths)if((x-t.x)**2+(z-t.z)**2<(r+.055)**2)return false;
  return true;
}

// A blue seed near a long connector can straddle it. In bridge-local
// coordinates the old run must fit in the open arch (not just clear the
// centre point). A curved green spur links one foot to a splitter outside
// the span. The two decks share no trigger at their crossing.
function crossover(g,room,target,seed){
  if(g.paths.length<12)return null;
  const model=shape('bridge',seed,false,true);
  if(g.parts.length+model.parts.length>LIMIT.timber-10||
    g.tiles.length+model.tiles.length+LIMIT.path>LIMIT.tiles)return null;
  const sites=g.paths.filter(t=>distance(t,target)<.43).sort((a,b)=>distance(a,target)-distance(b,target));
  for(const site of sites.slice(0,8)){
    const unit=Math.max(.043,site.unit),r=model.radius*unit;
    if(!room.clear(site.x,site.z,r,model.maxY*unit)||
      distance(site,room.eye)<r+.15||g.plots.some(p=>distance(site,p)<p.r+r+.03))continue;
    const yaw=site.yaw+Math.PI*.5,dx=Math.sin(yaw),dz=Math.cos(yaw);
    let valid=true,tap=null;
    for(const t of g.paths){
      const dist=distance(site,t);
      if(dist>r+.08)continue;
      const along=Math.abs((t.x-site.x)*dx+(t.z-site.z)*dz);
      if(dist<.145&&(along>unit*1.3||t.h>.103||t.edges.length!==2)){valid=false;break;}
      if(along>unit*2&&dist<r+.045){valid=false;break;}
      if(dist>.23&&dist<.40&&t.edges.length===2&&(!tap||dist>distance(site,tap)))tap=t;
    }
    if(!valid||!tap)continue;
    const d=model.tiles[model.port].z*unit,step=Math.min(unit,tap.unit);
    const x=site.x,z=site.z;
    const plug={x:x+dx*d,z:z+dz*d};
    for(const extra of [.04,.11]){
      const elbow={x:tap.x+dx*(d+extra),z:tap.z+dz*(d+extra)};
      const path=corridor(g,room,plug,tap,step,0,elbow);
      if(!path)continue;
      // The lead may not cut through the approach piers or the first steps.
      const ok=path.slice(1).every(([a,b])=>
        Math.abs((a-x)*dz-(b-z)*dx)>unit*2||((a-x)*dx+(b-z)*dz)>d-.46*unit);
      if(ok)return {model,x,z,unit,r,yaw,step,path,tap:tap.id,crossing:site.id};
    }
  }
  return null;
}

// Gameplay advances this iterator within a small time slice while the seed
// settles. Pure checks can also drain it synchronously.
export function plan(...args){
  const job=search(...args);
  let result;
  do result=job.next();while(!result.done);
  return result.value;
}
export function* search(g,room,kind,target,seed){
  const rng=random(seed^0xa1e32b), tx=clamp(Number.isFinite(target.x)?target.x:0,room.x0,room.x1),
    tz=clamp(Number.isFinite(target.z)?target.z:.75,room.z0,room.z1);
  if(kind==='bridge'){
    const span=crossover(g,room,{x:tx,z:tz},seed);
    if(span)return span;
    yield;
  }
  const normal=shape(kind,seed);
  yield;
  const small=shape(kind,seed,true);
  const offset=rng()*6.28, options=[];
  const roomy=room.area>5;
  // Test around the throw first, then spiral out. The dimensions used to
  // validate a plot include the whole arch, steps, and the return channel.
  for(const scale of (roomy?[1.06,.88,.76,.6]:[.92,.79,.68,.55])){
    yield;
    const model=scale<.78?small:normal, unit=pitch*scale,r=unit*model.radius;
    const metal=g.parts.filter(v=>v.type==='brass').length+model.parts.filter(v=>v.type==='brass').length;
    if(g.tiles.length+model.tiles.length+LIMIT.path>LIMIT.tiles||
      g.parts.length+model.parts.length>LIMIT.timber-10||metal+45>LIMIT.metal)continue;
    const spanX=room.x1-room.x0-2*r,spanZ=room.z1-room.z0-2*r;
    if(spanX<0||spanZ<0)continue;
    const x=clamp(tx,room.x0+r,room.x1-r),z=clamp(tz,room.z0+r,room.z1-r);
    const h=model.maxY*unit;
    const add=(a,b)=>{
      if(!free(g,room,a,b,r,h))return;
      const near=Math.hypot(a-room.eye.x,b-room.eye.z);
      const score=Math.hypot(a-tx,b-tz)+(1.08-scale)*.64+(model.compact?.08:0)
        +Math.max(0,.41-near)*.7;
      options.push({x:a,z:b,r,unit,model,score});
    };
    add(x,z);
    for(let i=1;i<=132;i++){
      if(i%40===0)yield;
      const angle=offset+i*2.39996, d=.044*i**.79;
      add(x+Math.cos(angle)*d,z+Math.sin(angle)*d);
    }
    for(let i=1;i<=52;i++)add(room.x0+r+spanX*rng(),room.z0+r+spanZ*rng());
    for(const p of g.plots){
      const tap=g.tiles[p.port];
      for(let j=-2;j<=2;j++){
        const a=p.yaw+j*.59;
        add(tap.x+(r+.18)*Math.sin(a),tap.z+(r+.18)*Math.cos(a));
      }
    }
  }
  options.sort((a,b)=>a.score-b.score);
  let best=null,attempts=0;
  for(const q of options){
    if(best&&q.score>=best.score)break;
    if(!g.tiles.length){
      const face=Math.atan2(room.eye.x-q.x,room.eye.z-q.z);
      return {...q,yaw:face+(kind==='bridge'?1.25:0)+(rng()-.5)*.74};
    }
    const taps=g.taps.map(id=>g.tiles[id]).sort((a,b)=>((a.x-q.x)**2+(a.z-q.z)**2)-((b.x-q.x)**2+(b.z-q.z)**2));
    for(let i=0;i<Math.min(taps.length,9);i++){
      const tap=taps[i];
      if(tap.edges.length>=4)continue;
      const yaw=Math.atan2(tap.x-q.x,tap.z-q.z);
      const size=q.model.tiles[q.model.port].z*q.unit;
      const plug={x:q.x+size*Math.sin(yaw),z:q.z+size*Math.cos(yaw)};
      const step=Math.max(Math.min(q.unit,tap.unit),.78*Math.max(q.unit,tap.unit)), len=distance(plug,tap);
      if(best&&q.score+len*.17>=best.score)break;
      for(const bend of [ .32,-.32,0,1,-1 ]){
        if(++attempts>(best?50:260))return best;
        if(attempts%3===0)yield;
        const path=corridor(g,room,plug,tap,step,bend);
        if(!path)continue;
        // Compare the first two connector tiles in the structure's frame.
        // The underpass also forks at the bridge entrance.
        let clear=true;
        for(let k=1;k<Math.min(3,path.length-1);k++){
          const x=path[k][0]-q.x,z=path[k][1]-q.z;
          const ax=x*Math.cos(yaw)-z*Math.sin(yaw),az=x*Math.sin(yaw)+z*Math.cos(yaw);
          for(const t of q.model.tiles){
            if(t.id!==q.model.port&&t.y<2&&Math.hypot(ax-t.x*q.unit,az-t.z*q.unit)<.52*(q.unit+step))clear=false;
          }
        }
        if(!clear)continue;
        const score=q.score+len*.17+Math.abs(bend)*.012;
        if(!best||score<best.score)best={...q,yaw,path,tap:tap.id,step,score};
        break;
      }
    }
  }
  if(best||g.tiles.length)return best;
  // If even the compact footprint cannot fit, try a small grounded bloom
  // with the seed's colours. Keep the usual tile dimensions.
  const points=[[0,1],[0,0],[-1,-.25],[1,-.25],[0,-1]];
  const tiles=points.map(([x,z],id)=>({x,z,y:0,w:.78,h:1.82,d:.36,
    yaw:x?Math.PI/2:0,birth:id*.05,color:paint[kind],id,edges:[]}));
  for(const id of [0,2,3,4])joins({tiles},1,id);
  const model={tiles,parts:[],kind,radius:2,maxY:1.82,compact:true,port:0};
  for(let i=0;i<620;i++){
    if(i%40===0)yield;
    const x=i?room.x0+(room.x1-room.x0)*rng():tx;
    const z=i?room.z0+(room.z1-room.z0)*rng():tz;
    if(room.clear(x,z,.085,.09))return {x,z,r:.085,unit:.04,yaw:0,model};
  }
  return null;
}

function initMotion(t){
  t.at=Infinity;t.slot=-1;t.fell=false;t.settled=false;t.from=-1;t.sign=1;t.duration=0;t.angle=0;
}

export function plant(g,p,now){
  const {x,z,model,unit,yaw,path,step}=p, c=Math.cos(yaw),s=Math.sin(yaw);
  const base=g.tiles.length, owner=g.plots.length;
  function place(v){
    return {...v,x:x+(c*v.x+s*v.z)*unit,z:z+(c*v.z-s*v.x)*unit,y:v.y*unit,
      yaw:v.yaw+yaw,w:v.w*unit,h:v.h*unit,d:v.d*unit,unit,owner,
      birth:now+v.birth,kind:model.kind};
  }
  const port=base+model.port;
  for(const t of model.tiles){
    const v=place(t);
    // Store simulation fields before the strike so the heap doesn't change
    // the object layout of hundreds of settled tiles on the impact frame.
    initMotion(v);
    v.id=base+t.id;
    v.edges=t.edges.map(e=>({to:base+e.to,delay:e.delay}));
    if(t.supports)v.supports=t.supports.map(id=>base+id);
    g.tiles.push(v);
  }
  const low=[];
  for(const b of model.parts){
    const v=place(b);
    if(b.driver!==undefined){v.driver=b.driver+base;v.travel=b.travel*unit;}
    g.parts.push(v);
    if(v.y-v.h/2<.13)low.push({...v,cos:Math.cos(v.yaw),sin:Math.sin(v.yaw)});
  }
  const plot={x,z,owner,low,crossing:p.crossing,r:p.r,yaw,port,base,kind:model.kind,unit};
  g.taps.push(port); g.plots.push(plot);
  // Let an approaching line use an exposed edge on the far side, instead
  // of winding all the way round to a single entrance.
  for(let j=0;j<model.tiles.length;j++){
    const t=model.tiles[j];
    if(t.y||t.id===model.port||t.stack)continue;
    const outer=Math.hypot(t.x,t.z)>model.radius-2.4;
    if((outer&&t.edges.length===1)||(model.kind==='spiral'&&outer&&j%8===0))
      g.taps.push(base+j);
  }
  if(path){
    let prev=port;
    for(let i=1;i<path.length-1;i++){
      const [a,b]=path[i],id=g.tiles.length;
      const angle=Math.atan2(path[i+1][0]-path[i-1][0],path[i+1][1]-path[i-1][1]);
      const tile={x:a,z:b,y:0,w:.9*step,d:.36*step,h:1.86*step,unit:step,id,owner,edges:[],
        kind:'root',yaw:angle,birth:now+.23+i*.019,color:i%9<3?0x72c438:paint.root};
      initMotion(tile);g.tiles.push(tile);g.paths.push(tile);
      joins(g,prev,id);prev=id;
      if(i%4===2)g.taps.push(id);
    }
    joins(g,prev,p.tap);
    g.tiles[p.tap].rocker=g.tiles[port].rocker=true;
  }
  for(let i=base;i<g.tiles.length;i++)g.finish=Math.max(g.finish,g.tiles[i].birth+.22);
  return plot;
}

// Tight spaces can grow vertically on an existing foundation. A coloured
// finial inherits the exact contact face of the domino below it.
export function extend(g,room,kind,now){
  if(g.tiles.length>=LIMIT.tiles-3)return null;
  const t=g.tiles.find(b=>!b.y&&!b.stack&&!b.crown&&!b.rocker&&!b.bell&&
    (b.kind!=='bridge'||b.edges.length===1)&&b.kind!=='helix'&&room.clear(b.x,b.z,.04,b.h*4))
    ??g.tiles.find(b=>!b.crown&&!b.y&&!b.bell&&!b.stack&&room.clear(b.x,b.z,.035,b.h*4)
      &&!g.parts.some(v=>Math.abs(v.x-b.x)<.045&&Math.abs(v.z-b.z)<.045&&v.y>.03));
  if(!t)return null;
  t.crown=true;
  let prev=t;
  for(let i=1;i<=3;i++){
    const v={...t,id:g.tiles.length,kind,y:t.h*i,stack:true,row:i,col:0,edges:[],birth:now+.12*i,
      supports:[prev.id],color:paint[kind]};
    g.tiles.push(v);joins(g,prev.id,v.id,.05);prev=v;
  }
  g.finish=Math.max(g.finish,now+.6);
  return t;
}
