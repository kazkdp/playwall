import * as T from 'three';
import { bevel, finish, shade } from './materials.js';
import { paint, families, LIMIT, smooth, clamp, ballRadius } from './settings.js';
import { fallPose } from './cascade.js';

const cylinder=()=>new T.CylinderGeometry(.5,.5,1,14);
const sphere=()=>new T.SphereGeometry(.5,24,16);
const mat=new T.Matrix4(),rot=new T.Quaternion(),size=new T.Vector3(),pos=new T.Vector3(),angles=new T.Euler();
const color=new T.Color();
const pose={};
const duration=.21;

// One upload interval per changed pool. Unused capacity never draws.
function batch(parent,type,geo,cap,material=finish(type)){
  const mesh=new T.InstancedMesh(geo,material,cap);
  mesh.name='Garden '+type;mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  if(type!=='shade')mesh.setColorAt(0,color);
  parent.add(mesh);
  let lo=cap,hi=-1;
  return {mesh,material,
    reset(){mesh.count=0;lo=cap;hi=-1;},
    slot(rgb){
      const id=mesh.count++;
      if(id>=cap)throw Error('Garden '+type+' capacity');
      if(rgb!==undefined){
        mesh.setColorAt(id,color.setHex(rgb));mesh.instanceColor.needsUpdate=true;
      }
      return id;
    },
    put(id,x,y,z,w,h,d,yaw=0,tilt=0,roll=0){
      pos.set(x,y,z);size.set(Math.max(.00001,w),Math.max(.00001,h),Math.max(.00001,d));
      rot.setFromEuler(angles.set(tilt,yaw,roll,'YXZ'));
      mesh.setMatrixAt(id,mat.compose(pos,rot,size));lo=Math.min(lo,id);hi=Math.max(hi,id);
    },
    flush(){
      if(hi<lo)return;
      const m=mesh.instanceMatrix;
      m.clearUpdateRanges();m.addUpdateRange(lo*16,(hi-lo+1)*16);m.needsUpdate=true;
      lo=cap;hi=-1;
    }};
}

export function view(root,portal){
  const beds=new T.Group();root.add(beds);
  const blocks=batch(beds,'tile',bevel(),LIMIT.tiles);
  const wood=batch(beds,'wood',bevel(),LIMIT.timber);
  const tread=bevel(),vertices=tread.attributes.position;
  for(let i=0;i<vertices.count;i++){
    vertices.setX(i,vertices.getX(i)*(.65+.98*vertices.getZ(i)));
  }
  tread.computeVertexNormals();
  const steps=batch(beds,'wood',tread,LIMIT.timber);
  const posts=batch(beds,'wood',cylinder(),LIMIT.timber);
  const brass=batch(beds,'brass',cylinder(),LIMIT.metal);
  const marbles=batch(beds,'ball',sphere(),LIMIT.seeds);
  const shadows=batch(beds,'shade',new T.PlaneGeometry().rotateX(-Math.PI/2),LIMIT.tiles+LIMIT.timber,shade());
  const seedGeo=bevel();
  const marks=new T.InstancedBufferAttribute(new Float32Array(LIMIT.seeds),1);
  seedGeo.setAttribute('mark',marks);
  const seeds=batch(root,'seed',seedGeo,LIMIT.seeds);
  const ball=batch(root,'ball',sphere(),1);
  const drawer=batch(root,'wood',bevel(),12);
  const studs=batch(root,'brass',cylinder(),14);
  const pools=[blocks,wood,steps,posts,brass,marbles,shadows,seeds,ball,drawer,studs];
  const halo=new T.Mesh(new T.RingGeometry(.87,1,6),new T.MeshBasicMaterial({
    color:0xffd176,transparent:true,depthWrite:false}));
  halo.position.set(portal.x,portal.y,portal.z+.004);root.add(halo);
  const growing=[],machines=[],pieces=[],flying=[];
  let floor=0,registered=0,partCount=0,lastClock=0,pulse=0,flash=0;
  function shadow(b,x,y,z,w,d,yaw){
    if(b.shade!==undefined)shadows.put(b.shade,x,y+.0015,z,w,.001,d,yaw);
  }
  function drawTile(t,u){
    fallPose(t,u,pose);
    blocks.put(t.id,pose.x,pose.y,pose.z,t.w,t.h,t.d,pose.yaw,pose.tilt);
    shadow(t,pose.x,0,pose.z,t.w*1.85,(t.d+Math.abs(Math.sin(pose.tilt))*t.h)*1.85,pose.yaw);
  }
  function rise(v,time,emit){
    const u=clamp((time-v.birth)/duration);
    if(u>0&&!v.started){
      v.started=true;
      if(v.id!==undefined)emit('grow',v,v.id);
    }
    const s=smooth(u)+.096*Math.sin(Math.PI*u)*Math.sin(2.4*Math.PI*u);
    if(v.id!==undefined){
      blocks.put(v.id,v.x,v.y+v.h*s*.5,v.z,v.w*s,v.h*s,v.d*s,v.yaw);
      shadow(v,v.x,0,v.z,v.w*1.95*s,v.d*2.8*s,v.yaw);
    }else{
      v.pool.put(v.slot,v.x,v.y-v.h*(1-s)*.5,v.z,v.w*s,v.h*s,v.d*s,v.yaw,v.tilt);
      shadow(v,v.x,0,v.z,v.w*1.95*s,v.d*1.95*s,v.yaw);
    }
    return u>=1;
  }
  function addPart(b){
    b.pool=b.type==='marble'?marbles:b.type==='brass'?brass:b.type==='post'?posts:b.type==='step'?steps:wood;
    b.slot=b.pool.slot(b.color);
    if(b.y-b.h/2<.012&&b.type!=='brass')b.shade=shadows.slot();
    pieces.push(b);growing.push(b);
    if(b.driver!==undefined)machines.push(b);
  }
  function register(g,now){
    for(let i=partCount;i<g.parts.length;i++)addPart({...g.parts[i]});
    partCount=g.parts.length;
    for(let i=registered;i<g.tiles.length;i++){
      const t=g.tiles[i];
      blocks.slot(t.color);growing.push(t);
      if(t.y===0)t.shade=shadows.slot();
    }
    registered=g.tiles.length;
    for(const t of g.tiles){
      if(t.hardware||!(t.rocker||t.bell||t.edges.length>2&&!t.stack))continue;
      t.hardware=true;
      const u=t.unit;
      // A low brass footplate rocks beneath the junction, including new taps
      // added to a previously straight green run.
      const b={x:t.x,y:t.y+.053*u,z:t.z,w:1.35*u,h:.115*u,d:1.35*u,
        yaw:t.yaw,tilt:0,type:'brass',color:paint.gold,driver:t.id,birth:Math.max(now,t.birth)};
      addPart(b);
      if(t.bell){
        const plot=g.plots[t.owner],dir=Math.atan2(plot.x-t.x,plot.z-t.z);
        const peg={...b,x:t.x+Math.sin(dir)*u,z:t.z+Math.cos(dir)*u};
        addPart({...peg,type:'post',color:paint.honey,y:t.y+.73*u,w:.22*u,h:1.46*u,d:.22*u,driver:undefined});
        addPart({...peg,y:t.y+1.52*u,w:.84*u,h:.22*u,d:.84*u,bell:true});
        addPart({...peg,y:t.y+1.83*u,w:.58*u,h:.46*u,d:.58*u,bell:true});
      }
    }
  }
  function actuate(g,time){
    for(const b of machines){
      const t=g.tiles[b.driver],age=time-t.at;
      if(age<0||b.done)continue;
      const u=clamp(age/(b.travel ? .52 : b.bell ? .6 : .17));
      if(b.travel){
        const y=b.y-b.travel*u*u;
        b.pool.put(b.slot,b.x,y,b.z,b.w,b.h,b.d,b.yaw,7*u);
      }else{
        const a=b.bell?Math.sin(u*21)*(1-u)*.9:Math.sin(2*Math.PI*u)*.26;
        const x=b.x+(b.bell?Math.sin(a)*b.w*.65:0);
        b.pool.put(b.slot,x,b.y,b.z,b.w,b.h,b.d,b.yaw,a);
      }
      b.done=u>=1;
    }
  }
  function collect(g){
    flying.length=0;
    for(const t of g.tiles){
      fallPose(t,1,pose);
      flying.push({...pose,pool:blocks,slot:t.id,w:t.w,h:t.h,d:t.d,shade:t.shade,
        wait:t.owner*.103+t.id%19*.021});
    }
    for(const b of pieces)flying.push({...b,y:b.y-(b.travel||0),wait:.33+b.slot%15*.031});
  }
  function recycle(time){
    for(let i=flying.length-1;i>=0;i--){
      const b=flying[i],u=smooth((time-b.wait)/.82);
      if(!u)continue;
      const s=1-u;
      b.pool.put(b.slot,b.x*s+portal.x*u,b.y*s+(portal.y-floor)*u+.32*Math.sin(Math.PI*u),
        b.z*s+portal.z*u,b.w*s,b.h*s,b.d*s,b.yaw+u*4,b.tilt*(1-u));
      shadow(b,b.x,0,b.z,b.w*s,b.d*s,b.yaw);
      if(u>=1){flying[i]=flying[flying.length-1];flying.pop();}
    }
    return !flying.length;
  }
  function rack(items){
    seeds.reset();ball.reset();drawer.reset();studs.reset();
    const n=items.length,w=n*.099+.052;
    drawer.slot(paint.honey);drawer.slot(paint.maple);drawer.slot(paint.oak);
    for(let i=0;i<2;i++){drawer.slot(paint.honey);studs.slot(paint.gold);}
    for(let i=0;i<n;i++){
      const item=items[i];
      if(item.ball){ball.slot(paint.gold);continue;}
      seeds.slot(paint[item.kind]);marks.setX(i,families.indexOf(item.kind));
      drawer.slot(paint.oak);studs.slot(paint.gold);
    }
    marks.needsUpdate=true;
    return w;
  }
  function display(items,dock,w,time,k){
    const x=dock.x,y=dock.y-.103,z=dock.z-.024;
    drawer.mesh.visible=studs.mesh.visible=k>.001;
    seeds.mesh.visible=items.length>0&&!items[0].ball;
    drawer.put(0,x,y,z,w*k,.035*k,.143*k);
    drawer.put(1,x,y+.013*k,z+.063*k,w*k,.039*k,.021*k);
    drawer.put(2,x,y+.026*k,z-.058*k,w*k,.072*k,.026*k);
    for(let i=0;i<2;i++){
      const a=x+(i-.5)*(w-.026)*k;
      drawer.put(3+i,a,y+.02*k,z,.028*k,.068*k,.145*k);
      studs.put(i,a,y+.025*k,z+.073*k,.013*k,.006*k,.013*k,0,Math.PI/2);
    }
    let approach=0;
    for(let i=0;i<items.length;i++){
      const o=items[i],p=o.p,s=o.scale;
      if(o.ball){
        const d=2*ballRadius*s;
        ball.put(0,p.x,p.y,p.z,d,d,d,o.yaw,o.spin);
        ball.material.uniforms.flash.value=.22+.18*Math.sin(time*4);
      }else{
        approach=Math.max(approach,o.near);
        const a=x+(i-(items.length-1)/2)*.099*k;
        drawer.put(5+i,a,y+.019*k,z,.08*k,.006*k,.048*k);
        studs.put(2+i,a,y+.033*k,z-.029*k,.012*k,.022*k,.012*k);
        seeds.put(i,p.x,p.y,p.z,.072*s,.146*s,.031*s,o.yaw,o.spin-.09,o.near*.22);
      }
    }
    seeds.material.uniforms.flash.value=approach+.1+.09*Math.sin(4*time);
    halo.scale.setScalar((portal.r||.06)*(1.12+pulse*.75));halo.material.opacity=.19+pulse*.72;
    blocks.material.uniforms.flash.value=flash;
    const dt=time-lastClock;lastClock=time;pulse=Math.max(0,pulse-dt*1.5);flash=Math.max(0,flash-dt*2);
    for(const b of pools)b.flush();
  }
  return {register,drawTile,actuate,collect,recycle,rack,display,
    pulse(all=false){pulse=1;if(all)flash=1;},
    grow(time,emit){
      for(let i=growing.length-1;i>=0;i--)if(rise(growing[i],time,emit)){
        growing[i]=growing[growing.length-1];growing.pop();
      }
      return growing.length;
    },
    reset(y){
      floor=beds.position.y=y;
      for(const b of pools)b.reset();
      growing.length=machines.length=pieces.length=flying.length=registered=partCount=0;
    },
    stats(){return pools.map(b=>[b.mesh.name,b.mesh.count]);}
  };
}
