import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fillLevel, volumeTable, surfaceVertex, surfaceFragment } from './slosh.js';
import { glassFinish, capFinish, glazeFinish, melonFinish } from './finishes.js';
import { clamp, containmentGLSL } from './layout.js';
import { wedges, wedgeGeometry, lathe } from './fracture.js';
import { instances, wet as material } from './optics.js';
import { profiles, mugProfile, closures, partGeometry } from './remains.js';
import { marbleColors, marbleRadius, packed, perJar } from './marbles-sim.js';
import { matter, pieces } from './palette.js';

// The glass profile turns inward at the lip. Only the outer run forms
// the volume lookup and free-surface clipping boundary.
const interiors={};
for(const [type,path] of Object.entries(profiles)){
  if(type!=='marble-jar')interiors[type]=path.slice(0,-3);
}
const fissure=`
  if(data.w>0.){
    vec3 delta=p-data.xyz;
    float d=length(delta);
    float theta=atan(delta.y,delta.x+.73*delta.z);
    float line=abs(sin(4.*theta+sin(theta*3.)+sin(d*34.)*.19));
    if(d<data.w && line<.038/max(.15,d)) {c=vec3(.98,1.,1.);alpha=1.;}
  }`;

function models(parent,L,reserve=false) {
  const sides=reserve?12:20;
  const inside=!!L, bounds=L?containmentGLSL(L):'';
  const center=new T.Vector3();
  const wet=(vertex,fragment,alpha,clip,double,functions)=>
    material(vertex,reserve?fragment+'\nc*=.64;':fragment,alpha,clip,double,functions,bounds);
  const batches=[], glass={},liquid={};

  function batch(g,label,material,n=100,order=0,stockLimit=48){
    const limit=reserve?stockLimit:n;
    const a=instances(parent,g,material,limit,reserve?'Stock '+label:label,order);
    batches.push(a);
    return a;
  }
  const crystal=wet('',glassFinish+fissure,.36,inside,true);
  const pet=reserve?null:wet('','alpha=.12+.5*fres+.34*gloss;',.3,inside,true);
  for(const [key,path] of Object.entries(profiles)){
    if(reserve && key!=='paint-bottle' && key!=='jug' && key!=='marble-jar')continue;
    glass[key]=batch(lathe(path,sides),key,key==='cola'?pet:crystal,40,7);
    if(key!=='marble-jar' && !(reserve&&key==='jug')){
      const fill=interiors[key];
      const shell=lathe([[0,-1],...fill,[0,fill.at(-1)[1]]],sides);
      const sheet=new T.PlaneGeometry(2,2.9,reserve?6:12,1);
      const uv=sheet.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+2);
      liquid[key]=batch(mergeGeometries([shell,sheet]),'Fill',
        wet(surfaceVertex,surfaceFragment(fill),1,inside));
      liquid[key].levels=volumeTable(fill);
      shell.dispose();sheet.dispose();
    }
  }
  const cap=batch(new T.CylinderGeometry(1,1,2,reserve?12:16),'Closures',wet('',capFinish,1,inside));
  const handle=batch(new T.TorusGeometry(1,.216,reserve?5:8,reserve?12:20),'Handles',wet('','',1,inside));
  const globe=batch(new T.SphereGeometry(1,sides,reserve?9:14),'Latex',
    wet(`p.xz*=1.-.155*p.y;
      vec3 axis=params.yzw;
      float h=1.-params.x, w=inversesqrt(h);
      p=w*p+(h-w)*dot(p,axis)*axis;
      localNormal=normal/w+(1./h-1./w)*dot(normal,axis)*axis;`,
      'c+=vec3(.17*gloss);alpha=.72+.26*fres;',.89,inside,true),60,6);
  const melon=batch(new T.SphereGeometry(1,reserve?14:24,reserve?10:16),'Watermelon',
    wet('',melonFinish+`
      if(data.w>0.){
        float d=length(p-data.xyz);
        c*=1.-.62*(1.-smoothstep(.03,.08+data.w,d));
        if(d<data.w && abs(sin(17.*(p.y-data.y)+.21*sin(24.*a)))<.085)c=vec3(.66,.06,.03);
      }`,1,inside));
  const bead=batch(new T.IcosahedronGeometry(1,reserve?0:1),'Packed beads',
    wet('','if(abs(p.y+.26*p.x)<.14)c=mix(c,vec3(1.),.81);',1,inside),2400,0,3*perJar);
  const mug=batch(lathe(mugProfile,sides),'Porcelain',
    wet('',glazeFinish+fissure,1,inside,true));
  const broken={};
  if(inside){
    const facet='attribute float facet;';
    // Broken glass is pale and see-through with bright cut edges. What was
    // inside leaves an even film, never stripes.
    const shell=wet('data.x=facet;',`
      c=mix(vec3(.80,.90,.92),tint,.8*data.y)*(.66+.34*max(0.,light))+.8*gloss+.3*data.x;
      alpha=clamp(.2+.56*data.y+.55*fres+.5*gloss+.42*data.x,0.,.96);`,.48,true,true,facet);
    const glaze=wet('data.x=facet;',`
      c=mix(tint,vec3(.96,.88,.73),data.x*.4)*(.63+.48*max(0.,light))+.15*gloss;`,1,true,true,facet);
    const lid=wet('data.x=facet;',`
      c*=1.-.24*data.x;`,1,true,true,facet);
    for(const keys of Object.values(pieces))for(const key of keys){
      const part=matter[key].part, mat=part.material==='glass'?shell:part.material==='ceramic'?glaze:lid;
      broken[key]=batch(partGeometry(part),key,mat,14,mat===shell?7:0);
    }
  }
  const fruit=[];
  if(inside)for(const wedge of wedges){
    const g=wedgeGeometry(wedge);
    fruit.push(batch(g,'Rind and flesh',wet('tint=color;','',1,true,true,'attribute vec3 color;'),12));
  }
  const spot=new T.Vector3(), local=new T.Vector3(), inverse=new T.Quaternion();
  let q;
  function offset(x,y,z){return spot.set(x,y,z).applyQuaternion(q).add(center);}
  function draw(b,scale=1) {
    const {type,m,color}=b;
    scale*=b.fade??1;
    const r=m.r*scale, h=m.half*scale;
    q=b.q;center.copy(b.p);
    const damage=clamp((b.damage||0)*.53,0,.95);
    if(damage)local.set(b.crack.x/m.r,b.crack.y/m.half,b.crack.z/m.r);
    if(glass[type]){
      const paint=type==='paint-bottle';
      glass[type].put(center,q,r,h,r,paint?color:0xb5f1ff,local.x,local.y,local.z,damage,paint?1:0);
      const fill=liquid[type];
      if(fill && r>0){
        // Transform the plane into the nonuniformly scaled bottle frame.
        const radius=r*.923,height=h*.976;
        local.set(b.tiltX||0,1,b.tiltZ||0).applyQuaternion(inverse.copy(q).invert());
        local.x*=radius;local.y*=height;local.z*=radius;local.normalize();
        const level=fillLevel(fill.levels,local.y,b.fill), energy=b.ripple||0;
        fill.put(center,q,radius,height,radius,color,local.x,local.y,local.z,level,
          .026+energy*.078*Math.sin(b.phase||0),b.film||0);
      }
      const cola=type==='cola',jar=type==='marble-jar';
      const [neck,stopper]=closures[type];
      const finish=type==='jug'?1:paint?2:jar?3:0;
      if(!b.unsealed)cap.put(offset(0,h,0),q,r*neck,h*.069,r*neck,stopper,finish);
      if(cola){
        cap.put(offset(0,h*.046,0),q,r*1.014,h*.223,r*1.014,0xf0241f);
        cap.put(offset(0,h*.121,0),q,r*1.018,h*.021,r*1.018,0xfff5c9);
      }
      if(type==='jug')handle.put(offset(.79*r,h*.6,0),q,r*.418,h*.28,r*.33,0x97e4ef);
      if(jar)for(let i=0;i<perJar;i++){
        packed(local,i,m).multiplyScalar(scale);
        bead.put(offset(local.x,local.y,local.z),q,marbleRadius*scale,marbleRadius*scale,marbleRadius*scale,marbleColors[i%marbleColors.length]);
      }
    }else if(type==='balloon'){
      // Flatten against the struck face even when the knot is sideways.
      // Expand both tangent axes to keep the enclosed volume constant.
      const depth=b.squash||0, spread=1/Math.sqrt(1-depth);
      local.set(0,-1,0);
      if(depth){
        center.addScaledVector(b.compression,r*depth);
        local.copy(b.compression).applyQuaternion(inverse.copy(q).invert());
      }
      globe.put(center,q,r,r,r,color,depth,local.x,local.y,local.z);
      const shift=(1-depth-spread)*local.y;
      local.multiplyScalar(shift);local.y+=spread;
      cap.put(offset(local.x*r,local.y*r,local.z*r),q,r*.091,r*.12,r*.091,color);
      handle.put(offset(local.x*r,(local.y+.105)*r,local.z*r),q,r*.12,r*.092,r*.11,color);
    }else if(type==='mug'){
      mug.put(center,q,r,h,r,color,local.x,local.y,local.z,damage);
      handle.put(offset(r*1.09,h*.12,0),q,r*.484,h*.57,r*.52,color);
    }else if(type==='melon')melon.put(center,q,r,h,r,color,local.x,local.y,local.z,damage);
    else if(type==='fruit'&&inside){
      const radius=matter.melon.r*(b.fade??1);
      fruit[b.part].put(center,q,radius,radius,radius,0xffffff);
    }else if(m.part && inside){
      const size=b.fade??1;
      broken[type].put(center,q,size,size,size,m.material==='plastic'?m.color:color,0,type.startsWith('marble-jar')?0:1);
    }
  }
  return {draw,begin(){for(const a of batches)a.m.count=0;},end(){for(const a of batches)a.finish();}};
}
// Draw the darker shelf stock just once. No bodies, controls or updates.
export function shelfStock(parent){
  const copies=models(parent,null,true);
  return {
    add(type,x,y,z,color,yaw=0){
      const m=matter[type], p=new T.Vector3(x,y+m.half,z);
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw);
      copies.draw({type,m,p,q,color:color??m.color,fill:.78});
    },
    finish:copies.end,
  };
}

export function objectView(root,court,s) {
  const room=models(root), world=models(court,s.L),{L}=s;
  const pose={p:new T.Vector3(),q:new T.Quaternion()}, tilt=new T.Quaternion(),axis=new T.Vector3(1,0,0);
  return rack=>{
    room.begin();world.begin();
    for(const a of rack)if(a.scale>.001)room.draw(a,a.scale*L.size);
    for(const b of s.pool)if(b.mode!=='idle'){
      // Borrow the smoothed pose for drawing, then hand the solver's back.
      const p=b.p,turn=b.q;
      if(b.live&&!b.placed){b.p=b.seen;b.q=b.seenQ;}
      if(b.mode==='held')room.draw(b,L.size);
      else if(b.p.z<-.105||b.piece)world.draw(b);
      else{
        // Rotate the crossing pose about the shared hinge. Switch to
        // stencilled instances only after passing through the opening.
        tilt.setFromAxisAngle(axis,L.angle*clamp(-b.p.z/.105));
        pose.p.copy(b.p);pose.q.copy(b.q);
        b.p.applyQuaternion(tilt).applyMatrix4(L.dock);b.q.premultiply(tilt);
        room.draw(b,L.size);
        b.p.copy(pose.p);b.q.copy(pose.q);
      }
      b.p=p;b.q=turn;
    }
    room.end();world.end();
  };
}
