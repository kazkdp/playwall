import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  InstancedMesh, Mesh, MeshBasicMaterial, Object3D, OctahedronGeometry, Vector3,
} from '@iwsdk/core';
import { recessed } from './craft.js';
import { silks } from './goats.js';
import { FINISH, random } from './layout.js';

const ink=0x332139, cream=0xfff5d6, honey=0xffbb29;
const stripColors=[0xff382c,0xffb819,0xfdf1ce,0x1dbbaf,0x2780dc];

// A ribbon following the stepped finish posts. Each square has its own
// vertices so the tape can part either side of the winning lane.
function ribbon(world,size) {
  const points=[], colors=[], c=new Color(), tape=new BufferGeometry();
  for(let row=0;row<40;row++) for(let col=0;col<2;col++) {
    c.set((row+col)%2?ink:cream);
    for(let i=0;i<6;i++) { points.push(0,0,0); colors.push(c.r,c.g,c.b); }
  }
  const pos=new Float32BufferAttribute(points,3).setUsage(DynamicDrawUsage);
  tape.setAttribute('position',pos); tape.setAttribute('color',new Float32BufferAttribute(colors,3));
  const mesh=new Mesh(tape,recessed(new MeshBasicMaterial({vertexColors:true,side:DoubleSide})));
  mesh.frustumCulled=false; world.add(mesh);
  const u=[0,1,1,0,1,0], v=[0,0,1,0,1,1];
  return (race,t)=>{
    const gap=Math.min(1,race.party*3.15), split=race.winner*8+4;
    let at=0;
    for(let row=0;row<40;row++) for(let col=0;col<2;col++) for(let i=0;i<6;i++) {
      const j=row+v[i], a=j/8-.5;
      const pull=gap*Math.exp(-Math.abs(j-split)*.093);
      const flap=.029*Math.sin(t*4+j*.54)+pull*(.77+.15*Math.cos(t*12+j*.34));
      // The tape stretches down the front of the banks, then over the
      // path. Keep all of it just inside the glass, even on the bottom lane.
      const d=Math.max(.076,.67+.76*a-.55);
      const scale=1+d/size.view.d;
      pos.setXYZ(at++,(FINISH+(col+u[i]-1)*.081+flap)*scale-size.view.x*(scale-1),
        (-2.43+.86*a+.177+pull*(row>=split?.78:-.68))*scale-size.view.y*(scale-1),-d);
    }
    pos.needsUpdate=true;
  };
}

function bunting(root,size,glass,batch) {
  const b=batch(), {width:w,height:h}=size;
  const y=h*.5-.018, z=glass+.006, drop=Math.min(h*.118,w*.081);
  for (const side of [-1,1]) {
    for(let i=0;i<9;i++) {
      const a=i/9, k=(i+1)/9;
      const x0=w*(a*.38-.5)*side, x1=w*(k*.38-.5)*side;
      const y0=y-Math.sin(a*Math.PI)*drop*.56, y1=y-Math.sin(k*Math.PI)*drop*.56;
      b.beam(ink,[x0,y0,z],[x1,y1,z],.0016);
      b.bud(0xffec9a,x0,y0,z+.002,.004,.004,.004,0,0,0,false);
      const color=stripColors[(i+(side===1?2:0))%5];
      const v=b.vertex(.9*x0+.1*x1,y0-.003,z,color);
      b.vertex(.1*x0+.9*x1,y1-.003,z,color);
      b.vertex((x0+x1)*.5,(y0+y1)*.5-drop*.52,z+.011,color,null,.83);
      b.face(v,v+1,v+2,v,v+2,v+1);
    }
  }
  b.mesh(root);
}

export function festival(root,world,size,glass,batch,herd,deck) {
  bunting(root,size,glass,batch);
  const wave=ribbon(world,size);
  const posts=batch(), flag=batch();
  for(let k=0;k<4;k++) for(let j=0;j<3;j++) {
    flag.box((j+k)%2?ink:cream,.078*k+.039,-j*.078,0,.079,.079,.016);
  }
  const flags=new InstancedMesh(flag.geo(),recessed(new MeshBasicMaterial({vertexColors:true})),5);
  flags.frustumCulled=false; world.add(flags);
  for(let i=0;i<5;i++) {
    const f=size.lanes[i], k=f.scale;
    const sx=f.x-5.14*k, fx=f.x+(FINISH+.115)*k;
    posts.rod(0xf6b33c,fx,f.y+.28*k,f.z-.16,.023*k,.61*k,.97,6);
    posts.bud(honey,fx,f.y+.612*k,f.z-.16,.051*k,.051*k,.051*k);
    posts.rod(0xffedbb,sx,f.y+.37*k,f.z-.15,.018*k,.65*k,1,6);
    posts.box(silks[i],sx+.175*k,f.y+.602*k,f.z-.15,.352*k,.187*k,.018);
    posts.box(cream,sx+.155*k,f.y+.602*k,f.z-.137,.087*k,.087*k,.012,.785);
  }
  posts.mesh(world,true);

  const rand=random(7), dummy=new Object3D(), color=new Color();
  const pieces=Array.from({length:68},()=>({
    vx:rand()*8-5.9, vy:rand()*3.4+2, life:1.05+rand()*1.41, seed:rand()*19,
  }));
  const confetti=new InstancedMesh(new OctahedronGeometry(1),
    recessed(new MeshBasicMaterial({toneMapped:false})),pieces.length);
  confetti.frustumCulled=false; world.add(confetti);
  for(let i=0;i<pieces.length;i++) confetti.setColorAt(i,color.set(stripColors[i%5]));

  // Two prewarmed pools, changing stencil ownership at the pane. The light
  // travels in root coordinates, from the well to the moving bell.
  const pulses=Array.from({length:4},()=>({start:new Vector3(),time:2,kind:0}));
  const dest=new Vector3(), p=new Vector3(), mids=[0xff5730,0x72eaff,0xffdb35];
  const pools=[false,true].map(inside=>{
    const mat=new MeshBasicMaterial({toneMapped:false});
    const m=new InstancedMesh(new OctahedronGeometry(1),inside?recessed(mat):mat,36);
    m.frustumCulled=false; m.setColorAt(0,color); root.add(m);
    return m;
  });
  let next=0;
  function hit(hole) {
    const pulse=pulses[next++%pulses.length];
    pulse.time=0; pulse.kind=hole.kind;
    deck.updateMatrix();
    pulse.start.set(hole.x,.024,-hole.s).applyMatrix4(deck.matrix);
  }
  function draw(race,dt,t) {
    wave(race,t);
    const lane=size.lanes[0];
    dest.set(lane.x+(herd.models[0].goat.model.position.x+.34)*lane.scale,
      lane.y+.57*lane.scale,lane.z+.13).multiplyScalar(size.unit);
    dest.y+=size.bias; dest.z+=glass;
    for(let i=0;i<5;i++) {
      const f=size.lanes[i];
      dummy.position.set(f.x+(FINISH+.115)*f.scale,f.y+.567*f.scale,f.z-.15);
      dummy.rotation.set(0,(.22+Math.min(.7,race.party))*Math.sin(t*6+i),0);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix(); flags.setMatrixAt(i,dummy.matrix);
    }
    flags.instanceMatrix.needsUpdate=true;
    for(const m of pools) m.count=0;
    for(const a of pulses) {
      if(a.time>.68) continue;
      a.time+=dt;
      for(let k=0;k<9;k++) {
        const u=(a.time-k*.021)/.402;
        if(u<0 || u>1) continue;
        p.lerpVectors(a.start,dest,u); p.y+=Math.sin(u*Math.PI)*.117;
        const m=pools[p.z<glass?1:0];
        dummy.position.copy(p); dummy.rotation.set(.4,t*6,.785);
        dummy.scale.setScalar((1-k*.1)*.016*size.scale);
        dummy.updateMatrix(); m.setMatrixAt(m.count,dummy.matrix);
        m.setColorAt(m.count++,color.set(k%3?mids[a.kind]:0xfffac7));
      }
    }
    for(const m of pools) {
      m.visible=m.count>0;
      if(m.visible) m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
    confetti.visible=race.winner>=0 && race.party<3.45;
    if(!confetti.visible) return;
    const f=size.lanes[race.winner];
    for(let i=0;i<pieces.length;i++) {
      const bit=pieces[i], age=Math.max(0,race.party-i*.014), u=Math.min(1,age/bit.life);
      dummy.position.set(f.x+(FINISH+bit.vx*age*.83)*f.scale,
        f.y+(.57+age*(bit.vy-age*3.8))*f.scale, f.z+.23+.091*Math.sin(bit.seed+t));
      dummy.rotation.set(t*8+bit.seed,t*6+bit.seed,14*u);
      const k=age>0?(1-u*u)*f.scale:0;
      dummy.scale.set(k*.036,k*.076,k*.016); dummy.updateMatrix();
      confetti.setMatrixAt(i,dummy.matrix);
    }
    confetti.instanceMatrix.needsUpdate=true;
  }
  return { hit, draw };
}
