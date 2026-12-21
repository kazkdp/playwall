import { InstancedMesh, Object3D, Vector4 } from '@iwsdk/core';
import { enamel } from './model.js';
import { center, width, propX, scroll, smooth, surface, LIP } from './race.js';

const red=0xf23f3b, gold=0xffbc34, white=0xfff4d5, brown=0xad4b24, blue=0x078baa, navy=0x103351;
const pi=Math.PI;

function hull(batch,parent,mat) {
  // Marine enamel surround with a brass rail and a shell medallion.
  const b=batch();
  b.shine=.47;
  b.box(navy,0,-.065,LIP,.817,.133,.034);
  b.box(0x07829a,0,-.065,LIP+.016,.804,.091,.011);
  b.box(gold,0,-.113,LIP+.022,.805,.005,.005);
  b.box(white,0,-.026,LIP+.022,.805,.006,.005);
  b.rod(gold,-.396,-.003,LIP,.396,-.003,LIP,.011,12);
  b.box(navy,0,-.131,LIP-.168,.817,.016,.369);
  for(let i=-7;i<=7;i++) {
    const x=i*.05;
    b.box(i%2?blue:0x32c5c0,x,-.068,LIP+.023,.043,.043,.003,0,0,pi/4);
    b.ball(white,x,-.068,LIP+.026,.006,.006,.003,7);
  }
  for(const side of [-1,1]){
    b.cyl(0xce6231,side*.384,-.047,LIP,.031,.183);
    b.cyl(gold,side*.384,.024,LIP,.033,.037);
    b.ball(gold,side*.384,.053,LIP,.023);
    for(let i=0;i<3;i++) b.cyl(white,side*.384,-.023-i*.048,LIP,.032,.021);
  }
  b.cyl(navy,0,-.064,LIP+.032,.058,.014,.058,20,pi/2);
  b.ring(gold,0,-.064,LIP+.042,.055,.006,24);
  for(let i=-3;i<=3;i++) {
    const a=i*.32;
    b.ball(gold,.021*Math.sin(a),-.087+.023*Math.cos(a),LIP+.044,.009,.024,.006,8,0,0,-a);
  }
  return b.mesh(parent,mat);
}

function marker(b,kind) {
  b.shine=.38;
  if(kind==='buoy') {
    b.cyl(red,0,.013,0,.045,.068,.023,14);
    b.cyl(white,0,.019,0,.033,.016,.028,14);
    b.ring(gold,0,.054,0,.012,.004,12,0,0,0);
    b.ring(red,0,.009,0,.042,.005,14,pi/2);
  } else if(kind==='gate') {
    b.box(navy,0,.032,0,.152,.074,.048);
    for(let j=-2;j<=2;j++) b.box(j%2?white:red,j*.028,.036,.026,.026,.064,.009,0,0,-.24);
    for(const side of [-1,1]) {
      b.ball(gold,side*.077,.055,0,.014);
      b.box(gold,side*.045,.091,0,.05,.009,.015,0,0,.52*side);
      b.box(gold,side*.045,.116,0,.05,.009,.015,0,0,-.52*side);
    }
  } else if(kind==='mill') {
    for(const side of [-1,1]){
      b.ring(brown,side*.064,0,0,.096,.011,18,0,pi/2);
      b.ring(gold,side*.069,0,0,.092,.004,18,0,pi/2);
    }
    for(let j=0;j<10;j++){
      const a=j*pi*.2;
      b.rod(brown,0,0,0,0,.095*Math.cos(a),.095*Math.sin(a),.007);
      b.box(j%2?0xe98a37:tileRed,0,.101*Math.cos(a),.101*Math.sin(a),.163,.028,.023,a);
    }
    b.cyl(gold,0,0,0,.024,.184,.024,14,0,0,pi/2);
  }
}
const tileRed=0xbd4024;

function finish(b) {
  for(const side of [-1,1]){
    for(let j=0;j<7;j++) b.cyl(j%2?white:red,.377*side,j*.05,0,.022,.05);
    b.ball(gold,.377*side,.344,0,.036);
    // Short, outboard flags leave the sight line and jet clear.
    for(let row=0;row<3;row++) for(let col=0;col<4;col++)
      b.box((row+col)%2?navy:white,side*(.341-.036*col),.295-row*.034-.009*Math.sin(col),.009*Math.cos(col),.037,.036,.014,0,side*.13);
  }
}

// Deform the island to the same bend as the canal. The pose describes
// the centre and the linear and quadratic terms through both ends.
function island(batch,parent,base) {
  const b=batch(), pose=new Vector4();
  b.ball(0xe6b26d,0,-.01,0,.061,.05,.47,20);
  b.ball(0x76bf50,0,.025,0,.054,.037,.396,16);
  for(let j=-2;j<=2;j++){
    b.rock(0x0c886a,0,.07,j*.083,.043,.043,.068);
    b.rock(j%2?white:red,.013,.103,j*.083,.028,.027,.028);
    const z=j*.15;
    for(const side of [-1,1])
      b.box(0xffed52,.169+side*.021,.01,z,.061,.008,.018,0,-side*.61);
  }
  const mesh=b.mesh(parent,enamel({...base,pose:{value:pose}},`
    p.x=p.x*pose.z+p.z*(pose.x+p.z*pose.y);
    p.z=min(p.z,.319-pose.w);
  `));
  return {mesh,pose};
}

export function route(batch,parent,base,mat) {
  const bow=hull(batch,parent,mat), fork=island(batch,parent,base);
  const tape=batch(); finish(tape);
  const line=tape.mesh(parent,mat);
  const pool={};
  for(const kind of ['buoy','gate','mill']){
    const b=batch();
    marker(b,kind);
    const count=kind==='buoy'?3:2;
    const mesh=new InstancedMesh(b.geometry(),mat,count);
    mesh.frustumCulled=false;
    parent.add(mesh);
    pool[kind]=mesh;
  }
  const stick=batch();
  stick.cyl(white,0,.043,0,.012,.129,.012,8);
  stick.cyl(red,0,.06,0,.013,.043,.013,8);
  stick.ball(gold,0,.11,0,.018,.018,.018,7);
  const poles=new InstancedMesh(stick.geometry(),mat,12);
  poles.frustumCulled=false;
  parent.add(poles);
  const temp=new Object3D();
  const submit=mesh=>{temp.updateMatrix(); mesh.setMatrixAt(mesh.count++,temp.matrix);};
  const pools=[pool.buoy,pool.gate,pool.mill,poles];
  return {
    update(race,t) {
      const cam=scroll(race), near=cam-LIP, c=race.course;
      bow.position.x=center(race,near);
      bow.scale.x=(width(race,near)+.049)/.408;
      bow.position.y=surface(race,near);
      fork.mesh.visible=false;
      line.position.z=cam-c.length;
      line.visible=line.position.z> -2.38;
      for(const m of pools) m.count=0;
      for(const p of c.props){
        const z=cam-p.s;
        if (z< -2.8 || z>(p.side ? .78 : .31)) continue;
        const x=propX(race,p);
        if (p.type==='fork') {
          const mid=center(race,p.s), l=center(race,p.s-.47), r=center(race,p.s+.47);
          fork.mesh.visible=true;
          fork.mesh.position.set(x,0,z);
          fork.pose.set((l-r)/.94,(l+r-2*mid)/(.47*.94),race.mirror*p.side,z);
        }
        const m=pool[p.type];
        if(!m) continue;
        temp.position.set(x,p.type==='mill' ? .088 : .005*Math.sin(t*6+p.s),z);
        temp.rotation.set(p.type==='mill'?t*3:0,0,p.type==='buoy'?.12*Math.sin(t*4):0);
        temp.scale.setScalar(1-smooth((z-.135)/.141));
        submit(m);
      }
      temp.rotation.set(0,0,0);
      for(let s=Math.ceil((cam-.27)/.57)*.57;s<cam+2.6;s+=.57) {
        if (Math.abs(s-c.length)<.22) continue;
        for(let sign=-1;sign<=1;sign+=2){
          temp.position.set(center(race,s)+sign*(width(race,s)+.024),surface(race,s),cam-s);
          temp.scale.setScalar(1-smooth((cam-s-.148)/.122));
          submit(poles);
        }
      }
      for(const m of pools) {m.visible=m.count>0; m.instanceMatrix.needsUpdate=true;}
    },
    dispose(){ for(const m of pools) m.dispose(); },
  };
}
