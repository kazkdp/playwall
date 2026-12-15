import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clearance} from './room-route.js';
import {verticalBounds} from './envelope.js';
import {marshRoute,radius} from './valley-route.js';

const stones=['NodeMoss','NodeRune','NodeSunstone'];

// Keep the procedural stones and yoke available without TrackKit.
function placeholder(index){
  const bits=[];
  function add(geometry,color,x,y,z){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.translate(x,y,z);
    const c=new T.Color(color),rgb=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const n=g.attributes.normal;
      const light=.78+.16*n.getY(i)+.06*n.getX(i);
      rgb.push(c.r*light,c.g*light,c.b*light);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    bits.push(g);
  }
  const drum=(c,y,top,bottom,h,n=12)=>add(new T.CylinderGeometry(top,bottom,h,n),c,0,y,0);
  const box=(c,x,y,z,w,h,d)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
  if(index===3){
    box(0x733b26,0,-.010,0,.243,.020,.061);
    for(const x of [-.086,.086])box(0xe1a348,x,-.026,0,.018,.056,.065);
  }else{
    drum([0x487460,0x536679,0x995125][index],-.054,.114,.062,.069,7);
    drum(0xe5ae58,-.07,.09,.086,.011,7);
    add(new T.OctahedronGeometry(.046),[0x8cffe0,0x6bdeb5,0xffcc63][index],0,-.087,0);
  }
  return mergeGeometries(bits);
}

// Distances from the right socket in rail metres. Stay off the station,
// signals and gate throats. Marsh seats are between piles on elevated bays.
const windrootSeats=[1.65,4.55,7.6,11.8,15.3,19.9,24.85];
const marshSeats=[6,17,48,59].map(i=>.16+(i+.5)*.235);

// The cedar bearer runs from y=-.051 to -.063, centred at z=-.026.
// Let the mount bite into its underside by 1 mm. Both stones face the room.
export function gateSupports(path,{scale,y,space,wallHeight=Infinity}){
  const {floorY}=verticalBounds(space,y);
  const below=(y-Math.max(-wallHeight/2,floorY))/scale;
  const size=T.MathUtils.clamp((below-.065)/.18,.20,.94);
  return [-radius,radius].map((x,i)=>({
    gate:true,idx:-1,p:new T.Vector3(x,-.062,-.026),s:i?path.room:0,
    pitch:0,angle:0,size,variant:i?2:0
  }));
}

export function sockets(path,segments,context){
  const clear=clearance(context),selected=[];
  const rail=segments.filter(a=>a.idx>=0);
  const {scale}=context;
  const count=Math.min(4,Math.floor(path.room*scale/2.25));
  const gates=gateSupports(path,context);
  const spans=path.spec.bridge?[path.centre,...path.spans]:[];
  // Measure the minimum along the entire closed track, including both
  // gate seams. Also avoid clustering on adjacent arms of a tight coil.
  function spaced({s,p}){
    // Fixed gate supports replace the two approach stones. Leave a
    // metre of clear approach on both sides, including through the glass.
    if(gates.some(g=>Math.min(Math.abs(g.s-s),path.length-Math.abs(g.s-s))*scale<1||
       g.p.distanceTo(p)*scale<.72))return false;
    return selected.every(b=>{
      const gap=Math.abs(b.s-s);
      return Math.min(gap,path.length-gap)*scale>=2&&b.p.distanceTo(p)*scale>=.85;
    });
  }
  for(let j=0;j<count;j++){
    const target=(j+.5)*path.room/count;
    let best,score=Infinity;
    for(const a of rail){
      const {s,p}=a,delta=Math.abs(s-target);
      if(delta>1.05||!spaced(a))continue;
      if(spans.some((u,i)=>Math.abs(u-s)<(i?.4:path.spec.span*path.spec.bays/2+.14)))continue;
      if(!clear(p,.15,.20,.02))continue;
      if(Math.abs(a.pitch)>.18&&path.at(s-.19).lerp(path.at(s+.19),.5).distanceTo(p)>.024)continue;
      if(rail.some(b=>Math.abs(b.s-s)>.46&&b.p.y<p.y&&b.p.y>p.y-.58&&
        Math.hypot(b.p.x-p.x,b.p.z-p.z)<.34))continue;
      const bend=path.at(s-.13).lerp(path.at(s+.13),.5).distanceTo(p);
      const cost=delta-6*bend+.32*Math.abs(a.pitch);
      if(cost<score){score=cost;best=a}
    }
    if(best)selected.push({...best,size:.85,variant:j});
  }
  const seats=path.interior?.seats;
  const marsh=path.interior===marshRoute;
  const inside=segments.filter(a=>a.s>=path.room);
  for(const [variant,seat] of (seats??(marsh?marshSeats:windrootSeats)).entries()){
    const a=inside.find(b=>Math.abs(b.s-path.room-seat)<.017);
    if(a&&spaced(a))selected.push({...a,size:(seats||marsh) ? .52 : .85,variant});
  }
  return selected;
}

export function levitation(batch,kit){
  const dummy=new T.Object3D(),core=new T.Vector3();
  const pools=[...stones,'Yoke'].map((key,j)=>{
    const mesh=kit?.getObjectByName('LR_'+key);
    const o=batch(mesh?mesh.geometry.clone():placeholder(j),0xffffff,14,false);
    if(mesh)o.material.map=mesh.material.map;
    else o.material.vertexColors=true;
    o.count=0;o.name='TrackKit '+key;
    return o;
  });
  let nodes=[];
  function put(o){
    dummy.updateMatrix();
    o.setMatrixAt(o.count++,dummy.matrix);
  }
  function draw(starts,time,distance,glow){
    for(const o of pools)o.count=0;
    for(const {idx,p,angle,pitch,s,size,variant,gate} of nodes){
      const age=idx<0?1:time-(starts[idx]??Infinity);
      if(age<=.25)continue;
      const t=Math.min(1,(age-.25)/.19),phase=time*2+variant*2.4;
      // The sleeper centre is 15 mm below the rail and its half-depth
      // is 7 mm. Seat 1 mm into it in the sleeper's own pitched frame.
      dummy.position.copy(p);
      dummy.rotation.set(pitch,angle,0,'YXZ');
      if(!gate){
        dummy.position.y-=.015;
        dummy.translateY(-.006);
      }
      dummy.scale.setScalar(size*t);
      put(pools[3]);
      // Only the stone moves. The cedar and brass stay on the sleeper.
      dummy.translateY(-size*(.008+.007*Math.sin(phase)));
      dummy.rotateY(.10*Math.sin(3.6*variant));
      put(pools[variant%3]);
      const pass=Math.max(0,1-Math.abs(distance-s)/.29);
      core.set(0,-.10,kit?.076:.043).applyMatrix4(dummy.matrix);
      glow(core.x,core.y,core.z,size*t*(.052+.011*Math.sin(phase*1.6)+pass*.045));
      if(pass)for(let k=0;k<5;k++){
        const a=k*2.4+phase;
        glow(p.x+.12*size*Math.cos(a),core.y+.06*size*Math.sin(2*a),p.z+.12*size*Math.sin(a),.012*size*pass);
      }
    }
    for(const o of pools)if(o.count)o.instanceMatrix.needsUpdate=true;
  }
  return {draw,reset(path,segments,context){nodes=[...sockets(path,segments,context),...gateSupports(path,context)];return nodes}};
}
