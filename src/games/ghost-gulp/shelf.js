import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, Vector4 } from '@iwsdk/core';
import { lacquer, TAU, turn, vec } from './craft.js';
import { colors } from './cast.js';
import { CAPACITY, liquid } from './juice.js';
import { clamp, smooth } from './math.js';
import { nextPlace, PLACES } from './bottles.js';

// A quadratic direction curve bows over the room. Interpolate distance
// separately so the full stream (radius <= 21 mm) clears the live headset.

export function arcPath() {
  const a=vec(),b=vec(),middle=vec();
  let start,end;
  function begin(from,to,eye) {
    start=a.subVectors(from,eye).length();
    end=b.subVectors(to,eye).length();
    if(start<.0001) a.set(0,-1,0); else a.normalize();
    if(end<.0001) b.set(0,-1,0); else b.normalize();
    middle.addVectors(a,b);
    if(middle.lengthSq()<.16) {
      middle.set(0,-1,0).addScaledVector(a,a.y);
      if(middle.lengthSq()<.01) middle.set(1,0,0).addScaledVector(a,-a.x);
    } else { middle.normalize();middle.y+=.36; }
    middle.normalize();
  }
  function sample(out,t,eye) {
    out.copy(a).multiplyScalar((1-t)**2).addScaledVector(middle,2*t*(1-t)).addScaledVector(b,t*t);
    const r=Math.max(.385,start+(end-start)*t);
    return out.setLength(r).add(eye);
  }
  return {begin,sample};
}

function stream(parent,cast,base) {
  // Split adjacent bands at a shared ring to avoid interpolation across
  // colours. Transport the section frame along the path, including turns
  // through vertical when the player is facing away.
  const sides=8,steps=4,shape=cast(),dyes=[];
  const profile=Array.from({length:steps+1},(_,i)=>[1,i]);
  const piece=turn(profile,sides);
  for(let i=0;i<CAPACITY;i++){
    shape.tag=i;
    shape.add(piece,0xffffff,0,0,0);
    dyes.push(new Color());
  }
  const mat=lacquer({...base,dyes:{value:dyes}},{cross:true,
    varyings:`uniform vec3 dyes[${CAPACITY}];`,
    motion:'paint=dyes[int(part)];',
    surface:'c=paint*(1.13+.22*n.y)+.46*rim+.47*pow(high,24.)+.055;'});
  const tube=shape.mount(parent,mat);
  tube.frustumCulled=false;
  const {position,normal}=tube.geometry.attributes;
  position.setUsage(DynamicDrawUsage);normal.setUsage(DynamicDrawUsage);
  const arc=arcPath(),start=vec(),p=vec(),axis=vec(),side=vec(),up=vec(),n=vec();
  const circle=Array.from({length:sides},(_,i)=>[Math.sin(i*TAU/sides),Math.cos(i*TAU/sides)]);
  return {update(s,frame){
    tube.visible=!!s.target;
    if(!s.target) return;
    start.set(0,.157,-.014).applyQuaternion(frame.quaternion).add(frame.position);
    const eye=s.field.eye,head=1.68*s.travel;
    arc.begin(start,s.target,eye);
    side.set(1,0,0);
    let index=0;
    for(let i=0;i<CAPACITY;i++){
      dyes[i].set(colors[s.transfer.kinds[Math.floor(i*s.transfer.units/CAPACITY)]]);
      for(let j=0;j<=steps;j++){
        const u=(i+j/steps)/CAPACITY,t=clamp(head-.68*u);
        arc.sample(p,t,eye);
        arc.sample(axis,t+.0001,eye).sub(p).normalize();
        if(Math.abs(side.dot(axis))>.99) side.set(0,1,0);
        up.crossVectors(axis,side).normalize();
        side.crossVectors(up,axis);
        const r=(.018+.0025*Math.cos(u*31))*smooth((1-u)*12)*smooth(24*u);
        for(const pair of circle){
          n.copy(side).multiplyScalar(pair[0]).addScaledVector(up,pair[1]);
          normal.setXYZ(index,n.x,n.y,n.z);
          position.setXYZ(index++,p.x+r*n.x,p.y+r*n.y,p.z+r*n.z);
        }
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
  }};
}

export function display(parent,cast,base,places) {
  const {size:r,pitch,y,z}=places[0],bottom=y-1.44*r;
  const wood=cast(),width=pitch*10;
  wood.gloss=.36;
  wood.box(0x572848,0,bottom-.14*r,z,width,.28*r,1.28*r);
  wood.box(0xb86946,0,bottom-.04*r,z,width,.08*r,1.33*r);
  wood.box(0xffbf53,0,bottom-.137*r,z+.65*r,width,.046*r,.034*r);
  for(const b of places) {
    wood.tube(0x48203c,b.x,bottom,z,.5*r,.055*r,.5*r,12);
    wood.shard(0xffdf7a,b.x,bottom-.14*r,z+.68*r,.086*r,.118*r,.032*r);
  }
  wood.mount(parent,lacquer(base));

  // Per-slot animation stays in a small uniform array. The glass, brass
  // and cork share a layout with the stripes inside each flask.
  const status=places.map(()=>new Vector4()),batches=[];
  function batch(b,glass=false) {
    const mat=lacquer({...base,status:{value:status}},{
      varyings:'uniform vec4 status[10]; varying vec4 bottle;',
      motion:`
        bottle=status[gl_InstanceID];
        if(bottle.x<.5) p=vec3(0.);
        if(part==2.) {
          if(bottle.x<2.5) p=vec3(0.);
          else paint=vec3(1.,.71,.23);
        }
        if(part==1.) {
          if(bottle.w<0.) {
            float u=1.+bottle.w;
            p-=vec3(0.,1.5,0.);
            p.xy=spin(u*9.)*p.xy*(1.-u*u);
            p+=vec3(.68*u,1.5+2.3*sin(u*3.14),.84*u);
          } else if(bottle.x<1.5) p=vec3(0.);
          else {
            p.xy=spin(.49*bottle.w*sin(clock*21.))*(p.xy-vec2(0.,1.4))+vec2(0.,1.4);
            p.y+=.28*bottle.z+.19*bottle.w;
          }
        }
        if(bottle.y>.5) paint=mix(paint,vec3(1.,.55,.09),.78);
        p=(instanceMatrix*vec4(p,1.)).xyz;`,
      surface:`
        c+=vec3(1.,.67,.26)*bottle.z;
        if(bottle.x<1.5) c=mix(c,vec3(.36,.87,1.),.48);
        c+=rim*vec3(.32,.54,.62);`,
      alpha:glass?'.08+.58*rim+.24*bottle.z':'1.',
    });
    if(glass) {mat.transparent=true;mat.depthWrite=false;mat.forceSinglePass=true;}
    const mesh=new InstancedMesh(b.geometry(),mat,PLACES),m=new Matrix4();
    for(const p of places) mesh.setMatrixAt(p.index,m.makeScale(r,r,r).setPosition(p.x,bottom,z));
    mesh.frustumCulled=false;
    batches.push(mesh);parent.add(mesh);
  }
  const pane=cast(),trim=cast();
  pane.gloss=.82;
  pane.add(turn([[.37,0],[.48,.12],[.5,.89],[.46,1.07],[.25,1.25],[.25,1.45]],16),0x75f6fd,0,0,0);
  // A larger golden outline names the next target on a full shelf.
  pane.tag=2;
  pane.add(turn([[.45,0],[.567,.13],[.567,1.06],[.336,1.34],[.336,1.5]],16),0xffdb78,0,0,0);
  batch(pane,true);
  trim.gloss=.64;
  trim.tube(0x49c6bb,0,.072,0,.47,.079,.48,12);
  trim.tube(0xffb451,0,1.39,0,.303,.115,.309,12);
  trim.tube(0xffecaf,0,1.32,0,.263,.044,.264,12);
  trim.oval(0xeaffff,-.346,.771,.36,.026,.212,.026,6);
  trim.oval(0xfff9cb,-.34,.474,.368,.032,.042,.031,6);
  trim.tag=1;
  trim.tube(0xa95434,0,1.51,0,.209,.214,.24,10);
  trim.tube(0xffbe69,0,1.616,0,.24,.066,.226,10);
  batch(trim);
  const juice=liquid(parent,cast,base,PLACES),arc=stream(parent,cast,base);
  return {update(s,frame){
    const next=s.target||nextPlace(s);
    for(const b of s.bottles){
      const i=b.index,active=b===s.target,outline=b===next || b===s.partial || i<s.best;
      const fill=active?clamp((s.travel-.59)/.41):0;
      const glow=b.glow+(b===next?.15+.14*Math.cos(s.elapsed*5):0);
      const tug=s.thief?.thief===b?s.thief.tug/8:0;
      status[i].set(b.full?(b===next?3:2):outline||b.pop?1:0,b.gold || (b===next && s.score>=PLACES)?1:0,glow,b.pop?-b.pop:tug);
      juice.set(i,active&&fill?s.transfer:b,b.x,bottom+.091*r,z,.446*r,.97*r,active&&fill?fill:1);
    }
    arc.update(s,frame);
  },dispose(){
    for(const mesh of batches) mesh.dispose();
    juice.dispose();
  }};
}
