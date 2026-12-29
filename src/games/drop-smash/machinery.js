import * as T from 'three';
import { batch, finish } from './stage.js';
import { perShelf, shelf, slope } from './layout.js';

// Boards are tinted white: the timber pictures carry the colour.
const white=0xffffff, shaded=0xb9b0a8, walnut=10, upright=11, oak=12, glow=14, steel=0xc9d0d4;
// The cupboard is shallow, with nothing behind the front row, so that every
// item stands alone against the dark back.
// Its cheeks stop short of the front row, so that hands come in from the side
// and never hide the wash button.
const back=-.17, nose=.291, cheek=.055, board=.024;

function cabinet(root,L,wood){
  const rack=new T.Group(), frame=batch(), {size,unit,left,top,shelfBase}=L;
  const half=(unit-left)/2/size, height=(top-shelfBase)/size, depth=nose-back, middle=(nose+back)/2;
  rack.name='Stock cupboard';
  rack.position.set(-(unit+left)/2,shelfBase,L.slots[0].z-.15*size);
  rack.scale.setScalar(size);root.add(rack);
  const plank=frame.box;
  plank(white,0,height/2-.03,back-.011,2*half,height+.06,.022,walnut+.13);
  for(const side of [-1,1])plank(white,side*(half-.009),height/2-.03,(back+cheek)/2,.018,height+.06,cheek-back,upright+(side>0?.41:.67));
  plank(white,0,height+.011,middle,2*half,.022,depth,walnut+.29);
  for(let i=0;i<4;i++){
    const y=i*shelf, w=2*half-.036;
    plank(white,0,y-board/2,middle-.008,w,board,depth-.016,walnut+.17*i+.05);
    // A thick pale lip hides the lamp under the front of each shelf.
    plank(white,0,y-.016,nose-.004,w,.036,.02,oak+.21*i+.03,.003);
    if(i)plank(white,0,y-board-.0035,nose-.045,w-.06,.005,.012,glow);
  }
  plank(white,0,height+.004,nose-.004,2*half,.04,.02,oak+.9,.003);
  plank(white,0,height-.0035,nose-.045,2*half-.1,.005,.012,glow);
  plank(shaded,0,-.052,back/2+nose/2-.03,2*half-.036,.056,depth-.06,walnut+.77);
  const cell=2*half/perShelf;
  frame.finish(rack,wood.material({half:half-.018,back,nose:nose-.016,pitch:shelf,cell})).name='Walnut cupboard';
}

export function machinery(root,dock,s,wood){
  const {L}=s, timber=wood.material(), metal=finish(false,L.half), {unit,top,shelfBase,origin,size}=L;
  const z=L.glassZ, low=shelfBase-.07*size, frame=batch();
  cabinet(root,L,wood);
  for(const x of [-unit,0,unit]){
    // Shallow stiles leave both sight lines through the jambs open.
    const w=x===0?2*L.left:.048*size;
    frame.box(white,x,(top+low)/2,z+.02*size,w,top-low,.063*size,upright+.31+.2*x,.004*size);
  }
  frame.box(white,0,top+.026*size,z+.022*size,2*unit+.048*size,.052*size,.067*size,walnut+.52,.005*size);
  frame.finish(root,timber).name='Walnut frame';

  // The dock already carries L.size. Keep the top face on the launch
  // slope from the hinge to the front edge, including on deeper ledges.
  const {front,half}=L, rim=half-L.max, tip=-Math.atan(slope);
  const ledge=batch(), run=front*Math.hypot(1,slope);
  const depth=rim*Math.cos(tip);
  ledge.box(white,0,(slope*front-depth)/2,(front+slope*depth)/2,
    2*half,rim,run,oak+.44,rim*.1,tip);
  ledge.box(shaded,0,slope*front-depth*.71,front,2*half,depth*.57,rim*.16,walnut+.6,rim*.06);
  for(const side of [-1,1]){
    const x=side*(half-rim*.5), z=front*.55;
    ledge.box(white,x,slope*z+rim*.36,z,rim*.64,rim*.76,run*.81,walnut+.36+.2*side,rim*.08,tip);
  }
  ledge.finish(dock,timber).name='Launch ledge';

  const p=L.handles.wash, plate=batch();
  plate.add(new T.CylinderGeometry(L.pad*1.45,L.pad*1.55,.02,32),0x4a4642,p.x,p.y,p.z-.016,3,Math.PI/2);
  plate.add(new T.TorusGeometry(L.pad*1.08,L.pad*.13,8,28),steel,p.x,p.y,p.z-.006,3);
  plate.finish(root,metal).name='Wash plate';
  const face=batch(), r=L.pad;
  face.add(new T.SphereGeometry(r*.94,24,12,0,2*Math.PI,0,Math.PI/2).scale(1,.55,1),0x25a7ee,0,0,-.004,1,Math.PI/2);
  // A white drop, so the button says what it does.
  const drop=new T.Shape();
  drop.moveTo(0,r*.56);drop.bezierCurveTo(r*.1,r*.3,r*.36,r*.08,r*.36,-r*.14);
  drop.absarc(0,-r*.14,r*.36,0,-Math.PI,true);drop.bezierCurveTo(-r*.36,r*.08,-r*.1,r*.3,0,r*.56);
  face.add(new T.ExtrudeGeometry(drop,{depth:r*.12,bevelEnabled:false,curveSegments:10}),0xffffff,0,0,r*.4,1);
  const button=face.finish(root,metal);
  button.position.copy(p);button.name='wash';
  return ()=>{button.position.z=p.z-(s.pressed.wash||0)*.014;};
}
