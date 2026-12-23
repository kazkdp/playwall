import { Matrix4, Object3D, SphereGeometry } from '@iwsdk/core';
import { carve, surface, brass, honey, bronze, ink, cream, PI, METAL, WOOD, LIT } from './craft.js';
import { ease, clamp } from './round.js';

const paint=[
  [0x81d93d,0x287739,0xd8f772,0xff7834], // Pip
  [0x16c595,0x116355,0x97f369,0xff4257], // Flick
  [0x389858,0x164743,0xb6d64a,0xd52a54], // Baron
  [0xffbc24,0x9a411d,0xffee72,0x0ed4b4],
];
const upper=carve([
  [-.187,.001,.04,.001],[-.169,.078,.044,.044],[-.123,.104,.054,.055],
  [-.082,.101,.049,.048],[-.025,.089,.037,.036],[.007,.093,.035,.034],
  [.034,.103,.039,.037],[.056,.1,.041,.038],[.073,.084,.041,.032],
  [.082,.049,.041,.026],[.085,.001,.04,.001],
]);
const lower=carve([
  [-.18,.001,-.033,.001],[-.158,.088,-.04,.037],[-.098,.099,-.057,.039],
  [-.032,.094,-.069,.033],[.027,.101,-.07,.031],[.059,.091,-.068,.026],
  [.076,.072,-.063,.019],[.082,.001,-.065,.001],
]);

export function crown(b,x,y,z,r,jewel=0xeb1949) {
  b.style=METAL;
  b.cyl(brass,x,y,z,r,.45*r,12);
  b.ring(honey,x,y-.16*r,z,r,.09*r,12,PI/2);
  for (let i=0;i<8;i++) {
    const a=i*PI/4, X=x+r*Math.sin(a), Z=z+r*Math.cos(a);
    b.rock(honey,X,y+.31*r,Z,.38*r,.57*r,.15*r,0,a);
    b.ball(brass,X,y+.83*r,Z,.119*r,.119*r,.119*r,6);
    b.rock(jewel,X,y+.09*r,Z,.15*r,.24*r,.14*r,0,a);
  }
  b.style=0;
}

export function automaton(make,parent,uniforms,id,prize=false) {
  const b=make(), [green,dark,lime,accent]=paint[id], gold=id===3;
  const joints=Array.from({length:18},()=>new Object3D());
  const rig=joints.map(()=>new Matrix4());
  const detail=prize?8:20;
  const lidShell=new SphereGeometry(1,16,6,0,2*PI,0,PI/2);
  const tooth=b.lathe([[0,0],[.96,0],[1,.19],[.61,.77],[.34,.96],[0,1]],7);
  // Telescoping plunger under the throat, measured from the moving head
  // back down to the deck. It sinks into its collar during retreat.
  if (!prize) {
    b.joint=12; b.style=METAL;
    b.cyl(bronze,0,.39,0,.043,.79,12);
    b.cyl(honey,0,.47,0,.036,.69,12);
    for (const y of [.09,.26,.43,.60]) b.cyl(brass,0,y,0,.05,.072,12);
    b.ball(dark,0,.76,0,.063,.24,.059,10);
  }
  // A segmented leather bellows follows the brass collar.
  b.joint=1; b.style=WOOD;
  b.ball(dark,0,.011,-.171,.122,.107,.094,detail);
  b.style=0;
  b.ball(0x62142d,0,.011,-.112,.092,.069,.054,detail);
  b.style=WOOD;
  for (let j=0;j<3;j++) {
    b.joint=13+j;
    b.ball(j%2?dark:green,0,0,0,.102,.088,.093,10);
    b.style=METAL; b.ring(j?bronze:brass,0,0,.019,.092,.009,14);
    b.style=WOOD;
    b.rock(lime,0,.085,.012,.032,.028,.034);
  }
  b.joint=1;
  if (prize) {
    for (let i=0;i<4;i++) {
      b.joint=16+((i>1?1:0)+i)%2;
      b.ball(green,i<2?-.085:.085,-.072,-.20-.09*(i%2),.049,.049,.077,8);
    }
    b.joint=1;
  }
  // Upper and lower shells rotate about a common brass pin.
  b.joint=2; b.style=gold?METAL:WOOD;
  b.put(upper,green);
  b.style=0;
  b.ball(0x751b34,0,.008,-.035,.088,.017,.105,detail);
  b.ball(0xfe735a,0,.005,-.043,.067,.014,.082,10);
  b.joint=3; b.style=WOOD;
  b.put(lower,lime);
  b.style=0;
  b.ball(0x72142f,0,-.041,-.032,.094,.023,.107,detail);
  b.ball(0xbe1c40,0,-.032,-.039,.077,.022,.096,detail);
  for (const side of [-1,1]) {
    b.joint=3; b.style=0;
    b.ball(0xef3c56,side*.026,-.034,-.032,.048,.016,.091,detail);
    b.ball(0xff8274,side*.043,-.022,.015,.012,.003,.02,8);
    for (const top of [true,false]) {
      b.joint=top?2:3;
      for (let i=0;i<5;i++) {
        const z=-.088+i*.036+(top ? .008:0);
        const r=i===4 ? .012:.0095;
        b.put(tooth,cream,side*(i===4 ? .071:.083),top ? .013:-.052,z,r,i===4 ? .035:.026,r,top?PI:0,0,side*.1);
      }
      b.put(tooth,0xfff8dc,side*(top ? .044:.029),top ? .013:-.052,.065,.012,.03,.011,top?PI:0);
    }
    b.joint=2; b.style=WOOD;
    b.ball(green,side*.049,.072,.038,.032,.022,.033,12);
    b.ball(dark,side*.049,.087,.047,.017,.009,.018,10,-.45);
    b.ball(ink,side*.049,.089,.052,.011,.008,.013,9,-.45);
    for (let j=0;j<4;j++) { // hand-painted freckles, rubbed edges and gold inlay
      b.ball(j%2?dark:lime,side*(.068+j*.007),.047+.008*Math.sin(j*4),.074-.004*j,
        .004+j*.0008,.004,.004,6);
      b.ball(j%2?lime:dark,side*.093,.049,-.069+j*.014,.006,.007,.006,6);
    }
    b.ball(lime,side*.029,.063,.069,.017,.003,.007,8,.5);
    // The enamel has worn back to a honey coloured undercoat at the lip.
    b.ball(0xe1a650,side*.054,.027,.081,.01,.0016,.002,7,0,side*.28,.08);
    b.ball(cream,side*.068,.03,.077,.003,.0014,.002,6);
    b.ball(lime,side*.097,.045,.03,.006,.004,.011,7);
    b.joint=1; b.style=WOOD;
    b.ball(green,side*.086,.031,-.125,.043,.069,.069,detail);
    b.ball(accent,side*.101,.041,-.068,.02,.013,.01,8);
    b.style=METAL;
    for (const [r,x,c] of [[.042,.119,bronze],[.036,.128,brass],[.022,.134,honey],[.013,.139,bronze]])
      b.cyl(c,side*x,.019,-.137,r,.01,14,0,0,PI/2);
    b.box(ink,side*.145,.019,-.137,.003,.005,.019,.62);
    // Orbit and eye. Upper lid scales down over the ivory globe.
    const j=side<0?5:8;
    const x=side*.052,y=.187,z=-.122;
    b.style=WOOD;
    b.ball(green,x,y-.036,z-.01,.061,.108,.075,detail);
    b.style=0;
    b.ball(dark,x,y,z+.02,.051,.058,.053,detail);
    b.ball(0xfff5cf,x,y,z+.038,.046,.052,.047,detail+4);
    b.joint=j;
    b.ball(id===0?0x96531b:0x205668,0,0,0,.026,.032,.014,12);
    b.ball(0x171426,0,.001,.004,.021,.028,.013,12);
    b.style=LIT;
    b.ball(0xfffaff,-.008,.013,.015,.008,.009,.004,8);
    b.ball(0xa4efff,.009,-.009,.017,.003,.004,.002,6);
    b.joint=j+1; b.style=WOOD;
    b.put(lidShell,green,0,0,0,.052,.062,.066);
    b.joint=j+2;
    b.ball(dark,0,0,0,.05,.012,.018,10);
    b.ball(gold?bronze:0x302232,0,-.004,.006,.046,.01,.016,10);
  }
  // A wind-up bow with two real holes, and ratchet flanges.
  b.style=METAL; b.joint=4;
  b.cyl(bronze,0,.019,0,.014,.061);
  b.cyl(honey,0,.033,0,.021,.01);
  for (const side of [-1,1]) {
    b.ring(brass,side*.033,.067,0,.032,.011,16);
    b.ring(honey,side*.033,.067,.008,.031,.003,16);
  }
  b.joint=1;
  if (!prize||id===2||gold) crown(b,0,.233,-.152,.039,accent);
  else {
    b.cyl(accent,0,.218,-.165,.044,.022);
    b.cyl(brass,0,.232,-.165,.037,.009);
  }
  b.joint=11;
  b.cyl(brass,0,0,0,.026,.018);
  for (let i=0;i<8;i++) b.box(honey,.027*Math.sin(i*PI/4),0,.027*Math.cos(i*PI/4),.01,.017,.012,0,i*PI/4);
  if (prize) { b.joint=3; b.rock([0xff2374,0x175dff,0xfdb421,0xac59ff][id],0,.005,0,.034,.036,.035); }
  const gild={value:0};
  const model=b.mesh(parent,surface({...uniforms,gild},rig));
  model.frustumCulled=false;
  function pivot(i,x,y,z,rx=0,ry=0,rz=0,sy=1) {
    const o=joints[i];
    o.position.set(x,y,z); o.rotation.set(rx,ry,rz); o.scale.y=sy;
    o.updateMatrix(); rig[i].copy(o.matrix);
  }
  const hinge=new Matrix4().makeTranslation(0,-.015,.143);
  function animate(c,s,dt) {
    const t=s.time, w=prize?0:c.warn, a=c.age;
    const laugh=!prize&&c.mood==='laugh'&&c.phase==='react';
    const sulk=!prize&&c.mood==='sulk'&&c.phase==='react';
    const surprise=!prize&&c.popped?1-ease((t-c.popped)/.48):0;
    const swing=prize&&s.wind>0?Math.sin(s.windAngle):0;
    const k=prize ? .42:c.scale;
    model.visible=prize?s.phase==='prize'&&s.tier===id:
      c.phase!=='hidden';
    if (!model.visible) return;
    gild.value=prize ? 0 : c.gild;
    if (prize) {
      model.position.copy(s.toy); model.rotation.set(0,swing*.29,swing*.102);
      model.scale.setScalar(.42*ease((s.age-.17)/.46));
    } else {
      model.position.set(c.x,c.y,c.z);
      model.scale.setScalar(k);
      model.rotation.set(sulk ? .065*Math.sin(a*12):0,laugh ? .18*Math.sin(26*a):0,
        laugh ? .09*Math.cos(23*a):.026*Math.sin(t*2+id));
    }
    const height=Math.max(.001,(.173+model.position.y)/k);
    pivot(12,0,-height,-.091,0,0,0,height);
    const jaw=prize ? .52+.52*swing : c.jaw;
    pivot(2,0,.015,-.143,-.398*jaw);
    pivot(3,0,.015,-.143,.285*(1-jaw));
    rig[2].multiply(hinge);rig[3].multiply(hinge);
    pivot(4,0,.255,-.17,0,prize?s.windAngle:Math.sin(c.key)*.81);
    pivot(11,0,.249,-.17,0,-c.key);
    for (let j=0;j<3;j++) pivot(13+j,(prize ? 0 : -c.x*(j+1)/3/k)+.014*Math.sin(t*4-j*.7),-.022-.012*j,-.245-j*.099,.1);
    if (prize) {
      pivot(16,0,.018*swing,.04*swing);
      pivot(17,0,-.018*swing,-.04*swing);
    }
    for (const side of [-1,1]) {
      const j=side<0?5:8, x=.052*side;
      let dx=-x*.13,dy=0,nearest=Infinity;
      for (const hand of s.hands) if (hand.valid) {
        const p=hand.p, X=p.x-model.position.x-x*k, Y=p.y-model.position.y-.187*k, Z=p.z-model.position.z+.084*k;
        const d=Math.hypot(X,Y,Z)+.01;
        if (d<nearest) {nearest=d; dx=X/d*.022;dy=Y/d*.021;}
      }
      if (surprise>0) dy-=.01*surprise;
      const eye=joints[j].position, f=eye.z===0?1:1-Math.exp(-dt*18);
      pivot(j,eye.x+(x+dx-eye.x)*f,eye.y+(.187+dy-eye.y)*f,-.042-(dx*dx+dy*dy)*11);
      const blink=clamp((Math.cos(t*2.18+id*1.56+side*.03)-.986)*80);
      const lid=clamp(Math.max(blink,laugh ? .69:!id ? .3:0)+w*.28-surprise*.3);
      pivot(j+1,x,.187,-.084,-1.08+lid*2.5);
      pivot(j+2,x,.239-.021*lid+.011*surprise+.006*Math.sin(t*4+side+id),-.056,
        0,0,side*(w*.56+(sulk?-.51:id===1 ? .28:-.13)));
    }
  }
  return animate;
}
