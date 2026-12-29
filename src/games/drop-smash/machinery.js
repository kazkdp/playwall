import * as T from 'three';
import { batch, finish } from './stage.js';
import { shelf, slope, stock } from './layout.js';
import { shelfStock } from './objects.js';
import { matter } from './palette.js';

const oak=0xc58a56, honey=0xe4af75, dark=0x754326, steel=0xc9d0d4;
const back=-.455, nose=.291;
const dressed=new Set(['paint-bottle','jug','marble-jar','sweets-jar','balloon','eggs','mug','melon']);

// Local rack coordinates, with z=.15 at the eight live slots. Stop the
// dividers and crates short of the front row so hands can come in sideways.
function cabinet(root,L,wood){
  const rack=new T.Group(), frame=batch(), copies=shelfStock(rack);
  const {size,unit,left,top,shelfBase,half:bay}=L;
  const height=(top-shelfBase)/size, depth=nose-back;
  rack.name='Stock cupboard';
  rack.position.set(-(unit+left)/2,shelfBase,L.slots[0].z-.15*size);
  rack.scale.setScalar(size);
  root.add(rack);
  const plank=frame.box;
  plank(0x955d37,0,height/2,back-.011,2*bay,height,.022,7);
  for(const side of [-1,1]){
    plank(oak,side*bay,height/2,back/2,.032,height,-back,6);
    plank(dark,side*(bay-.018),height/2,back+.014,.012,height,.028,6);
  }
  plank(oak,0,height+.011,back/2,2*bay,.022,-back,2);
  plank(oak,0,-.045,.036,2*bay,.05,.48,2,.004);
  for(let i=0;i<4;i++){
    const y=i*shelf;
    const ceiling=i===3?height:y+shelf-.024;
    plank(0xd2995e,0,y-.012,(nose+back)/2,2*bay,.024,depth,8);
    plank(dark,0,y-.025,nose-.013,2*bay,.009,.025,2);
    plank(honey,0,y-.012,nose,2*bay+.01,.024,.018,2,.003);
    for(const x of [-bay,0,bay]){
      const w=x===0 ? .018 : .028;
      plank(0xb27b4b,x,(y+ceiling)/2,(back+.057)/2,w,ceiling-y,.057-back,6);
      plank(honey,x,(y+ceiling)/2,.058,w+.003,ceiling-y,.012,6,.002);
    }
  }

  function crate(x,y,front,rear){
    const w=bay-.048;
    for(const sign of [-1,1]){
      const edge=x+sign*(w/2-.009);
      plank(oak,edge,y+.061,(front+rear)/2,.018,.122,front-rear,2);
      for(const h of [.029,.091])
        frame.pin(dark,edge,y+h,front+.013,.0035,.004,3,Math.PI/2);
    }
    for(const h of [.029,.091]){
      plank(dark,x,y+h-.004,front,w,.051,.016,2);
      plank(honey,x,y+h,front+.005,w,.047,.014,2,.002);
    }
  }
  for(const [i,slot] of L.slots.entries()){
    const x=(slot.x-rack.position.x)/size, y=(slot.y-shelfBase)/size;
    const type=stock[i], spread=(bay-.37)/2;
    if(!dressed.has(type))continue;
    const put=(dx,z,color,lift=0,yaw=0)=>copies.add(type,x+dx,y+lift,z,color,yaw);
    // A brass inset at each pickup, visible even while the slot refills.
    frame.add(new T.TorusGeometry(matter[type].r+.013,.0024,5,24,Math.PI),0xffd588,x,y+.0005,.15,3,Math.PI/2);
    frame.pin(0xffd588,x,y-.012,nose+.01,.005,.003,3,Math.PI/2);
    if(type==='paint-bottle'){
      const dyes=[0xf12695,0x2ac4f3,0xffc624,0x56c75a];
      for(let row=0;row<3;row++){
        const z=-.007-row*.142;
        for(let j=0;j<2;j++){
          const dx=(j?1:-1)*(.081+spread*.78);
          put(dx,z,dyes[(2*i+j+row)%4]);
        }
      }
      crate(x,y,.067,-.365);
    }else if(type==='jug'){
      put(-.043-spread,-.077);
      put(.048+spread,-.303,undefined,0,Math.PI);
    }else if(type==='mug'){
      const pots=[0xffdfad,0x388490,0xb75d48,0x73c7b6,0xf5af69,0x497f96];
      plank(0xc68c55,x,y+.15,-.199,bay-.036,.019,.43,2,.002);
      for(let j=0;j<3;j++){
        const z=.014-j*.135;
        for(const h of [0,.16]){
          put(-.102,z,pots[(j+(h?2:0))%6],h);
          put(.047,z,pots[(j+(h?4:3))%6],h);
        }
      }
    }else if(type==='balloon'){
      crate(x,y,.023,-.427);
      put(-.06-spread,-.08,0xff9643);
      put(.06+spread,-.32,0x72cf4a);
      put(.006,-.20,0xf143a6,.15);
    }else if(type==='marble-jar'){
      put(-.073-spread,-.019);
      put(.076+spread,-.15);
      put(-.071-spread,-.28);
    }else if(type==='sweets-jar'){
      put(-.07-spread,-.07);
      put(.07+spread,-.24);
    }else if(type==='eggs'){
      for(let j=0;j<3;j++)put(j%2?.012:-.01,-.13,undefined,.062*j,j*.05-.05);
    }else if(type==='melon'){
      put(-.042-spread,-.094,undefined,0,.3);
      put(.049+spread,-.325,undefined,0,.7);
    }
  }
  copies.finish();
  frame.finish(rack,wood).name='Slatted oak shelves';
}

export function machinery(root,dock,s){
  const {L}=s, wood=finish(false,L.half), {unit,top,shelfBase,origin,size}=L;
  const z=L.glassZ, low=shelfBase-.07*size, frame=batch();
  cabinet(root,L,wood);
  for(const x of [-unit,0,unit]){
    // Shallow stiles leave both sight lines through the jambs open.
    const w=x===0?2*L.left:.048*size;
    frame.box(oak,x,(top+low)/2,z+.02*size,w,top-low,.063*size,6,.004*size);
    frame.box(dark,x,low+.004*size,z+.021*size,w,.008*size,.063*size,2);
    for(const sign of [-1,1])
      frame.box(sign===1?dark:honey,x+sign*w*.38,(top+low)/2,z+.052*size,.003*size,top-low,.003*size,6);
  }
  frame.box(oak,0,top+.026*size,z+.022*size,2*unit+.048*size,.052*size,.067*size,2,.005*size);
  frame.box(honey,0,top+.009*size,z+.056*size,2*unit,.005*size,.003*size,2);
  frame.finish(root,wood).name='Oak frame and rack';

  // The dock already carries L.size. Keep the top face on the launch
  // slope from the hinge to the front edge, including on deeper ledges.
  const {front,half}=L, rim=half-L.max, tip=-Math.atan(slope);
  const ledge=batch(), run=front*Math.hypot(1,slope);
  const depth=rim*Math.cos(tip);
  ledge.box(honey,0,(slope*front-depth)/2,(front+slope*depth)/2,
    2*half,rim,run,2,rim*.1,tip);
  ledge.box(oak,0,slope*front-depth*.71,front,2*half,depth*.57,rim*.16,2,rim*.06);
  for(const side of [-1,1]){
    const x=side*(half-rim*.5), z=front*.55;
    ledge.box(dark,x,slope*z+rim*.26,z,rim*.64,rim*.56,run*.81,2,rim*.06,tip);
    ledge.box(oak,x,slope*z+rim*.42,z,rim*.56,rim*.66,run*.81,2,rim*.06,tip);
  }
  ledge.finish(dock,wood).name='Launch ledge';

  const p=L.handles.wash, plate=batch();
  plate.add(new T.CylinderGeometry(L.pad*1.45,L.pad*1.55,.02,32),oak,p.x,p.y,p.z-.016,2,Math.PI/2);
  plate.add(new T.TorusGeometry(L.pad*1.08,L.pad*.13,8,28),steel,p.x,p.y,p.z-.006,3);
  plate.finish(root,wood).name='Wash plate';
  const face=batch(), r=L.pad;
  face.add(new T.SphereGeometry(r*.94,24,12,0,2*Math.PI,0,Math.PI/2).scale(1,.55,1),0x25a7ee,0,0,-.004,1,Math.PI/2);
  // A white drop, so the button says what it does.
  const drop=new T.Shape();
  drop.moveTo(0,r*.56);drop.bezierCurveTo(r*.1,r*.3,r*.36,r*.08,r*.36,-r*.14);
  drop.absarc(0,-r*.14,r*.36,0,-Math.PI,true);drop.bezierCurveTo(-r*.36,r*.08,-r*.1,r*.3,0,r*.56);
  face.add(new T.ExtrudeGeometry(drop,{depth:r*.12,bevelEnabled:false,curveSegments:10}),0xffffff,0,0,r*.4,1);
  const button=face.finish(root,wood);
  button.position.copy(p);button.name='wash';
  return ()=>{button.position.z=p.z-(s.pressed.wash||0)*.014;};
}
