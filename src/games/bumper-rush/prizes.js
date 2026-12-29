import { RUN, deck, slope } from './flight.js';
import { BoxGeometry, Shape, ShapeGeometry } from 'three';
import { GOLD, INK, IVORY, PI, paint } from './paint.js';

// The same silhouettes are stamped into the 3D tokens and the button atlas.
// Coordinates are measured from the centre, with Y up.
export const BADGES = {
  zap: {color:0x9722eb, name:'ZAP', shapes:[
    [[-4,19],[13,19],[3,5],[14,5],[-9,-21],[-4,-4],[-14,-4]],
  ]},
  guard: {color:0x008bbd, name:'GUARD', shapes:[
    [[0,19],[17,13],[15,-4],[10,-12],[0,-20],[-10,-12],[-15,-4],[-17,13]],
  ]},
  pulse: {color:0xe43868, name:'PULSE', shapes:[
    Array.from({length:16},(_,i)=>{
      const r=i%2?10:21;
      return [r*Math.cos(i*PI/8),r*Math.sin(i*PI/8)];
    }),
  ]},
};

export function prize(type) {
  const p=paint(), {color,shapes}=BADGES[type];
  p.drum(GOLD,0,0,0,.074,.022,PI/2,.074,24);
  p.ring(IVORY,0,0,.012,.068,.005,0,28);
  p.drum(INK,0,0,.012,.064,.007,PI/2,.064,24);
  p.drum(color,0,0,.017,.059,.006,PI/2,.059,24);
  for (const path of shapes) {
    const shape=new Shape();
    path.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x*.00235,y*.00235));
    shape.closePath();
    p.add(new ShapeGeometry(shape),IVORY,0,0,.021,false);
  }
  for (let j=0;j<8;j++) p.ball(IVORY,.072*Math.sin(j*PI/4),.072*Math.cos(j*PI/4),.013,.004,.004,.004,6,false);
  p.ball(IVORY,-.036,.039,.022,.009,.003,.002,6,false);
  return p.mesh();
}

export function buildCone(p,x,z,k) {
  p.box(INK,x,.008,z,.083,.016,.08);
  p.box(0xff6020,x,.016,z,.077,.011,.074);
  for (let i=0;i<5;i++) {
    const r=.036-i*.0057;
    p.drum(i%2 ? IVORY : 0xff5210,x,.02+(.5+i)*.022*k,z,r,.022*k,0,r-.0057,12);
  }
}

export function cones() {
  const p=paint();
  for (const j of [0,-1,1]) buildCone(p,j*.049,j?.022:-.035,j?.75:1.14);
  return p.mesh();
}

export function glove() {
  const p=paint();
  p.drum(INK,0,.007,0,.084,.014,0,.084);
  p.drum(GOLD,0,.016,0,.078,.012,0,.074);
  for (let i=0;i<4;i++) p.ring(0xd5edff,0,.024+.012*i,0,.028,.005,PI/2);
  p.drum(0xb50d2b,0,.075,0,.047,.045,0,.049);
  p.drum(IVORY,0,.078,0,.048,.019,0,.049);
  p.ball(0xff1738,0,.13,0,.07,.063,.058,16);
  p.ball(0xd30a28,.05,.111,.035,.031,.039,.026,10);
  p.ball(0xff9789,-.026,.163,.04,.018,.007,.006,10,false);
  p.ball(0x800c26,0,.112,.055,.033,.004,.003,8);
  return p.mesh();
}

export function gum() {
  const p=paint();
  p.ball(0xa50d68,0,.006,0,.093,.009,.112,16);
  p.ball(0xff47b8,0,.013,0,.087,.012,.104,16);
  for (let j=0;j<8;j++) {
    const a=j*PI/4;
    p.ball(0xff53b2,.07*Math.sin(a),.009,.089*Math.cos(a),.031,.008,.032,10);
  }
  for (const [x,z,r] of [[-.041,.022,.03],[.026,-.04,.042],[.03,.042,.014]]) {
    p.ball(0xff67c3,x,.017,z,r,r,r,12);
    p.ball(0xffedf9,x-r*.43,.017+r*.65,z+r*.57,r*.26,r*.14,r*.14,8,false);
  }
  return p.mesh();
}

export function ramp() {
  const p=paint();
  // Rolled turquoise launch deck with illuminated chevrons and striped curbs.
  for (let i=0;i<16;i++) {
    const u=(i+.5)/16, y=deck(u), z=RUN*(1-u), tilt=slope(u);
    const length=RUN/16/Math.cos(tilt)+.0003;
    p.box(0x072948,0,y/2,z,.208,y+.001,RUN/16);
    p.add(new BoxGeometry(.21,.006,length).rotateX(tilt),
      i%2 ? 0x00769e : 0x006690,0,y+.002,z);
    for (const side of [-1,1]) {
      p.add(new BoxGeometry(.017,.013,length).rotateX(tilt),
        Math.floor(i/2)%2 ? 0xffc32e : INK,.10*side,y+.006,z);
      p.add(new BoxGeometry(.006,.005,length).rotateX(tilt),
        0x74ffff,.086*side,y+.006,z,false);
    }
  }
  for (const u of [.19,.46,.72]) for (const side of [-1,1]) {
    const arrow=new BoxGeometry(.092,.004,.022).rotateY(-side*.55).rotateX(slope(u));
    p.add(arrow,0xbaffff,.034*side,deck(u)+.011,RUN*(1-u),false);
  }
  p.box(0xfffbbb,0,deck(1)+.006,0,.212,.012,.013,0,false);
  return p.mesh();
}
