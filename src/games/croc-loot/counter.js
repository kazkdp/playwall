import { TAU, PI, brass, honey, bronze, cream, ink, METAL, WOOD, LIT } from './craft.js';
import { ease } from './round.js';

export function counter(make,parent,mat,s) {
  const {depth:d,chest, bell}=s.table;
  const b=make(), front=d+.32;
  const wood=0x913b22, dark=0x4e2030, teal=0x11625f, red=0xda2541;
  // Brass-bound uprights frame the cut through the real wall. Convert
  // the aperture into table coordinates even when the table is off centre.
  const {width,height,scale,x:offset,y:level}=s.table;
  const railY=(height*.5-level)/scale;
  const half=width*.5/scale, mid=-offset/scale;
  for (const side of [-1,1]) {
    const x=mid+side*half;
    const y=(side*height*.5-level)/scale;
    b.style=WOOD;
    b.cyl(dark,x,-level/scale,.014,.026,height/scale+.062,10);
    b.cyl(wood,mid,y,.014,.026,2*half+.064,12,0,0,PI/2);
    b.style=METAL;
    b.cyl(honey,mid,y-side*.017,.032,.004,2*half,6,0,0,PI/2);
    for (const end of [-1,1]) {
      const Y=(end*height*.5-level)/scale;
      b.cyl(bronze,x,Y,.011,.056,.055,8,PI/2);
      b.cyl(brass,x,Y,.039,.043,.014,8,PI/2);
      b.rock(teal,x,Y,.05,.028,.034,.019);
      b.cyl(brass,x,Y-end*.071,.014,.03,.025,10);
    }
    for (let i=-3;i<=3;i++) {
      b.ball(honey,x,-level/scale+i*height/scale*.105,.038,.007,.007,.006,6);
    }
  }
  b.style=WOOD;
  b.box(dark,0,-.212,front/2,.941,.075,front);
  for (let i=0;i<8;i++) {
    b.box([0xc76632,0xae4829,0xb65323][i%3],0,-.186,(i+.5)*front/8,.92,.026,front/8-.0018);
  }
  // Lacquered rails, inlaid lane ovals, brass screws, scalloped apron.
  for (const side of [-1,1]) {
    b.box(wood,side*.462,-.176,front/2,.034,.072,front);
    b.cyl(brass,side*.462,-.14,front/2,.009,front,8,PI/2);
    for (let j=0;j<5;j++) b.cyl(honey,side*.462,-.134,(j+.5)*front/5,.007,.01,8);
  }
  // One broad lacquered carriage with flanking brass slide rails.
  b.ball(0x59212a,0,-.172,d-.119,.283,.004,.209,32);
  b.ball(0x175152,0,-.17,d-.119,.271,.004,.198,32);
  b.style=METAL;
  for (const side of [-1,1]) {
    b.box(brass,.187*side,-.164,(d-.04)*.5,.011,.009,d-.04);
    for (let i=0;i<6;i++) b.cyl(honey,.187*side,-.158,(d-.04)*(i+.5)/6,.007,.005,8);
  }
  b.cyl(bronze,0,-.159,d-.154,.156,.02,32);
  b.cyl(ink,0,-.144,d-.154,.146,.016,32);
  b.style=WOOD;
  b.box(teal,0,-.223,front,.941,.086,.022);
  for (let j=-9;j<=9;j++) {
    const x=.049*j;
    b.box(j%2?red:cream,x,-.238,front+.011,.049,.058,.014);
    b.cyl(j%2?red:cream,x,-.267,front+.011,.024,.014,10,PI/2);
  }
  b.style=METAL;
  b.cyl(brass,0,-.184,front+.016,.012,.96,12,0,0,PI/2);
  for (let i=-8;i<=8;i++) b.ball(honey,i*.055,-.199,front+.023,.006,.006,.006,7);
  // Open coffer. The curved lid is hinged on the far side so it never
  // masks a player's view into the centre mouth.
  const z=chest.z;
  b.style=WOOD;
  b.box(ink,0,-.161,z,.261,.028,.135);
  for (const side of [-1,1]) {
    b.box(wood,side*.135,-.136,z,.018,.098,.161);
    for (let j=0;j<3;j++) b.box(j%2?0x852639:0xb83132,0,-.17+j*.033,z+side*.076,.277,.031,.014);
    b.style=METAL;
    for (const x of [-.107,.107]) {
      b.box(brass,x,-.137,z+.084,.026,.093,.01);
      b.cyl(honey,x,-.132,z+.093,.005,.012,9,PI/2);
    }
    b.box(brass,0,-.093,z+side*.076,.286,.014,.021);
    b.box(brass,.135*side,-.093,z,.017,.015,.153);
    b.ring(brass,.145*side,-.135,z,.022,.006,12,0,PI/2);
    b.style=WOOD;
  }
  b.box(bronze,0,-.184,z+.085,.287,.012,.01);
  b.style=METAL;
  b.cyl(honey,0,-.121,z+.092,.034,.012,8,PI/2);
  b.cyl(bronze,0,-.121,z+.1,.028,.008,8,PI/2);
  b.rock(0x1efdc2,0,-.121,z+.109,.017,.023,.012);
  const lid=make();
  for (let j=0;j<8;j++) {
    const a=(j+.5)*PI/8;
    lid.style=WOOD;
    lid.box(j%2?0x872524:0xb93a2c,0,.054*Math.sin(a),.076*(1-Math.cos(a)),.276,.032,.018,-a);
    lid.style=METAL;
    for (const x of [-.109,.109]) lid.box(brass,x,.06*Math.sin(a),.076-.082*Math.cos(a),.027,.034,.018,-a);
  }
  const top=lid.mesh(parent,mat);
  top.position.set(0,-.091,z-.074);
  // Clock with an enamel sector, three signal lights and a real pointer.
  const cx=-.404,cy=.295,cz=.032;
  b.at(cx,0,0);
  if (railY>cy+.125) b.rod(bronze,0,cy+.115,cz,0,railY,cz,.005);
  else b.cyl(bronze,0,railY,.034,.016,.038,10,PI/2);
  for (const [r,Z,col] of [[.104,0,bronze],[.098,.013,brass],[.088,.018,ink],[.079,.021,0x134456]])
    b.cyl(col,0,cy,cz+Z,r,.018,40,PI/2);
  b.ring(honey,0,cy,cz+.027,.091,.004,36);
  b.ring(brass,0,cy+.116,cz,.022,.006);
  for (let j=0;j<30;j++) {
    const a=j*TAU/30;
    b.box(j>=25?0xff534a:cream,.069*Math.sin(a),cy+.069*Math.cos(a),cz+.031,
      j%5 ? .004:.008,j%5 ? .009:.016,.006,0,0,-a);
  }
  const hand=make();
  hand.rock(honey,0,.026,0,.01,.046,.006);
  hand.cyl(red,0,0,.008,.013,.014,14,PI/2);
  const needle=hand.mesh(parent,mat); needle.position.set(cx,cy,cz+.046);
  const lights=[];
  for (let i=-1;i<=1;i++) {
    const x=i*.056, y=cy-.114+.012*Math.abs(i);
    b.cyl(bronze,x,y,cz,.026,.026,16,PI/2);
    b.ring(brass,x,y,cz+.012,.021,.004);
    const lamp=make(); lamp.at(cx,0,0); lamp.style=LIT;
    lamp.ball([0xff364f,0xffbf18,0x42ff67][i+1],x,y,cz+.019,.018,.018,.014,10);
    lights.push(lamp.mesh(parent,mat));
  }
  // Push bell on a lacquered pedestal.
  const call=make();
  call.style=WOOD;call.cyl(dark,0,-.064,0,.076,.026,24);
  call.style=METAL;call.cyl(brass,0,-.047,0,.072,.011,24);
  call.put(call.lathe([[.064,-.044],[.067,-.035],[.056,-.032],[.049,-.01],[.033,.006],[.012,.014],[0,.014]],22),brass);
  call.cyl(bronze,0,.023,0,.008,.026);
  for (let i=0;i<12;i++) {
    const a=i*.43;
    call.ball(cream,.061*Math.sin(a),-.027,.061*Math.cos(a),.004,.004,.004,6);
  }
  call.rock(cream,-.05,-.026,.033,.012,.006,.008,0,-.49,.41);
  call.ball(red,0,.036,0,.024,.012,.024,12);
  const bellMesh=call.mesh(parent,mat);bellMesh.position.copy(bell);
  b.at(); b.mesh(parent,mat);
  return ()=>{
    const t=s.time, prize=s.phase==='prize';
    needle.rotation.z=-TAU*s.elapsed/30;
    lights.forEach((m,i)=>{m.visible=s.phase==='count'?i<s.lights:s.phase==='play'&&s.combo>=2+i*2;});
    top.rotation.x=-2.94+(prize?1.14*ease(s.age/.45):.035*Math.sin(3*t));
    bellMesh.visible=prize;
    bellMesh.scale.setScalar(prize?ease(s.age/.42):.001);
    bellMesh.rotation.z=.085*Math.sin(t*6);
    if (prize) {
      const a=ease((s.age-.15)/.72);
      s.toy.x=.247*ease((s.age-.52)/.68)+.047*Math.sin(s.windAngle*.5)*ease(s.wind*3);
      s.toy.y=-.109+.132*a+.091*Math.sin(a*PI)-.135*ease((s.age-.74)/.6)
        +(s.wind>0 ? .015*Math.abs(Math.sin(s.windAngle)):0);
      s.toy.z=z+.004+.038*Math.sin(s.windAngle*.37);
      s.key.x=s.toy.x; s.key.y=s.toy.y+.134; s.key.z=s.toy.z-.071;
    }
  };
}
