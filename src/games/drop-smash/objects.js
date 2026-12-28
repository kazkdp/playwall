import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fillLevel, volumeTable, surfaceVertex, surfaceFragment } from './slosh.js';
import { colors, clamp, containmentGLSL, frameOffset } from './layout.js';
import { wedges, wedgeGeometry, lathe } from './fracture.js';
import { instances, wet as material } from './optics.js';
import { cuts, profiles, mugProfile, closures, partGeometry } from './remains.js';
import { brittle, matter, pieces } from './palette.js';

// The glass profile turns inward at the lip. Only the outer run forms
// the volume lookup and free-surface clipping boundary.
const interiors={};
for(const [type,path] of Object.entries(profiles)){
  if(type!=='marble-jar')interiors[type]=path.slice(0,-3);
}
const fissure=`
  if(extra.y!=0.){
    float theta=atan(p.x,p.z)-extra.x-.056*sin(17.*p.y);
    float lip=abs(extra.y)-1.+.05*sin(18.*theta);
    if(cos(theta)>.8660254 && (p.y-lip)*sign(extra.y)>0.)discard;
  }
  if(data.w>0.){
    vec3 delta=p-data.xyz;
    float d=length(delta);
    float theta=atan(delta.y,delta.x+.73*delta.z);
    float line=abs(sin(4.*theta+sin(theta*3.)+sin(d*34.)*.19));
    if(d<data.w && line<.038/max(.15,d)) {c=vec3(.98,1.,1.);alpha=1.;}
  }`;

function models(parent,L) {
  const inside=!!L, bounds=L?containmentGLSL(L):'';
  const center=new T.Vector3();
  const wet=(vertex,fragment,alpha,clip,double,functions)=>
    material(vertex,fragment,alpha,clip,double,functions,bounds,inside?'aux.z':'');
  const batches=[], glass={},liquid={};
  const solid=wet('','',1,inside);
  function batch(g,label,material=solid,n=100,order=0){
    const a=instances(parent,g,material,n,label,order,center);batches.push(a);return a;
  }
  const crystal=wet('','alpha=.14+.62*fres+.44*gloss;'+fissure,.36,inside,true);
  for(const [key,path] of Object.entries(profiles)){
    glass[key]=batch(lathe(path,20),key,crystal,64,7);
    if(key!=='marble-jar'){
      const fill=interiors[key];
      const shell=lathe([[0,-1],...fill,[0,fill.at(-1)[1]]],20);
      const sheet=new T.PlaneGeometry(2,2.9,12,1);
      const uv=sheet.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+2);
      liquid[key]=batch(mergeGeometries([shell,sheet]),'Fill',
        wet(surfaceVertex,surfaceFragment(fill),1,inside));
      liquid[key].levels=volumeTable(fill);
      shell.dispose();sheet.dispose();
    }
  }
  const cap=batch(new T.CylinderGeometry(1,1,2,16),'Closures');
  const handle=batch(new T.TorusGeometry(1,.216,8,20),'Handles');
  const globe=batch(new T.SphereGeometry(1,20,14),'Latex',
    wet(`p.xz*=1.-.155*p.y;
      vec3 axis=params.yzw;
      float h=1.-params.x, w=inversesqrt(h);
      p=w*p+(h-w)*dot(p,axis)*axis;
      localNormal=normal/w+(1./h-1./w)*dot(normal,axis)*axis;`,
      'c+=vec3(.17*gloss);alpha=.72+.26*fres;',.89,inside,true),60,6);
  const melon=batch(new T.SphereGeometry(1,24,16),'Watermelon',
    wet('',`float a=atan(p.x,p.z);float u=sin(11.*a+sin(21.*p.y)*.22+.14*cos(a*53.));
      c=mix(vec3(.021,.138,.026),vec3(.5,.81,.073),smoothstep(-.41,.66,u))*(.61+.54*max(0.,light))+.28*gloss;
      if(data.w>0.){
        float d=length(p-data.xyz);
        c*=1.-.62*(1.-smoothstep(.03,.08+data.w,d));
        if(d<data.w && abs(sin(17.*(p.y-data.y)+.21*sin(24.*a)))<.085)c=vec3(.66,.06,.03);
      }`,1,inside));
  const bead=batch(new T.IcosahedronGeometry(1,1),'Packed beads',
    wet('','if(abs(p.y+.26*p.x)<.14)c=mix(c,vec3(1.),.81);',1,inside),2400);
  const mug=batch(lathe(mugProfile,20),'Porcelain',
    wet('',fissure,1,inside,true));
  const carton=batch(new T.BoxGeometry(2,2,2),'Moulded tray');
  const egg=batch(new T.SphereGeometry(1,12,9),'Eggs',wet('p.xz*=1.-.14*p.y;','',1,inside),720);
  const broken={};
  if(inside){
    const facet='attribute float facet;';
    const shell=wet('data.x=facet;',`
      float streak=smoothstep(.21,.76,sin(p.x*219.+.67*sin(p.y*73.))+p.y*5.);
      float stain=mix(.16,.86,streak)*data.y;
      c=mix(vec3(.82,.89,.91),tint,stain)*(.62+.36*max(0.,light))+gloss;
      alpha=clamp(.21+.62*fres+.53*gloss+stain*.59+data.x*.44,0.,1.);
      c+=data.x*.29;`,.48,true,true,facet);
    const glaze=wet('data.x=facet;',`
      c=mix(tint,vec3(.96,.88,.73),data.x*.4)*(.63+.48*max(0.,light))+.15*gloss;`,1,true,true,facet);
    const lid=wet('data.x=facet;',`
      c*=1.-.24*data.x;
      c*=1.+.08*data.y*sin(p.y*880.+p.x*279.);`,1,true,true,facet);
    for(const keys of Object.values(pieces))for(const key of keys){
      const part=matter[key].part, mat=part.material==='glass'?shell:part.material==='ceramic'?glaze:lid;
      broken[key]=batch(partGeometry(part),key,mat,60,mat===shell?7:0);
    }
  }
  const fruit=[];
  if(inside)for(const wedge of wedges){
    const g=wedgeGeometry(wedge);
    fruit.push(batch(g,'Rind and flesh',wet('tint=color;','',1,true,true,'attribute vec3 color;'),32));
  }
  const spot=new T.Vector3(), local=new T.Vector3(), inverse=new T.Quaternion();
  let q;
  function offset(x,y,z){return spot.set(x,y,z).applyQuaternion(q).add(center);}
  function draw(b,scale=1,rack=false) {
    const {type,m,color}=b;
    const squash=brittle(m)||m.material==='balloon'?0:b.squash||0, r=m.r*scale/Math.sqrt(1-squash), h=m.half*scale*(1-squash);
    q=b.q;center.copy(b.p);
    center.shift=L?frameOffset(L,b.p.x,b.p.y,b.p.z):0;
    center.y-=squash*m.half*scale;
    if(b.role==='pit')center.y-=(1-b.pop)*.46;
    if(rack)center.y-=(1-b.scale)*m.half*scale/Math.max(.001,b.scale);
    const damage=clamp((b.damage||0)*.53,0,.95);
    if(damage)local.set(b.crack.x/m.r,b.crack.y/m.half,b.crack.z/m.r);
    if(glass[type]){
      glass[type].put(center,q,r,h,r,b.wet>0?b.ink&0xffffff:0xb5f1ff,local.x,local.y,local.z,damage,
        b.seam||0,b.chip>=0?(b.chip%2?1:-1)*(1+cuts[b.cut]):0);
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
      if(!b.unsealed)cap.put(offset(0,h,0),q,r*neck,h*.069,r*neck,stopper);
      if(cola){
        cap.put(offset(0,h*.046,0),q,r*1.014,h*.223,r*1.014,0xf0241f);
        cap.put(offset(0,h*.121,0),q,r*1.018,h*.021,r*1.018,0xfff5c9);
      }
      if(type==='jug')handle.put(offset(.79*r,h*.6,0),q,r*.418,h*.28,r*.33,0x97e4ef);
      if(jar)for(let i=0;i<40;i++){
        const theta=i*2.39996,d=r*(i%5===0?.23:.67);
        bead.put(offset(Math.sin(theta)*d,h*(-.77+Math.floor(i/8)*.31),Math.cos(theta)*d),
          q,r*.226,r*.226,r*.226,colors[i%6]);
      }
    }else if(type==='balloon'||type==='cluster'){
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
      for(let j=0;j<12;j++)bead.put(offset(r*.55*Math.cos(j*2.4),h*(.44+.15*(j%3)),r*.55*Math.sin(j*2.4)),
        q,r*.24,r*.24,r*.24,colors[j%6]);
    }else if(type==='melon')melon.put(center,q,r,h,r,color,local.x,local.y,local.z,damage);
    else if(type==='egg-carton'){
      carton.put(offset(0,-.48*h,0),q,r,.32*h,.74*r,0xd59a53);
      for(let j=0;j<12;j++){
        const x=(j%4-1.5)*r*.49,z=(Math.floor(j/4)-1)*r*.49;
        cap.put(offset(x,-.32*h,z),q,r*.235,h*.43,r*.235,0xf6d098);
        egg.put(offset(x,.28*h,z),q,r*.201,h*.79,r*.201,colors[j%6]);
      }
    }else if(type==='fruit'&&inside){
      const radius=matter.melon.r;
      fruit[b.part].put(center,q,radius,radius,radius,0xffffff);
    }else if(m.part && inside){
      const stain=type.startsWith('marble-jar')||m.material==='lid'?0:1;
      broken[type].put(center,q,1,1,1,color,0,stain);
    }
  }
  return {draw,begin(){for(const a of batches)a.m.count=0;},end(){for(const a of batches)a.finish();}};
}
export function objectView(root,court,s) {
  const room=models(root), world=models(court,s.L),{L}=s;
  const pose={p:new T.Vector3(),q:new T.Quaternion()}, tilt=new T.Quaternion(),axis=new T.Vector3(1,0,0);
  return rack=>{
    room.begin();world.begin();
    for(const a of rack)if(a.scale>.001)room.draw(a,a.scale*L.rackScale,true);
    for(const b of s.pool)if(b.mode!=='idle'){
      b.pop=s.pop;
      // Borrow the smoothed pose for drawing, then hand the solver's back.
      const p=b.p,turn=b.q;
      if(b.live&&!b.placed){b.p=b.seen;b.q=b.seenQ;}
      // A prop leaves the hand at rack size. Ease it to court size.
      const near=1+(b.grown||0)*(L.rackScale/L.size-1);
      if(b.mode==='held')room.draw(b,L.rackScale);
      else if(b.p.z<-.105||b.piece||b.role==='pit'||b.role==='bowling')world.draw(b,near);
      else{
        // Rotate the crossing pose about the shared hinge. Switch to
        // stencilled instances only after passing through the opening.
        tilt.setFromAxisAngle(axis,L.angle*clamp(-b.p.z/.105));
        pose.p.copy(b.p);pose.q.copy(b.q);
        b.p.applyQuaternion(tilt).applyMatrix4(L.dock);b.q.premultiply(tilt);
        b.p.x+=L.size*frameOffset(L,pose.p.x,pose.p.y,pose.p.z)*clamp(-pose.p.z/.105);
        room.draw(b,L.size*near);
        b.p.copy(pose.p);b.q.copy(pose.q);
      }
      b.p=p;b.q=turn;
    }
    room.end();world.end();
  };
}
