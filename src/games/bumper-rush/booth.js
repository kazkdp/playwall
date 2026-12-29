import { readout } from './signals.js';
import { CanvasTexture, Group, Shape, ShapeGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { GOLD, INK, IVORY, PALETTE, PI, RED, paint } from './paint.js';
import { GATES } from './course.js';
import { buttons } from './buttons.js';
import { TILT } from './steering.js';

const WOOD = 0xb84a20, DARK = 0x641736, LEMON = 0xffe87f;
const lamps = [0xff2236, 0xffba00, 0x2eff80];
const metals = [0xff8c4c, 0xd2eeff, 0xffdc35];

function star(p, x, y, z, r) {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = PI * .2 * i, d = i%2 ? r*.48 : r;
    if (!i) shape.moveTo(0,d);
    else shape.lineTo(-Math.sin(a)*d,Math.cos(a)*d);
  }
  shape.closePath();
  p.add(new ShapeGeometry(shape),LEMON,x,y,z,false);
}

function cabinet(parent) {
  const p = paint();
  // Rolled awning, fluted posts, lacquered front and projecting worktop.
  p.box(DARK,0,.265,.008,1.1,.15,.064);
  for (let i=0;i<17;i++) {
    const x=(i-8)*.064, col=i%2 ? IVORY : RED;
    p.box(col,x,.328,.041,.064,.076,.115);
    p.ball(col,x,.29,.092,.032,.035,.012,10);
    p.box(col,x,-.329,.015,.064,.15,.081);
  }
  p.box(DARK,0,-.402,.015,1.096,.02,.085);
  p.box(GOLD,0,-.39,.058,1.09,.008,.008);
  p.box(WOOD,0,-.264,.054,1.12,.044,.18);
  p.box(0xffb24b,0,-.244,.054,1.124,.012,.185);
  p.box(GOLD,0,-.277,.146,1.105,.006,.006);
  for (const side of [-1,1]) {
    const x=.502*side;
    p.box(DARK,x,0,.008,.082,.533,.071);
    p.box(RED,x,0,.048,.067,.52,.014);
    for (const edge of [-1,1]) p.box(GOLD,x+edge*.033,0,.057,.006,.51,.009);
    for (let i=0;i<9;i++) {
      const y=-.206+i*.049;
      p.drum(WOOD,x,y,.059,.016,.007,PI/2);
      p.ball(0xffef9c,x,y,.066,.012,.012,.009,8,false);
      p.ball(0xffffff,x-.002,y+.002,.072,.007,.007,.004,8,false);
    }
    for (let j=0;j<3;j++) star(p,side*(.21+.114*j),-.33,.062,.023);
    // Racing pennants hang from the marquee corners.
    for (let i=0;i<4;i++) {
      const px=side*(.435-i*.047), py=.198-.018*Math.sin(i*.9);
      for (let k=0;k<3;k++) for (let l=0;l<3-k;l++) {
        p.box((k+l)%2?INK:IVORY,px+(l-1+k*.5)*.014,py-k*.013,.041,.014,.013,.006,0,false);
      }
    }
  }
  // Dashboard fascia and pinstriping
  p.box(GOLD,0,.256,.112,.942,.125,.033);
  for (let i=0;i<13;i++) {
    const x=(i-6)*.069;
    p.ball(i%2?IVORY:RED,x,.199,.107,.0345,.02,.013,8);
  }
  p.box(INK,0,.256,.132,.928,.111,.016);
  for (let i=0;i<27;i++) {
    const x = (i-13)*.0345;
    p.drum(WOOD,x,.339,.101,.011,.007,PI/2,.011,8);
    p.ball(0xfff7be,x,.339,.108,.007,.007,.006,8,false);
  }
  for (const x of [-.239,.196,.319]) p.box(GOLD,x,.256,.142,.003,.085,.005);
  p.mesh(parent);
}

function helm(parent,fit,world) {
  const p = paint();
  p.box(DARK,0,-.324,.113,.162,.116,.072);
  p.box(GOLD,0,-.324,.152,.151,.104,.009);
  for (const i of [-1,1]) for (const j of [-1,1])
    p.drum(INK,i*.061,-.324+j*.038,.16,.007,.007,PI/2,.007,6);
  p.drum(INK,0,-.35,.161,.048,.073,PI/2);
  const shaft=paint();
  shaft.drum(GOLD,0,0,0,.026,1,PI/2,.026);
  const column=shaft.mesh(parent);
  p.mesh(parent);

  const axis = new Group();
  axis.scale.setScalar(fit.radius/(.145*fit.scale));
  axis.rotation.x = -TILT;
  parent.add(axis);
  const w = paint();
  w.ring(WOOD,0,0,0,.145,.021,0,48);
  w.ring(0xffb447,0,0,.018,.145,.003,0,48);
  for (const side of [0, PI]) {
    w.add(new TorusGeometry(.145,.023,10,12,.86).rotateZ(side-.43),0x103549,0,0,0);
    for (let i=-4;i<=4;i++) {
      const a = side+i*.108;
      w.add(new TorusGeometry(.145,.024,9,2,.035).rotateZ(a-.017),
        Math.abs(i)===4?GOLD:0x3ff2e5,0,0,0);
    }
  }
  for (const a of [0, PI, -PI/2]) {
    const u=Math.cos(a), v=Math.sin(a);
    w.box(GOLD,.077*u,.077*v,0,.122,.042,.017,a);
    w.box(0x852c1e,.079*u,.079*v,.01,.084,.024,.005,a);
    for (const r of [.067,.095,.114]) w.drum(INK,r*u,r*v,.013,.006,.004,PI/2,.006,10);
  }
  w.drum(INK,0,0,0,.054,.038,PI/2,.047,24);
  w.ring(GOLD,0,0,.02,.042,.006,0,28);

  w.box(IVORY,0,.145,.022,.012,.036,.006);
  const wheel=w.mesh(axis), panel=buttons(axis,world);
  function draw(s,control,time) {
    axis.position.set(0,(fit.y-fit.center)/fit.scale,(fit.z-fit.glass)/fit.scale);
    const dy=axis.position.y+.35, dz=axis.position.z-.16;
    column.position.set(0,-.35+dy*.5,.16+dz*.5);
    column.rotation.x=-Math.atan2(dy,dz);
    column.scale.z=Math.hypot(dy,dz);
    wheel.rotation.z=control.angle;
    panel.draw(s,time);
  }
  return {draw,read:panel.read,dispose:panel.dispose};
}

function ranks(parent) {
  // Paint once. Switch UVs between the rank badges without uploading new text.
  const canvas = document.createElement('canvas');
  canvas.width = PALETTE.length*256; canvas.height = 192;
  const g = canvas.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'italic 1000 112px sans-serif';
  const names = ['1ST','2ND','3RD','4TH','5TH','6TH'];
  for (let i=0;i<names.length;i++) {
    g.fillStyle = '#bb2b45'; g.fillText(names[i],128+256*i,111,226);
    g.fillStyle = i ? '#fff6cf' : '#ffdf43'; g.fillText(names[i],128+256*i,100,226);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.repeat.x = 1/names.length;
  const badge = new Mesh(new PlaneGeometry(.115,.086),new MeshBasicMaterial({ map, transparent:true, depthWrite:false }));
  parent.add(badge);
  return badge;
}

export function booth(parent,fit,world) {
  cabinet(parent);
  const wheel = helm(parent,fit,world), badge = ranks(parent), p = paint();
  const message=readout(parent);
  const lights = lamps.map((col,i) => {
    const x = -.418+i*.069;
    const lamp = paint();
    lamp.drum(GOLD,x,.256,.144,.033,.012,PI/2);
    lamp.drum(0x080b19,x,.256,.151,.03,.009,PI/2);
    lamp.ball(col,x,.256,.158,.025,.025,.016,14,false);
    lamp.ball(IVORY,x-.007,.266,.171,.008,.005,.004,8,false);
    return lamp.mesh(parent);
  });
  const dots = PALETTE.map((col,i) => {
    const y=.296-i*.016;
    p.box(0x685177,-.031,y,.143,.354,.004,.004);
    const dot = paint();
    dot.ball(IVORY,0,y,.149,.008,.008,.005,10,false);
    dot.ball(col,0,y,.153,.0065,.0065,.006,10,false);
    return dot.mesh(parent);
  });
  for (const d of GATES.slice(0,-1)) {
    const x=-.208+.35*d/GATES.at(-1);
    for (let row=0;row<6;row++)
      p.box(0x83d9d4,x,.215+row*.016,.146,.003,.009,.003,0,false);
  }
  p.box(IVORY,.15,.25,.148,.004,.077,.005);
  for (let i=0;i<4;i++) for (let j=0;j<4;j++)
    p.box((i+j)%2?IVORY:0x080812,.156+i*.01,.262+j*.01,.15,.01,.01,.006,0,false);

  const cups = metals.map((col,i) => {
    const cup = paint(), x=.349+i*.043;
    for (const side of [-1,1]) cup.ring(col,side*.014,.008,0,.007,.0025,0,10);
    cup.drum(col,0,.008,0,.008,.022,0,.016);
    cup.drum(col,0,-.008,0,.004,.016);
    cup.drum(col,0,-.017,0,.014,.006,0,.009);
    cup.ring(IVORY,0,.019,0,.015,.002,PI/2);
    const m = cup.mesh(parent);
    m.position.set(x,.258,.16);
    return m;
  });
  p.mesh(parent);
  function draw(s, control, time) {
    wheel.draw(s,control,time);
    const showing=message(s);
    for (let i=0;i<3;i++) {
      const active = s.checkpoint>0 ? i<=s.sector : i===s.light;
      lights[i].visible=!showing;
      lights[i].material.color.setScalar(active ? 1.4 : .26);
      const earned = i < s.trophies;
      cups[i].material.color.setScalar(earned ? 1.55 : i === s.heat ? .57+.22*Math.sin(6*time) : .13);
      cups[i].rotation.y = earned ? .36*Math.sin(4*time) : 0;
    }
    for (let i=0;i<dots.length;i++) {
      dots[i].position.x = -.208+.35*Math.max(0,Math.min(1,s.cars[i].d/s.length));
      dots[i].scale.setScalar(s.cars[i].stun ? 1.6+.4*Math.sin(40*time) : 1);
    }
    const end = s.phase === 'finish';
    badge.material.map.offset.x = (s.rank-1)/dots.length;
    badge.position.set(.2575,.256,.155);
    badge.scale.setScalar(end ? 1+.11*Math.sin(12*s.age) : 1);
  }
  return {draw, read:wheel.read, dispose:wheel.dispose};
}
