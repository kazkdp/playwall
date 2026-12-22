import * as T from 'three';
import { batch, finish, gold, cobalt, ivory } from './stage.js';
import { stock, shelfY } from './layout.js';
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
  const oak=finish(false), fixed=batch(), shelves=[];
  const {handles:knobs,tray,slots,columns}=s.L;
  // One shallow, wall-backed cabinet. Every bottle faces the room.
  const mid=(columns[0][0]+columns.at(-1)[0])/2;
  const width=columns.length*.176+.028;
  fixed.box(edge,mid,-.30,-.69,width+.024,.938,.043,2,.012);
  fixed.box(cobalt,mid,-.30,-.664,width-.018,.892,.016,1,.007);
  for(const side of [-1,1]) {
    const x=mid+side*width/2;
    fixed.box(wood,x,-.30,-.589,.023,.942,.211,2,.009);
    fixed.pin(gold,x,-.3,-.487,.008,.928);
    fixed.ball(gold,x,.17,-.487,.017);
  }
  for(let j=0;j<stock.length/columns.length;j++) {
    const y=shelfY(j);
    fixed.box(wood,mid,y-.023,-.56,width,.033,.208,2,.007);
    fixed.box(gold,mid,y-.022,-.454,width,.007,.005,3);
    for(const [x,z] of columns) {
      fixed.pin(dark,x,y-.007,z,.078,.009,2);
      fixed.pin(cobalt,x,y-.003,z,.069,.007,1);
      fixed.add(new T.TorusGeometry(.073,.004,6,24),gold,x,y,z,3,turn);
    }
  }
  fixed.box(edge,mid,-.844,-.614,width,.177,.072,2,.013);
  // One rail and one carriage for both surfaces. Each shelf pivots at
  // its wall edge, with deep sockets for the specimen on the right.
  const frame=s.L.sections[0][3]/s.L.scale;
  const boxX=(slots[0].x+slots[1].x)/2, base=slots[0].y;
  const trackY=tray.y-.046;
  fixed.box(edge,0,trackY,-.695,frame*2+.06,.069,.04,2,.01);
  fixed.box(gold,0,trackY,-.665,frame*2+.04,.016,.018,3,.004);
  const cart=batch();
  for(const sign of [-1,1]) {
    const x=sign*tray.half;
    cart.box(wood,x,tray.rows*.229/2-.032,-.67,.033,tray.rows*.229+.055,.045,2,.008);
    cart.ball(gold,x,tray.rows*.229-.008,-.668,.025);
    cart.pin(gold,x,-.045,-.636,.037,.039,3,turn);
    cart.pin(cobalt,x,-.045,-.611,.023,.015,1,turn);
  }
  const carriage=cart.finish(root,oak);
  carriage.name='Ten-place carriage';
  for(let row=0;row<tray.rows;row++){
    const platform=batch(), len=tray.pivot-tray.front;
    const dw=2*tray.half/tray.cols;
    for(let j=0;j<tray.cols;j++) {
      const x=-tray.half+dw*(j+.5);
      platform.box(j%2 ? maple:wood,x,-.016,len*.5,dw-.002,.032,len,2,.006);
      platform.pin(0x155087,x,.0005,.104,.072,.003,1);
      platform.add(new T.TorusGeometry(.074,.004,5,24),gold,x,.002,.104,3,turn);
    }
    platform.box(edge,0,-.013,len,2*tray.half+.01,.042,.024,2,.006);
    platform.box(gold,0,-.011,len+.013,2*tray.half-.009,.006,.004,3);
    for(const sign of [-1,1]){
      platform.box(edge,sign*tray.half,.013,len*.5,.017,.063,len,2,.005);
      platform.pin(gold,sign*tray.half,0,0,.023,.025,3,0,turn);
    }
    shelves.push(platform.finish(root,oak));
  }

  // Open loading wells. The raised signs show a flat bar and a stair
  // profile, using the same side order as the two playing surfaces.
  fixed.box(edge,boxX,base+.318,-.683,.749,.946,.052,2,.019);
  fixed.box(cobalt,boxX,base+.322,-.647,.708,.895,.035,1,.012);
  for(const slot of slots) {
    const {x,y,z,side}=slot;
    const band=side<0 ? 0x16c6bc:0xffa82e;
    fixed.box(wood,x,y-.026,z,.332,.056,.344,2,.012);
    fixed.box(0x102f51,x,y+.004,z,.28,.012,.288,1,.009);
    fixed.box(band,x,y+.02,z+.152,.324,.048,.032,1,.006);
    fixed.add(new T.TorusGeometry(.11,.01,6,32),band,x,y+.018,z,1,turn);
    for(const k of [-1,1]) fixed.box(gold,x+k*.152,y+.045,z,.012,.087,.33,3,.005);
    for(let j=0;j<4;j++) {
      const h=side<0 ? .036:.044+j*.032;
      fixed.box(band,x+(j-1.5)*.055,y+.096+h/2,-.609,.055,h,.041,1,.003);
    }
  }
  // The smaller amber knob releases one. The red lever opens the whole
  // carriage. Raised ×1 and ×10 marks stay legible without textures.
  function quantity(y,ten){
    const x=boxX-.152, z=-.609;
    for(const sign of [-1,1]) fixed.box(ivory,x,y,z,.018,.094,.023,1,.003,0,0,.785*sign);
    fixed.box(ivory,x+.092,y,z,.02,.115,.023,1,.003);
    fixed.box(ivory,x+.079,y+.04,z,.046,.019,.023,1,.003,0,0,.59);
    if(ten) for(const sign of [-1,1]){
      fixed.box(ivory,x+.194+sign*.042,y,z,.018,.117,.023,1,.006);
      fixed.box(ivory,x+.194,y+sign*.05,z,.089,.017,.023,1,.005);
    }
  }
  const levers=['gate','tip'].map((key,i)=>{
    const [x,y,z]=knobs[key], b=batch();
    quantity(y,i===0);
    fixed.pin(gold,x,y,-.603,.092,.046,3,turn);
    b.pin(dark,0,0,-.089,.022,.22,2,turn);
    grip(b,0,0,0,i ? 0xffaa21:0xe6362b,i ? .056:.074);
    const mesh=b.finish(root,oak);
    mesh.position.set(x,y,z);
    return mesh;
  });
  const fly=batch(), crank=batch(), wash=batch();
  wheel(fly,.062,4);
  fly.pin(cobalt,0,0,.022,.038,.032,1,turn);
  for(const k of [-1,1]) fly.box(ivory,k*.011,0,.039,.009,.037,.003,1,.001);
  wheel(crank,.068,3);
  grip(crank,0,.052,.034,0x0d9d92,.029);
  wash.pin(gold,0,0,-.061,.02,.116,3,turn);
  grip(wash,0,0,0,0x23bdd0,.05);
  const slow=fly.finish(root,oak), lift=crank.finish(root,oak), rinse=wash.finish(root,oak);
  slow.position.fromArray(knobs.slow);
  lift.position.fromArray(knobs.lift);
  rinse.position.fromArray(knobs.rinse);
  for(const m of [slow,lift,rinse]){
    const {x,y,z}=m.position;
    fixed.pin(gold,x,y,z-.054,.011,.102,3,turn);
  }
  for(const side of [-1,1]){
    for(const y of [trackY,base+.64]){
      const anchor=side===1 ? boxX:mid;
      fixed.box(edge,(anchor+side*frame)/2,y,-.706,Math.abs(anchor-side*frame)+.064,.045,.024,2,.006);
      fixed.box(cobalt,side*frame,y,-.696,.074,.099,.032,1,.007);
      fixed.pin(gold,side*frame,y,-.672,.015,.026,3,turn);
    }
  }
  fixed.finish(root,oak).name='Wall cabinet and loading wells';
  return function update(){
    const r=s.rack;
    carriage.position.set(r.x,tray.y,0);
    for(const [i,m] of shelves.entries()){
      m.position.set(r.x,tray.y+i*.229,-tray.pivot);
      m.rotation.x=r.single ? 0 : -r.opening*.4;
    }
    levers.forEach((m,i)=>{m.position.z=knobs[i?'tip':'gate'][2]-(r.single===!!i ? .058*r.opening:0);});
    slow.rotation.z=-turn*(1-s.speed);
    lift.rotation.z=-s.lift*Math.PI*3.3;
    rinse.position.y=knobs.rinse[1]-(s.wash>=0 ? .052*Math.max(0,1-s.wash*1.5):0);
  };
}
