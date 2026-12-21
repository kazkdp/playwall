import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lathe, bottleShape, glassPatch, fruitPatch } from './fracture.js';
import { wet, balloonMaterial, instances } from './optics.js';
import { profiles, bottles } from './bottles.js';
import { cargoView } from './cargo-view.js';
import { pane } from './stage.js';
import { colors } from './dynamics.js';
import { clamp } from './layout.js';

const tau=Math.PI*2, up=new T.Vector3(0,1,0);
const p=new T.Vector3(), dir=new T.Vector3(), inv=new T.Quaternion();
const white=0xffffff;
const sphere=()=>new T.SphereGeometry(1,22,16);

function balloon() {
  const bag=new T.SphereGeometry(1,32,22);
  const knot=lathe([[.096,.94],[.072,1.045],[.127,1.074],[.115,1.14],[.077,1.17],
    [.148,1.283],[.122,1.29],[.043,1.19]],12);
  return mergeGeometries([bag,knot]);
}

const crack=`
  float fork=abs(sin(7.*p.x+4.3*p.z+.19*sin(45.*p.y)+.13*sin(p.y*24.+p.z*11.)));
  float damage=step(fork,.047)*smoothstep(.13,.5,data.x)*step(p.y,2.8*data.x-1.);
`;
function rindMaterial(inside) {
  return wet('',crack+`
    float u=atan(p.z,p.x);
    float grain=fract(sin(dot(floor(p*136.),vec3(8.93,7.24,1.83)))*137.7);
    float line=sin(11.*u+.47*sin(9.*p.y+3.*u)+.19*sin(34.*p.y+12.*u)+grain*.32);
    float vein=smoothstep(-.42,.44,line)*(.64+.36*sin(p.y*21.+u*6.));
    c=mix(vec3(.023,.114,.026),vec3(.42,.72,.066),vein)*(.46+.61*max(light,0.)+.14*grain);
    c=mix(c,vec3(.6,.44,.13),smoothstep(.976,1.,abs(p.y)))+.29*gloss;
    c=mix(c,vec3(.16,.012,.009),damage);
  `,1,inside);
}

function glassMaterial(inside) {
  return wet('',`
    // A small, branching star starts at the most recent point of contact.
    vec3 ray=p-extra.xyz;
    float distanceToHit=length(ray);
    float noise=.044*sin(36.*p.y+19.*p.z)+.024*sin(62.*p.x+41.*p.z);
    float branch=sin(5.*atan(ray.y,ray.x+.42*ray.z)+noise*6.);
    float line=abs(branch)*distanceToHit;
    line=min(line,abs(distanceToHit-.39-.085*branch+noise));
    float crack=(1.-smoothstep(.008,.031,line))*smoothstep(.07,.51,data.x)
      *(1.-smoothstep(.74,1.,distanceToHit/(.02+data.x*2.9)));
    float foot=smoothstep(.86,.98,abs(p.y)/data.y);
    float rimLight=pow(abs(N.y),8.)*.31+foot*.18;
    float reflection=smoothstep(.75,.96,-R.x)*(.26+.26*R.y);
    c=mix(vec3(.13,.46,.59),vec3(.63,.92,1.),fres)+.15*tint;
    c=c*(.36+.52*fres)+gloss+crack*.83+rimLight+reflection;
    alpha=clamp(.063+.52*fres+.82*gloss+crack*.66+rimLight+reflection,.06,.96);
    // Painted pinstripes and rotating lozenges catch the eye on a roll.
    float u=atan(p.x,p.z);
    float ring=abs(p.y+data.y-.37);
    float gold=1.-smoothstep(.014,.036,abs(ring-.113));
    float diamond=1.-smoothstep(.074,.096,ring+abs(sin(6.*u))*.105);
    float paint=max(gold,diamond)*step(.83,length(p.xz));
    vec3 inlay=mix(tint,vec3(1.,.65,.17),gold)*(.74+.3*light)+.51*gloss;
    c=mix(c,inlay,paint);
    alpha=mix(alpha,.96,paint);
  `,.28,inside);
}

const capMaterial=inside=>wet('',`
  float rib=.07*sin(32.*atan(p.z,p.x));
  float edge=smoothstep(.78,.95,length(p.xz));
  c=tint*(.64+.52*light+rib*edge)+.62*gloss;
  float seal=1.-smoothstep(.025,.059,abs(length(p.xz)-.69));
  seal=max(seal,1.-smoothstep(.041,.075,abs(p.y+.32)));
  c=mix(c,vec3(.99,.68,.21)*(.84+.3*light)+.44*gloss,seal);
`,1,inside);
const liquidClip=`
  float wave=.043*data.y*sin(5.*p.x+4.*p.z+data.x);
  float h=dot(extra.xyz,p)-extra.w+wave;
  if(h>0.) discard;
  float froth=exp(-abs(h)*19.);
  c+=.22*exp(-abs(h)*46.)+data.z*froth*vec3(.9,.52,.43);
  alpha=.84+.14*fres;
`;
// Radius of the glass at each height. Intersect a gravity-aligned disk with
// the interior in bottle space, so inversion exposes a real level interface.
function meniscus(i,inside) {
  const a=profiles[i];
  const f=v=>v.toFixed(5);
  let clipping='float radius=0.;';
  for(let j=0;j<a.length-3;j++) {
    const [r,y]=a[j],[next,top]=a[j+1];
    clipping+=`if(p.y>=${f(y)}&&p.y<=${f(top)}) radius=mix(${f(r)},${f(next)},(p.y - (${f(y)}))/${f(top-y)});`;
  }
  return wet(`
    vec3 u=normalize(cross(extra.xyz,abs(extra.y)<.9?vec3(0,1,0):vec3(1,0,0)));
    p=extra.xyz*extra.w+u*position.x+cross(extra.xyz,u)*position.y;
    p-=extra.xyz*.043*data.y*sin(5.*p.x+4.*p.z+data.x);
    localNormal=extra.xyz;
  `,clipping+`
    float d=radius-length(p.xz);
    if(d<.071) discard;
    c+=.14*tint+.34*exp(-abs(d-.081)*31.);
  `,.92,inside,true);
}

// Quantile of an equal-volume sample cloud gives an orientation-dependent
// fill plane without integration in the fragment shader.
function liquid(i) {
  const path=profiles[i].slice(0,-2);
  const pts=[];
  for(let j=1;j<path.length;j++) {
    const [a,y]=path[j-1], [b,z]=path[j];
    const count=Math.ceil(57*(z-y)*(.5*(a+b))**2);
    for(let k=0;k<count;k++) {
      const t=(k+.5)/count, angle=k*2.39996;
      const r=(a+(b-a)*t-.09)*Math.sqrt((k*.4142+.31)%1);
      pts.push(new T.Vector3(r*Math.sin(angle),y+(z-y)*t,r*Math.cos(angle)));
    }
  }
  const h=new Float32Array(pts.length);
  return (normal,fill)=>{
    for(let j=0;j<h.length;j++) h[j]=normal.dot(pts[j]);
    return h.sort()[Math.floor(fill*h.length)];
  };
}

function mould() {
  const g=lathe([[0,-.85],[.94,-.85],[1,-.72],[.82,.51],[.75,.69],[.61,.76],[0,.77]],48);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const r=.93+.074*Math.cos(g.attributes.uv.getX(i)*tau*12);
    p.setXYZ(i,p.getX(i)*r,p.getY(i),p.getZ(i)*r);
  }
  g.computeVertexNormals();
  return g;
}
function egg() {
  const g=sphere(), v=g.attributes.position;
  for(let i=0;i<v.count;i++){
    const r=1-v.getY(i)*.16;
    v.setXYZ(i,v.getX(i)*r,v.getY(i)*1.31,v.getZ(i)*r);
  }
  g.computeVertexNormals();
  return g;
}

function props(root,inside) {
  const lists=[];
  function part(name,g,m,n=18,order=8) {
    const b=instances(root,g,m,n,name,order);
    lists.push(b);
    return b;
  }
  const cargo=cargoView(part,inside);
  const stopper=part('Painted closures',new T.CylinderGeometry(1,1,1,32),capMaterial(inside),42);
  const solid=wet('','c=tint*(.61+.51*max(0.,light))+.3*gloss;',1,inside);
  const gloss=wet('','',1,inside);
  const water=part('Latex and neck',balloon(),balloonMaterial(inside),36,12);
  const melon=part('Striped rind',sphere(),rindMaterial(inside));
  const dots=part('Fruit and beads',new T.SphereGeometry(1,8,6),gloss,410);
  const jar=lathe([[.74,-1.09],[.95,-1.04],[1,-.91],[1,.85],[.8,.97],[.81,1.06],[.73,1.04],[.78,-.88],[0,-.95]]);
  const tin=part('Enamel can',jar,solid);
  const lid=part('Rolled rims',new T.CylinderGeometry(1,1,1,24),gloss,94);
  const ice=part('Ice',new RoundedBoxGeometry(1.75,1.86,1.73,2,.19),wet('',crack+`
    float mist=.21*sin(33.*p.y+p.z*22.)*sin(54.*p.x-7.*p.z);
    c+=vec3(.17+.21*mist+.52*step(fork,.042)+.21*fres);
    alpha=.53+fres*.36;
  `,.69,inside),16,12);
  const bubble=part('Trapped air',new T.SphereGeometry(1,9,6),wet('','alpha=.14+.8*fres;',.6,inside),144,9);
  const jelly=part('Fluted jelly',mould(),wet('p.x+=params.x*(p.y+.65)*.44;',
    'c+=.22*tint*(1.-coord.y);',.82,inside),18,11);
  const shell=part('Porcelain shell',egg(),solid);
  const sponge=part('Sponge layers',new T.CylinderGeometry(1,1,1,25),wet('',`
    float crumb=fract(sin(dot(floor(p*81.),vec3(8.93,7.24,1.83)))*137.7);
    c=tint*(.41+.38*crumb+.31*max(light,0.))+.09*gloss;
  `,1,inside),48);
  const glass=glassMaterial(inside);
  const containers=profiles.map((path,i)=>{
    const shell=part('Glass '+i,bottleShape(i),glass,38,13);
    if(!Object.values(bottles).some(g=>g.shape===i && !g.count && g.contents!=='bead')) return {shell};
    const liquidPath=path.slice(0,-2).map(([r,y])=>[r-.081,y]);
    liquidPath.unshift([0,path[0][1]]);
    return {
      shell,
      level:liquid(i),
      liquid:part('Liquid '+i,lathe(liquidPath),wet('',liquidClip,.86,inside),18,10),
      surface:part('Meniscus '+i,new T.PlaneGeometry(5,5,10,10),meniscus(i,inside),18,11),
    };
  });
  function draw(b,t) {
    const {type,p:point,q,color,m}=b, r=m.r*b.scale;
    const damage=b.breaking ? b.damage+(1-b.damage)*(1-b.breaking/b.delay) : b.damage;
    const sy=1+b.squash, sx=1/Math.sqrt(sy);
    function at(x,y,z) {
      return p.set(x*r,y*r,z*r).applyQuaternion(q).add(point);
    }
    function disk(y,radius,h,c){
      lid.put(at(0,y,0),q,r*radius,r*h,r*radius,c);
    }
    inv.copy(q).invert();
    if(type==='water'||type==='dye') {
      dir.copy(b.pressed).applyQuaternion(inv);
      const shock=b.breaking?1-b.breaking/b.delay:0;
      water.put(point,q,r,r,r,color,b.squash,b.load||b.breaking?sy*.88-1:0,shock,0,dir.x,dir.y,dir.z,b.dent);
    } else if(type==='melon') {
      melon.put(point,q,r*sx*1.06,r*sy*.97,r*sx,color,damage);
      dots.put(at(0,.965,0),q,r*.069,r*.054,r*.078,0x826133);
    } else if(m.glass) {
      const i=m.glass.shape, bottle=containers[i];
      const top=profiles[i].at(-2)[1], cork=profiles[i].at(-3)[0];
      const {cap,count,size,contents}=m.glass;
      const hit=b.contact ?? b.pressed;
      bottle.shell.put(point,q,r,r,r,cap,damage,-profiles[i][0][1],0,0,hit.x,hit.y,hit.z);
      const width=r*cork*1.054;
      stopper.put(at(0,top+.047,0),q,width,r*.202,width,cap);
      dir.copy(up).add(b.tilt).normalize().applyQuaternion(inv);
      if(count) {
        for(let j=0;j<count;j++) {
          const item=b.loadout[j];
          p.copy(item.p).multiplyScalar(b.scale).applyQuaternion(q).add(point);
          cargo(contents,p,q,size*b.scale,item.color);
        }
      } else if(type==='beads') {
        // A loose tumbling bed with a moving upper layer.
        for(let j=0;j<51;j++){
          const a=j*2.4+.11*b.w.x, k=Math.sqrt((j*.618)%1)*.726;
          p.set(k*Math.sin(a),j*.029-.96,k*Math.cos(a));
          p.addScaledVector(dir,-.26*b.tilt.length()-.13);
          p.y=clamp(p.y+.018*Math.sin(21*t+j)*b.w.length()*.2,-1,.71);
          p.applyQuaternion(q).multiplyScalar(r).add(point);
          dots.put(p,q,r*.182,r*.182,r*.182,colors[j%colors.length]);
        }
      } else {
        // No sorting work while the bottle is still on its peg.
        const h=b.home ? (b.level ??= bottle.level(dir,b.fill)) : bottle.level(dir,b.fill);
        const wobble=clamp(.12+b.tilt.length()*1.5), fizz=contents==='fizz';
        for(const list of [bottle.liquid,bottle.surface])
          list.put(point,q,r,r,r,color,t*11,wobble,fizz?1:0,0,dir.x,dir.y,dir.z,h);
        for(let j=0;j<(fizz?24:6);j++) {
          const a=t*.51+j*2.4;
          p.set(.23*Math.sin(a),-.5+(j%3)*.19,.26*Math.cos(a));
          if(fizz) p.set(.51*Math.sin(a),-.48,.52*Math.cos(a));
          const depth=fizz ? ((j*.618+t*(.44+(j%3)*.1))%1)*2.36 : .021*j;
          p.addScaledVector(dir,h-dir.dot(p)-.086-depth);
          if(p.y>top-.21 || p.y<profiles[i][0][1]+.12 || Math.hypot(p.x,p.z)>.82) continue;
          p.applyQuaternion(q).multiplyScalar(r).add(point);
          const radius=r*(fizz ? .029+.014*(j%4):.059);
          bubble.put(p,q,radius,radius*.92,radius,white);
        }
      }
    } else if(type==='paint') {
      tin.put(point,q,r,r,r,color);
      disk(-.94,1.022,.091,0xdac398); disk(.97,1,.12,0xffde8d); disk(1.034,.84,.033,color);
      disk(.26,1.008,.41,0xfff0be);
    } else if(type==='ice') {
      ice.put(point,q,r,r,r,color,damage);
      for(let j=0;j<7;j++) bubble.put(at(.41*Math.sin(j),.22-j*.12,.49*Math.cos(j*2)),q,r*.06,r*.08,r*.06,white);
    } else if(type==='jelly') jelly.put(point,q,r*sx,r*sy,r*sx,color,b.squash);
    else if(type==='egg') shell.put(point,q,r,r,r,color);
    else if(type==='cake') {
      for(let j=0;j<3;j++) {
        sponge.put(at(0,(-.79+.53*j)*sy,0),q,r*sx,r*.41*sy,r*sx,color);
        disk((-.51+.53*j)*sy,sx*1.027,.152*sy,0xfff7dd);
      }
      for(let j=0;j<11;j++) {
        const a=tau*j/11;
        dots.put(at(.75*Math.cos(a)*sx,.68*sy,.75*Math.sin(a)*sx),q,r*.24*sx,r*.18*sy,r*.23*sx,0xfffaed);
      }
      for(let j=0;j<3;j++) dots.put(at(.32*Math.cos(j*2.1),.82*sy,.32*Math.sin(j*2.1)),q,r*.2,r*.204,r*.2,0xd61031);
    }
  }
  return {lists,draw,cargo};
}

export function objectView(root,s,dock) {
  const room=props(dock,false), court=props(root,true);
  const shards=[];
  const pool=(g,m,n=64)=>{
    const group=instances(root,g,m,n,'Settling pieces',16);
    shards.push(group);
    return group;
  };
  const glossy=wet('','',1,true), soft=wet('','',.83,true);
  const glass=wet('',`
    vec2 d=min(coord,1.-coord);
    float edge=1.-smoothstep(.009,.052,min(d.x,d.y));
    c=tint*(.26+.42*fres+.39*edge)+gloss+vec3(.22)*edge;
    alpha=.23+fres*.41+.3*edge+.36*gloss;
  `,.52,true,true);
  const fruit=new T.MeshStandardMaterial({...pane,side:T.DoubleSide,vertexColors:true,roughness:.48});
  const rind=Array.from({length:7},(_,i)=>pool(fruitPatch(i),fruit,14));
  const egg=Array.from({length:6},(_,i)=>pool(fruitPatch(i,true),fruit,14));
  const pieces=Array.from({length:profiles.length*2},(_,i)=>pool(glassPatch(i),glass,60));
  const bead=pool(new T.SphereGeometry(1,8,6),glossy,432);
  const gel=pool(new T.IcosahedronGeometry(1,1),soft);
  const ice=pool(new T.IcosahedronGeometry(1,0),soft,128);
  const pulp=pool(new T.DodecahedronGeometry(1),glossy,128);
  const tin=pool(lathe([[.78,-1],[1,-.74],[.86,.52],[1,.96]],14),glossy);
  const cap=pool(new T.CylinderGeometry(1,1,1,12),glossy);
  const all=[...room.lists,...court.lists,...shards];
  // Interpolate the complete prop, including all its liquid and cargo,
  // from the hand or chute to the court, finishing just before contact.
  const transfer=new T.Matrix4(), relative=new T.Matrix4(), identity=new T.Matrix4();
  const offset=new T.Vector3();
  function inFlight(b) {
    const t=clamp(b.age/b.flight), mix=t*(2-t);
    for(let j=0;j<16;j++)
      transfer.elements[j]=identity.elements[j]*(1-mix)+relative.elements[j]*mix;
    offset.subVectors(b.release,b.p).multiplyScalar(1-mix);
    transfer.elements[12]+=offset.x;
    transfer.elements[14]+=offset.z;
    // Both frames are level. Preserve the simulated vertical velocity at
    // release and let gravity close the extra height to the recessed court.
    // A rolling bottle must never jump up as it leaves a chute.
    const y=relative.elements[5], base=relative.elements[13];
    const extra=b.release.y-(base+y*b.launchY);
    transfer.elements[13]=base+(y-transfer.elements[5])*b.p.y+extra*(1-t*t);
    for(const a of room.lists) a.transfer=transfer;
    room.draw(b,s.clock);
    for(const a of room.lists) a.transfer=null;
  }
  return function draw(supply) {
    relative.copy(dock.matrix).invert();
    relative.multiply(root.matrix);
    for(const a of all) a.m.count=0;
    for(const b of supply) if(b.scale>.01) room.draw(b,s.clock);
    for(const b of s.pool) if(b.mode!=='idle') {
      if(b.mode!=='free') room.draw(b,s.clock);
      else if(b.age<b.flight && !b.breaking) inFlight(b);
      else court.draw(b,s.clock);
    }
    for(const a of s.fx.cargo) if(a.active)
      court.cargo(a.type,a.p,a.q,a.r*clamp((a.life-a.age)*2),a.color,a.squash);
    for(const a of s.fx.bits) if(a.active && a.type!=='drop') {
      const {type,p,q,color,variant:i}=a;
      const r=a.r*clamp((a.life-a.age)*2);
      if(type==='glass') {
        const k=r/.63;
        pieces[i].put(p,q,k,k,k,color);
      } else if(type==='rind'||type==='shell') {
        const k=r*(type==='rind'?1.67:1.8);
        (type==='rind'?rind:egg)[i].put(p,q,k,k,k,white);
      } else if(type==='chip'||type==='crystal') ice.put(p,q,r*1.08,r,r*(type==='chip' ? .23:.89),color);
      else if(type==='lid') cap.put(p,q,r,r*.18,r,color);
      else if(type==='tin') tin.put(p,q,r,r,r,color);
      else if(type==='seed'||type==='latex') bead.put(p,q,r*1.26,r*.28,r*.63,color);
      else if(type==='gel'||type==='yolk') {
        const f=Math.sin(32*a.age)*.29*Math.exp(-a.age*2);
        gel.put(p,q,r*(1-f),r*(.82+f),r,color);
      } else if(['sponge','pulp','cream','crumb'].includes(type)) pulp.put(p,q,r*1.23,r*.87,r,color);
      else bead.put(p,q,r,r,r,color);
    }
    for(const a of all) a.finish();
  };
}
