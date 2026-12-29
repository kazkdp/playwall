import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fillLevel, volumeTable, surfaceVertex, surfaceFragment, layerGLSL } from './slosh.js';
import { glassFinish, capFinish, glazeFinish, melonFinish, smearFinish } from './finishes.js';
import { clamp, containmentGLSL, eggColors } from './layout.js';
import { wedges, wedgeGeometry, lathe } from './fracture.js';
import { instances, wet as material } from './optics.js';
import { profiles, mugProfile, closures, partGeometry } from './remains.js';
import { loads, packed } from './grains.js';
import { matter, pieces } from './palette.js';

// The glass profile turns inward at the lip. Only the outer run forms
// the volume lookup and free-surface clipping boundary.
const interiors=Object.fromEntries(Object.entries(profiles).map(([shape,path])=>[shape,path.slice(0,-3)]));
// Sweets lie at every angle in the jar.
const lean=Array.from({length:23},(_,i)=>new T.Quaternion().setFromEuler(new T.Euler(i*1.7,i*2.9,i*.8)));
const lie=lean.map(()=>new T.Quaternion());
function trayGeometry(){
  const parts=[new T.BoxGeometry(.232,.012,.158)];
  for(let i=0;i<6;i++)parts.push(new T.CylinderGeometry(.034,.026,.03,10,1,true).translate((i%3-1)*.073,.006,(Math.floor(i/3)-.5)*.073));
  const g=mergeGeometries(parts);for(const a of parts)a.dispose();
  return g;
}
// Cracks spread from `data.xyz` out to `data.w`: crooked arms that fork, tied
// together by short rings, white where they catch the light.
const fissure=`
  if(data.w>0.){
    vec3 o=p-data.xyz;
    float d=length(o);
    if(d<data.w){
      float a=atan(o.y,dot(o,normalize(vec3(-data.z,.0001,data.x+.0001))));
      float px=length(fwidth(p))*.8+.009, arm=0.;
      for(int i=0;i<2;i++){
        // The second set starts further out, as forks of the first.
        float n=i==0?7.:13., k=a*n/6.2832+(i==0?.0:.37)+.34*(abs(fract(d*1.7+float(i)*.4)-.5)-.25)+.2*(abs(fract(d*4.3+.2)-.5)-.25);
        float off=abs(fract(k)-.5)*6.2832/n*max(d,.05);
        off=.5*6.2832/n*max(d,.05)-off;
        arm=max(arm,(1.-smoothstep(px*.6,px*2.2,off))*(i==0?1.:smoothstep(.3,.42,d)));
      }
      float s=floor(a*7./6.2832+.16*sin(d*8.)), r=d*4.2+.35*sin(s*5.1)+.2*sin(a*9.);
      float ring=(1.-smoothstep(px*2.,px*6.,(.5-abs(fract(r)-.5))))*step(.45,fract(sin(s*12.9+floor(r+.5)*78.2)*437.5))*step(.35,r);
      // Crushed white where it struck.
      float bruise=1.-smoothstep(.04,.13,d+.03*sin(a*11.));
      float tip=smoothstep(data.w-.35,data.w,d);
      float line=max(max(arm,.8*ring),bruise);
      // A dark edge beside each white line keeps it readable on pale paint.
      float seam=smoothstep(.02,.4,line)*(1.-smoothstep(.45,.8,line));
      c=mix(c,vec3(.93,.99,1.)*(1.+.5*tip),line);c*=1.-.55*seam;alpha=max(alpha,max(line*.97,.5*seam));
    }
  }`;

// Five bits a channel fit in one float without rounding on the way across a
// triangle. Square root spends them where the eye does.
const packing=new T.Color();
function packed15(hex){
  packing.set(hex);
  const five=v=>Math.round(31*Math.sqrt(clamp(v)));
  return five(packing.r)*1024+five(packing.g)*32+five(packing.b);
}
// What shines through the thick glass at the rim: the paint, or a mix of what
// is packed inside.
const glows=new Map();
function glowOf({m,color}){
  const key=m.rainbow?0xd8ecf4:m.ml?color:m.load==='marble'?0xc58ad0:0xffa08a;
  let v=glows.get(key);
  if(v===undefined)glows.set(key,v=packed15(key));
  return v;
}
function models(parent,L,{coatColor}) {
  const sides=20, inside=!!L, bounds=L?containmentGLSL(L):'';
  const center=new T.Vector3();
  const wet=(vertex,fragment,alpha,clip,double,functions)=>material(vertex,fragment,alpha,clip,double,functions,bounds);
  const batches=[], glass={},liquid={};

  function batch(g,label,material,n=100,order=0){
    const a=instances(parent,g,material,n,label,order);
    batches.push(a);
    return a;
  }
  const crystal=wet('',glassFinish+smearFinish+fissure,.36,inside,true);
  for(const [key,path] of Object.entries(profiles)){
    glass[key]=batch(lathe(path,sides),key,crystal,60,7);
    const fill=interiors[key];
    const shell=lathe([[0,-1],...fill,[0,fill.at(-1)[1]]],sides);
    const sheet=new T.PlaneGeometry(2,2.9,12,1);
    const uv=sheet.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+2);
    liquid[key]=batch(mergeGeometries([shell,sheet]),'Fill',
      material(surfaceVertex,surfaceFragment(fill),1,inside,false,'',bounds,layerGLSL));
    liquid[key].levels=volumeTable(fill);
    shell.dispose();sheet.dispose();
  }
  const cap=batch(new T.CylinderGeometry(1,1,2,16),'Closures',wet('',capFinish,1,inside));
  const handle=batch(new T.TorusGeometry(1,.216,8,20),'Handles',wet('','',1,inside));
  const globe=batch(new T.SphereGeometry(1,sides,14),'Latex',
    wet(`p.xz*=1.-.155*p.y;
      vec3 axis=params.yzw;
      float h=1.-params.x, w=inversesqrt(h);
      p=w*p+(h-w)*dot(p,axis)*axis;
      localNormal=normal/w+(1./h-1./w)*dot(normal,axis)*axis;`,
      'c+=vec3(.17*gloss);alpha=mix(.72+.26*fres,.3+.5*fres+.4*gloss,extra.x);'+smearFinish,.89,inside,true),60,6);
  const melon=batch(new T.SphereGeometry(1,24,16),'Watermelon',
    wet('',melonFinish+`
      if(data.w>0.){
        float d=length(p-data.xyz);
        c*=1.-.62*(1.-smoothstep(.03,.08+data.w,d));
        if(d<data.w && abs(sin(17.*(p.y-data.y)+.21*sin(24.*a)))<.085)c=vec3(.66,.06,.03);
      }`+smearFinish,1,inside));
  const grain={
    marble:batch(new T.IcosahedronGeometry(1,1),'Packed beads',
      wet('','if(abs(p.y+.26*p.x)<.14)c=mix(c,vec3(1.),.81);',1,inside),2600),
    sweet:batch(new T.SphereGeometry(1,8,5),'Packed sweets',wet('','c+=.1*gloss;',1,inside),2600),
  };
  const egg=batch(new T.SphereGeometry(1,16,12),'Eggs',wet('p.xz*=1.-.13*p.y;','c=tint*(.66+.42*max(0.,light))+.16*gloss;'+smearFinish,1,inside),80);
  const tray=batch(trayGeometry(),'Egg tray',wet('','c=tint*(.6+.45*max(0.,light));',1,inside),8);
  const mug=batch(lathe(mugProfile,sides),'Porcelain',
    wet('',glazeFinish+smearFinish+fissure,1,inside,true));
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
      broken[key]=batch(partGeometry(part),key,mat,48,mat===shell?7:0);
    }
  }
  const fruit=[];
  if(inside)for(const wedge of wedges){
    const g=wedgeGeometry(wedge);
    fruit.push(batch(g,'Rind and flesh',wet('tint=color;','',1,true,true,'attribute vec3 color;'),40));
  }
  const spot=new T.Vector3(), local=new T.Vector3(), inverse=new T.Quaternion();
  let q;
  function offset(x,y,z){return spot.set(x,y,z).applyQuaternion(q).add(center);}
  // Marbles and sweets inside a vessel, in the places they will spill from.
  function contents(spec,m,scale,b){
    const at=packed(spec,m), size=spec.r*scale, depth=b.squash||0, into=grain[spec.name];
    for(let i=0,j=0;j<at.length;i++,j+=3){
      offset(at[j]*scale,at[j+1]*scale,at[j+2]*scale);
      // A balloon flattened on one side pushes its filling the same way.
      if(depth)spot.addScaledVector(b.compression,-depth*local.subVectors(spot,center).dot(b.compression));
      const hue=m.ml&&i%3?b.color:spec.colors[i%spec.colors.length];
      if(spec.flat===1)into.put(spot,q,size,size,size,hue);
      else into.put(spot,lie[i%lie.length].multiplyQuaternions(q,lean[i%lean.length]),size,size*spec.flat,size,hue);
    }
  }
  function draw(b,scale=1) {
    const {type,m,color}=b;
    scale*=b.fade??1;
    const r=m.r*scale, h=m.half*scale;
    q=b.q;center.copy(b.p);
    // Old cracks stay short. The last ones run round to the far side.
    const damage=clamp((b.damage||0)*.53,0,.95)+2.9*(b.raced||0), {shape}=m, spec=loads[m.load];
    if(damage)local.set(b.crack.x/m.r,b.crack.y/m.half,b.crack.z/m.r);
    const smear=b.coat?clamp(b.coat[0]/22):0, dye=smear>.01?packed15(coatColor(b.coat)):0;
    if(glass[shape]){
      const paint=type==='paint-bottle';
      glass[shape].put(center,q,r,h,r,paint?color:0xb5f1ff,local.x,local.y,local.z,damage,paint?1:0,smear,dye,glowOf(b));
      if(m.ml && r>0){
        const fill=liquid[shape];
        // Transform the plane into the nonuniformly scaled bottle frame.
        const radius=r*.923,height=h*.976;
        local.set(b.tiltX||0,1,b.tiltZ||0).applyQuaternion(inverse.copy(q).invert());
        local.x*=radius;local.y*=height;local.z*=radius;local.normalize();
        const level=fillLevel(fill.levels,local.y,b.fill), energy=b.ripple||0;
        fill.put(center,q,radius,height,radius,color,local.x,local.y,local.z,level,
          .026+energy*.078*Math.sin(b.phase||0),b.film||0,m.rainbow?1:0);
      }
      const [neck,stopper]=closures[shape];
      const finish=shape==='jug'?1:paint?2:shape==='marble-jar'?3:0;
      cap.put(offset(0,h,0),q,r*neck,h*.069,r*neck,stopper,finish);
      if(shape==='jug')handle.put(offset(.79*r,h*.6,0),q,r*.418,h*.28,r*.33,0x97e4ef);
      if(spec)contents(spec,m,scale,b);
    }else if(shape==='balloon'){
      if(spec)contents(spec,m,scale,b);
      // Flatten against the struck face even when the knot is sideways.
      // Expand both tangent axes to keep the enclosed volume constant.
      const depth=b.squash||0, spread=1/Math.sqrt(1-depth);
      local.set(0,-1,0);
      if(depth){
        center.addScaledVector(b.compression,r*depth);
        local.copy(b.compression).applyQuaternion(inverse.copy(q).invert());
      }
      globe.put(center,q,r,r,r,color,depth,local.x,local.y,local.z,spec?1:0,smear,dye);
      const shift=(1-depth-spread)*local.y;
      local.multiplyScalar(shift);local.y+=spread;
      cap.put(offset(local.x*r,local.y*r,local.z*r),q,r*.091,r*.12,r*.091,color);
      handle.put(offset(local.x*r,(local.y+.105)*r,local.z*r),q,r*.12,r*.092,r*.11,color);
    }else if(type==='mug'){
      mug.put(center,q,r,h,r,color,local.x,local.y,local.z,damage,0,smear,dye);
      handle.put(offset(r*1.09,h*.12,0),q,r*.484,h*.57,r*.52,color);
    }else if(type==='egg')egg.put(center,q,r,h,r,color,0,0,0,0,0,smear,dye);
    else if(type==='eggs'){
      const size=scale;
      tray.put(offset(0,-.024*size,0),q,size,size,size,color);
      if(b.mode!=='ghost')for(let i=0;i<6;i++)
        egg.put(offset((i%3-1)*.073*size,.012*size,(Math.floor(i/3)-.5)*.073*size),q,matter.egg.r*size,matter.egg.half*size,matter.egg.r*size,eggColors[i]);
    }else if(type==='melon')melon.put(center,q,r,h,r,color,local.x,local.y,local.z,damage,0,smear,dye);
    else if(type==='fruit'&&inside){
      const radius=matter.melon.r*(b.fade??1);
      fruit[b.part].put(center,q,radius,radius,radius,0xffffff);
    }else if(m.part && inside){
      const size=b.fade??1;
      broken[type].put(center,q,size,size,size,color,0,b.stained?1:0);
    }
  }
  return {draw,begin(){for(const a of batches)a.m.count=0;},end(){for(const a of batches)a.finish();}};
}
export function objectView(root,court,s) {
  const room=models(root,null,s.film), world=models(court,s.L,s.film),{L}=s;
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
    for(const a of s.litter)world.draw(a);
    room.end();world.end();
  };
}
