// The sealed glass shrinks to a seed in its own slot. The seeds rise into
// a spray of flowers, then the petals and butterflies carry the colour home.
import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, Object3D, Quaternion, Vector3,
} from '@iwsdk/core';
import { homeClearance } from './room-garden.js';
import { butterflyMesh } from './butterflies.js';

const {sin,cos,PI,min,max,abs}=Math;
const tau=2*PI;
function ease(a,b,x) {
  const u=min(1,max(0,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

// A cupped petal with a central rib, shaded throat and scalloped gold tip.
function petal() {
  const geo=new BufferGeometry(), xyz=[],rgb=[],index=[];
  for(let j=0;j<=7;j++) for(let i=0;i<=4;i++) {
    const t=j/7,s=i/2-1;
    const span=sin(PI*t)**.57*(.28+.19*t);
    xyz.push(span*s,t+.043*s*s*t*t,.34*t*t-.17*sin(PI*t)+span*s*s*.31);
    const c=.46+.61*t+.23*(i===2 ? 1 : 0)+.12*s;
    rgb.push(c*1.13,c,c*(.62+.4*t));
    const p=j*5+i;
    if(i && j) index.push(p-6,p-5,p,p-6,p,p-1);
  }
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geo.setIndex(index);
  return geo;
}

export function createFinale(parent,w,h,space,audio,shelf) {
  const pose=new Object3D(), point=new Vector3(), tilt=new Quaternion();
  const colour=new Color(), gold=new Color(0xffce50), cream=new Color(0xfff4bc);
  function batch(name,geo,n) {
    const mat=new MeshBasicMaterial({side:DoubleSide,vertexColors:!!geo.attributes.color,toneMapped:false});
    const mesh=new InstancedMesh(geo,mat,n);
    mesh.name=name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled=false;
    parent.add(mesh);
    return mesh;
  }
  const petals=batch('Elderflowers',petal(),6*16);
  const pollen=batch('Heart of the flower',new IcosahedronGeometry(1,0),6*22);
  const swarm=butterflyMesh(18,shelf.gardenUniforms);
  swarm.mesh.name='Bloom flight';
  parent.add(swarm.mesh);
  const batches=[petals,pollen,swarm.mesh];
  const ceiling=(space?.ceilY ?? 1.2)-.11;
  const hearts=[],empties=[],notes=[];
  let milestone=false,answered=false,landed=false;
  function reset() {
    for(const mesh of batches) { mesh.visible=false; mesh.count=0; }
    hearts.length=empties.length=notes.length=0;
    answered=landed=false;
  }
  reset();

  function begin(level,bottles,hex,eye) {
    reset();
    milestone=level%5===0;
    const full=bottles.filter(b=>b.done).sort((a,b)=>a.root.position.x-b.root.position.x);
    for(const b of bottles) if(!b.done) empties.push(b);
    const pitch=min(.153,(w+.06)/full.length);
    const base=min(ceiling-.19,max(-.19*h,min(.19*h,eye-.025)));
    full.forEach((b,i)=>{
      const lane=i-(full.length-1)/2;
      const side=lane===0 ? level%2 : Number(lane>0);
      const path=shelf.paths[side];
      const destination=i%3===1 ? path.sill : path.crown;
      const target=new Vector3(lane*pitch,base+.14-.035*lane*lane,.32+.026*abs(lane));
      const hue=hex(b);
      notes.push(hue);
      hearts.push({
        b, side:side ? 1 : -1, dye:new Color(hue), target,
        start:b.root.position.clone(), rotation:b.root.quaternion.clone(),
        end:destination.getPointAt(.66+.08*(i%3)),
        ground:path.root?.getPointAt(.35) ?? path.sill.getPointAt(.65),
        radius:min(.092,pitch*.60), sounded:false,
      });
    });
  }

  function stamp(mesh,x,y,z,size,tint,rx=0,ry=0,rz=0) {
    if(size<.0002) return;
    const i=mesh.count++;
    pose.position.set(x,y,z);
    pose.rotation.set(rx,ry,rz,'ZXY');
    pose.scale.setScalar(size);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
    mesh.setColorAt(i,tint);
  }
  function clearance(head) {
    const {home,homeReach}=shelf.gardenUniforms;
    return head ? ease(.17,.34,head.distanceTo(point))*homeClearance(point,head,home.value,homeReach.value) : 1;
  }
  function update(t,head) {
    for(const mesh of batches) mesh.count=0;
    const release=milestone ? 2.15 : 1.86;
    for(const b of empties) {
      const k=1-ease(0,.42,t);
      b.visual.scale.setScalar(max(.001,k));
      b.root.visible=k>0;
    }
    for(let i=0;i<hearts.length;i++) {
      const {b,start,rotation,target,dye,radius,end,ground,side}=hearts[i];
      const age=t-.085*i;
      const lift=ease(0,.72,age), change=ease(.26,.81,age);
      const travel=ease(.49,1.12,age);
      const open=ease(.69,1.34,age);
      const leave=ease(release,release+1.34,age);
      // First lift vertically so the glass clears its neighbours. The
      // stagger is short enough that even six flowers open before release.
      point.copy(start);
      point.y+=lift*.086;
      point.lerp(target,travel);
      point.y+=sin(travel*PI)*.064+.012*open*sin(3*t+i);
      if(b.root.visible) {
        b.root.position.copy(point);
        tilt.setFromAxisAngle(tiltAxis,side*.18*sin(lift*PI));
        b.root.quaternion.slerpQuaternions(rotation,tilt,lift);
        b.targetGlow=lift;
        b.visual.scale.setScalar(max(.001,1-change));
        if(change>=1) { b.root.visible=false; b.state='gone'; }
      }
      if(change<=0) continue;
      if(age>=.71 && !hearts[i].sounded) {
        hearts[i].sounded=true;
        audio.finaleNote(i,point);
      }
      if(!answered && t>=release) {
        answered=true;
        audio.blossom(target,milestone);
        shelf.setRoomTint(notes,1);
      }
      const {x,y,z}=point;
      const k=clearance(head);
      const size=radius*change*k;
      stamp(pollen,x,y,z+.016,size*(.28-.08*open)*(1-leave),colour.copy(dye).lerp(gold,open));
      for(let j=0;j<16;j++) {
        const inner=j>=9;
        const angle=tau*(inner ? (j-8.5)/7 : j/9)+side*.13*sin(t+i);
        const fan=ease(release+.021*(j%6),release+1.36,age);
        const curl=sin(PI*fan);
        point.set(x,y,z).lerp(end,fan);
        point.x+=curl*(.12*cos(angle)+side*.029*sin(8*fan));
        point.y=min(ceiling,point.y+curl*(.19+.11*sin(angle+3*fan)));
        point.z+=curl*(.125+.079*cos(angle+6*fan));
        colour.copy(dye).lerp(inner ? gold : cream,inner ? .32 : .11+.08*cos(j));
        const len=size*(inner ? .73 : 1)*(.36+.64*open)*(1-.88*fan)*(1-ease(.83,1,fan));
        stamp(petals,point.x,point.y,point.z,len*clearance(head),colour,
          (1-open)*1.24+(inner ? .35 : .02)+fan*(2+j%4),.1*cos(angle)+fan*5,angle+side*fan*4);
        const sparkle=sin(PI*fan);
        stamp(pollen,point.x+.024*cos(angle),point.y+.024*sin(angle),point.z+.026,
          k*change*(.003+.004*sparkle)*(1-fan),j%3 ? cream : dye);
      }
      // The milestone's second flight falls like seeds to the floor vines.
      for(let j=0;j<(milestone ? 3 : 1);j++) {
        const u=ease(release+.12*j,release+(j ? 2.03 : 1.49)+.12*j,age);
        if(u<=0 || u>=1) continue;
        const arc=sin(PI*u);
        point.copy(target).lerp(j ? ground : end,u);
        point.x+=side*arc*(.16+.049*sin(9*u+i)+.069*j);
        point.y=min(ceiling,point.y+arc*(.22+.075*sin(10*u+j)));
        point.z+=arc*(.21+.064*j+.047*cos(9*u+i));
        const scale=clearance(head)*ease(0,.21,u)*(1-ease(.76,1,u))*(j ? .44 : .61);
        const n=swarm.mesh.count;
        stamp(swarm.mesh,point.x,point.y,point.z,scale,dye,-.31,.41*sin(i+u*4),-.49*side+.33*sin(i+u*9));
        if(swarm.mesh.count>n) swarm.flap.setX(n,.26+.91*sin(t*(27+i)+j*1.8));
      }
    }
    // The second flight passes the lower sill on its way to the floor.
    if(milestone && !landed && t>=release+1.68 && hearts.length) {
      landed=true;
      audio.seedfall(hearts[0].ground,hearts.at(-1).ground);
    }
    for(const mesh of batches) {
      mesh.visible=mesh.count>0;
      if(mesh.visible) mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    }
    swarm.flap.needsUpdate=true;
    return t>release+.085*(hearts.length-1)+(milestone ? 2.34 : 1.56);
  }
  const tiltAxis=new Vector3(0,0,1);
  return {begin,update,reset,dispose(){
    reset();
    for(const mesh of batches) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      if(mesh!==swarm.mesh) mesh.dispose();
    }
    swarm.dispose();
  }};
}
