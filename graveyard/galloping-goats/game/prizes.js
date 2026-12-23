import { pickup } from './pickup.js';
import { Color, InstancedMesh, MeshBasicMaterial, Object3D, SphereGeometry } from '@iwsdk/core';
import { PRIZES } from './challenge.js';
import { clamp, REST } from './layout.js';

const ink=0x371e32, velvet=0x782038, cream=0xfff2cf, red=0xf4363d;
const metals=[0xffbd2c,0xc0e5ff,0xe37a44];
const enamel=[0xb51b37,0x2562b8,0x126559];
const TAU=Math.PI*2;

function star(b,x,y,z,r,paint) {
  const base=b.vertex(x,y,z+.015,paint);
  for (let i=0;i<10;i++) {
    const a=TAU*i/10, d=i%2?r*.49:r;
    b.vertex(x-d*Math.sin(a),y+d*Math.cos(a),z,paint,null,i%2?.68:1);
  }
  for (let i=0;i<10;i++) b.face(base,base+i+1,base+1+(i+1)%10);
}

// Small enamel rosettes. The podium itself shows the metal and star
// count. Winning a place adds its sculpted kid, ribbon and signature hat.
function rosette(root,batch,i) {
  const b=batch(), metal=metals[i], band=enamel[i];
  const fur=[0xffedc1,0x9aadc5,0xf09a4c][i];
  for(const side of [-1,1]) {
    b.box(band,side*.153,-.398,-.08,.207,.359,.036,side*.26);
    b.box(metal,side*.21,-.481,-.052,.042,.171,.01,side*.26);
  }
  for(let j=0;j<18;j++) {
    const a=j*TAU/18;
    b.bud(metal,.363*Math.cos(a),.363*Math.sin(a),0,.097,.097,.061);
  }
  b.rod(band,0,0,.029,.394,.082,1,32,0,Math.PI/2);
  b.ring(cream,0,0,.078,.362,.013,0,true,32);
  for(const side of [-1,1]) {
    b.beam(ink,[side*.135,.146,.15],[side*.218,.338,.137],.068,.7,9);
    b.beam(0x854124,[side*.218,.338,.137],[side*.189,.468,.091],.048,.04,9);
    b.oval(fur,side*.259,.066,.16,.142,.068,.06,side*(i===2?-.36:.38));
    b.bud(0xff9892,side*.285,.054,.206,.08,.033,.018,side*(i===2?-.36:.38));
  }
  b.oval(fur,0,-.009,.162,.249,.238,.156);
  b.oval(cream,0,-.127,.273,.15,.111,.075);
  b.oval(ink,0,-.102,.345,.052,.032,.027);
  for(const side of [-1,1]) {
    b.oval(ink,side*.112,.002,.306,.045,.064,.029);
    b.bud(0xffffff,side*.112-.009,.026,.33,.017,.016,.01,0,0,0,false);
    b.bud(0xff8780,side*.174,-.062,.267,.039,.018,.015);
    b.beam(ink,[0,-.14,.344],[side*.045,-.161,.341],.008);
    b.beam(ink,[side*.045,-.161,.341],[side*.074,-.136,.336],.008);
    b.bud(cream,.062*side,.185,.247,.068,.055,.043);
  }
  b.bud(cream,0,.184,.266,.067,.079,.058);
  if (i===0) {
    b.rod(metal,0,.263,.222,.119,.077,1.21,14);
    for (let j=-1;j<=1;j++) {
      b.rod(metal,.103*j,.353,.244,.063,.147,.04,6,-j*.25);
      b.bud(cream,.12*j,.419,.244,.022,.022,.022);
    }
    b.box(red,0,.293,.364,.058,.058,.023,.785);
  } else if (i===1) {
    for(const side of [-1,1]) b.bud(0x79cfff,.079*side,.245,.26,.091,.07,.06,side*.42);
    b.bud(metal,0,.25,.292,.043,.045,.045);
  } else star(b,-.112,.209,.34,.115,metal);
  for (let j=0;j<3-i;j++) star(b,(j-1+i*.5)*.112,-.312,.105,.055,cream);
  // A turned metal back with an enamel hoof print for close inspection.
  b.rod(metal,0,0,-.089,.386,.04,1,32,0,Math.PI/2);
  b.ring(cream,0,0,-.109,.329,.012,0,true,32);
  b.rod(band,0,0,-.111,.302,.01,1,28,0,Math.PI/2);
  for(const side of [-1,1]) {
    b.oval(cream,side*.082,0,-.117,.066,.162,.017,side*.22);
    b.bud(metal,side*.23,0,-.121,.021,.021,.012);
  }
  const mesh=b.mesh(root);
  mesh.name=PRIZES[i]+' goat rosette';
  return mesh;
}

export function prizes(root,deck,size,glass,batch,world,head) {
  const {width,height,unit}=size, y=height*.5, z=glass+.035;
  const k=Math.min(.111,unit*1.12), mounts=batch(), toys=[];
  const seats=[0,-1.05,1.05];
  mounts.round(ink,0,y+.233*k,z-.036,k*3.28,k*.44,.04,.012);
  mounts.round(velvet,0,y+.26*k,z-.029,k*3.2,k*.39,.038,.009);
  mounts.box(metals[0],0,y+.464*k,z-.018,k*3.12,.004,.022);
  for(let i=0;i<3;i++) {
    const x=seats[i]*k, cy=y+(i===0?.923:.791)*k;
    mounts.rod(ink,x,cy,z-.024,k*.465,.028,1,26,0,Math.PI/2);
    mounts.ring(metals[i],x,cy,z-.01,k*.421,k*.042,0,true,30);
    mounts.rod(enamel[i],x,cy,z-.012,k*.382,.01,1,26,0,Math.PI/2);
    star(mounts,x,cy,z-.005,k*.249,metals[i]);
    for(let j=0;j<3-i;j++) {
      mounts.bud(metals[i],x+(j-1+i*.5)*k*.166,y+.28*k,z-.006,k*.057,k*.057,k*.057);
    }
    toys.push({x,cy,mesh:rosette(root,batch,i)});
  }
  mounts.mesh(root);

  // The last bulb on the top rail lights up beside a swinging brass bell.
  const lamps=25, bulb=new SphereGeometry(.0074,8,5);
  const lights=new InstancedMesh(bulb,new MeshBasicMaterial({toneMapped:false}),lamps);
  const dummy=new Object3D(), color=new Color();
  const span=width-.143;
  for(let i=0;i<lamps;i++) {
    dummy.position.set(-span*.5-.013+span*i/(lamps-1),y,z-.009);
    dummy.updateMatrix();
    lights.setMatrixAt(i,dummy.matrix);
    lights.setColorAt(i,color);
  }
  root.add(lights);
  const brass=batch();
  brass.bud(ink,0,0,0,.03,.031,.015);
  brass.bud(0xf3971e,0,.004,.01,.016,.018,.016);
  brass.rod(metals[0],0,-.002,.01,.02,.025,.68,14);
  brass.ring(cream,0,-.014,.01,.02,.002);
  brass.bud(metals[0],0,-.018,.01,.006,.006,.006);
  const bell=brass.mesh(root);
  bell.position.set(span*.5+.026,y,z);

  // A light runs up the same two chevrons inlaid in the deck. There is
  // only one action to learn, also used to replay and to resume after idle.
  const guide=batch();
  for(const side of [-1,1]) guide.beam(0xfff3b6,[side*.031,0,0],[0,0,-.012],.003,.96);
  const arrow=guide.mesh(deck);
  const grip=pickup(root,world,head,size,glass,toys,z,k);
  function draw(state,dt,t,hands) {
    const {race,collection}=state;
    const idle=race.phase==='waiting' || race.phase==='paused' || race.phase==='party';
    const u=(t*1.37)%1;
    arrow.visible=idle && state.machine.ready>=0;
    arrow.position.set(0,.003,-REST-.048-u*.053);
    arrow.scale.setScalar(Math.sin(u*Math.PI));
    arrow.material.color.setScalar(2.3);
    const progress=lamps*race.clock/race.duration;
    for (let i=0;i<lamps;i++) {
      const glint=race.phase==='waiting' ? 1-((i+lamps-t*7%lamps)%lamps)/lamps : 0;
      const light=race.phase==='waiting'?glint**9:clamp(progress-i);
      color.set(0x692536).lerp(lit,light);
      lights.setColorAt(i,color);
    }
    lights.instanceColor.needsUpdate=true;
    bell.rotation.z=race.clock===race.duration ? .32*Math.sin(t*17) : 0;
    for(let i=0;i<3;i++) {
      const {x,cy,mesh}=toys[i];
      mesh.visible=collection.includes(PRIZES[i]);
      if(!mesh.visible || PRIZES[i]===grip.state.prize) continue;
      mesh.position.set(x,cy,z);
      mesh.scale.setScalar(k);
    }
    grip.draw(dt,t,hands,race.phase==='racing');
  }
  const lit=new Color(0xfff69b);
  return {...grip,draw};
}
