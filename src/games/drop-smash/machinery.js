import * as T from 'three';
import { batch, finish, gold, cobalt, ivory } from './stage.js';
import { ramp, rampY, columns, stock, shelfY, clamp } from './layout.js';
const wood=0xd89447, edge=0x995026, maple=0xf3c878, dark=0x784025;
const turn=Math.PI/2;
function wheel(b,r,spokes) {
  b.add(new T.TorusGeometry(r,.012,8,32),gold,0,0,0,3);
  b.pin(gold,0,0,0,.025,.041,3,turn);
  for(let i=0;i<spokes;i++) b.box(dark,0,0,0,r*2,.015,.019,2,.005,0,0,i*Math.PI/spokes);
}
function grip(b,x,y,z,c,r=.036) {
  b.pin(gold,x,y,z-.025,r*.62,.048,3,turn);
  b.ball(c,x,y,z,r);
  b.add(new T.TorusGeometry(r*.83,r*.083,6,24),gold,x,y,z+.52*r,3);
}

export function machinery(root,s) {
  const oak=finish(false), fixed=batch(), gates=[];
  const {handles:knobs,tray}=s.L;
  function link(batch,a,b,r,color=gold) {
    const v=new T.Vector3().subVectors(b,a);
    const g=new T.CylinderGeometry(r,r,v.length(),12);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    batch.add(g,color,...a.clone().lerp(b,.5).toArray(),3);
  }
  for(let j=0;j<stock.length/columns.length;j++) {
    const y=shelfY(j);
    for(let i=0;i<columns.length;i++){
      const [x,z]=columns[i];
      fixed.pin(wood,x,y-.011,z,.08,.017,2);
      fixed.pin(dark,x,y-.021,z,.072,.005,2);
      fixed.pin(cobalt,x,y-.003,z,.065,.008,1);
      fixed.add(new T.TorusGeometry(.073,.005,6,24),gold,x,y,z,3,turn);
      fixed.pin(gold,x-.069,y-.023,z,.012,.019);
      if(i>0) {
        const [xx,zz]=columns[i-1];
        fixed.box(edge,(x+xx)/2-.07,y-.021,(z+zz)/2,.023,.023,.19,2,.008,0,Math.atan2(x-xx,z-zz));
      }
      if(i===0||i===columns.length-1) {
        if(j) fixed.pin(gold,x-.075,y+.082,z,.008,.213);
        else fixed.ball(gold,x-.075,y+.005,z,.014);
      }
    }
  }
  // Barrel-staved chute, rising outer cheeks and countersunk rivets.
  const slope=-Math.atan(.42), length=ramp.end-ramp.near, d=ramp.near+length/2;
  for(let i=-2;i<=2;i++) fixed.box(i%2?wood:maple,ramp.x+i*.067,rampY(d)-.014,-d,
    .066,.03,length*1.084,2,.006,slope);
  for(const side of [-1,1]){
    const x=ramp.x+side*(ramp.half+.011);
    fixed.box(wood,x,rampY(d)+.024,-d,.026,.107,length*1.075,2,.009,slope);
    fixed.box(gold,x,rampY(d)+.082,-d+.021,.026,.009,length*1.067,3,.003,slope);
    for(let i=0;i<5;i++) {
      const k=.224+i*.112;
      fixed.pin(gold,x,rampY(k)+.017,-k,.009,.031,3,0,turn);
    }
  }
  fixed.box(edge,ramp.x,rampY(ramp.near)+.015,-ramp.near,.353,.087,.022,2,.009);
  fixed.pin(gold,ramp.x,rampY(ramp.gate),-ramp.gate,.012,.405,3,0,turn);
  for(let i=-1;i<=1;i++) {
    const b=batch();
    b.box(edge,0,.061,0,.101,.132,.018,2,.006);
    b.box(wood,0,.071,.012,.092,.082,.014,2,.006);
    b.pin(gold,0,.078,.027,.021,.01,3,turn);
    b.pin(gold,0,.002,0,.017,.09,3,0,turn);
    const leaf=b.finish(root,oak);
    leaf.position.set(ramp.x+i*.106,rampY(ramp.gate),-ramp.gate);
    gates.push(leaf);
  }
  const gate=batch();
  const extension=knobs.gate[0]-.233;
  gate.box(wood,0,.102,.076,.032,.257,.038,2,.012,.64);
  if(extension) link(gate,new T.Vector3(0,.20,.15),new T.Vector3(extension,.218,.16),.016);
  gate.pin(gold,0,.015,0,.031,.046,3,0,turn);
  grip(gate,extension,.218,.16,0xe73e29,.043);
  const handle=gate.finish(root,oak);
  handle.position.set(.233,knobs.gate[1]-.218,knobs.gate[2]-.16);
  const b=batch(), len=tray.pivot-tray.near;
  for (let i=-2;i<=2;i++) b.box(i%2?maple:wood,i*.062,-.013,len*.5,.061,.025,len,2,.005);
  for(const j of [-1,1]) {
    b.box(edge,j*tray.half,.009,len*.5,.015,.063,len,2,.005);
    b.pin(gold,j*tray.half,0,0,.02,.02,3,0,turn);
  }
  b.box(edge,0,.003,len,.32,.056,.024,2,.007);
  b.pin(gold,0,.003,0,.009,.368,3,0,turn);
  b.box(wood,-.045,.036,len+.021,.12,.02,.042,2,.009);
  const handleX=knobs.tip[0]-tray.x;
  if(Math.abs(handleX+.045)>.001) link(b,new T.Vector3(-.045,.045,len+.026),new T.Vector3(handleX,.066,len+.032),.012);
  grip(b,handleX,.066,len+.032,0xe66c25);
  const pan=b.finish(root,oak);
  pan.position.set(tray.x,tray.y,-tray.pivot);
  const fly=batch(), crank=batch(), wash=batch();
  wheel(fly,.06,4);
  fly.pin(cobalt,0,0,.022,.036,.032,1,turn);
  for (const k of [-1,1]) fly.box(ivory,k*.009,0,.039,.009,.032,.003,1,.001);
  wheel(crank,.066,3);
  grip(crank,0,.052,.034,0x0d9d92,.029);
  wash.box(wood,0,-.049,-.016,.023,.1,.026,2,.007);
  grip(wash,0,0,0,0x23bdd0);
  const slow=fly.finish(root,oak), lift=crank.finish(root,oak), rinse=wash.finish(root,oak);
  slow.position.fromArray(knobs.slow); lift.position.fromArray(knobs.lift); rinse.position.fromArray(knobs.rinse);
  for(const m of [slow,lift,rinse]) {
    const {x,y,z}=m.position;
    fixed.pin(gold,x,y,z-.054,.011,.102,3,turn);
    fixed.box(dark,x+Math.sign(x)*.009,y,z-.109,.04,.052,.025,2,.009);
  }
  // Short brackets run outboard, leaving the middle free to look down.
  for(const m of [lift,rinse]) {
    const {x,y,z}=m.position;
    link(fixed,new T.Vector3(x,y,z-.108),new T.Vector3(-.404,y,-.304),.011);
  }
  link(fixed,new T.Vector3(...knobs.slow).add(new T.Vector3(0,0,-.11)),
    new T.Vector3(.266,rampY(.343),-.343),.011);
  link(fixed,new T.Vector3(tray.x+tray.half,tray.y,-tray.pivot),new T.Vector3(.283,rampY(.44),-.44),.011);
  fixed.finish(root,oak).name='Orchard oak and brass';
  return function update(dt) {
    for(let i=0;i<3;i++) {
      const target=s.full||s.lane===i?s.gate:0;
      gates[i].rotation.x+=(-2.16*target-gates[i].rotation.x)*clamp(dt*29);
    }
    pan.rotation.x=-s.tip*.87;
    handle.rotation.x+=(.73*s.lever-handle.rotation.x)*clamp(dt*18);
    slow.rotation.z+=(-turn*(1-s.speed)-slow.rotation.z)*clamp(dt*11);
    lift.rotation.z=-s.lift*Math.PI*3.3;
    rinse.position.y=knobs.rinse[1]-(s.wash>=0 ? .052*Math.max(0,1-s.wash*1.5):0);
  };
}
