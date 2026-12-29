import * as T from 'three';
import { batch, finish } from './stage.js';
import { bezel, shelf, slope } from './layout.js';

const oak=0xa9682f, honey=0xd59a55, dark=0x744321, steel=0xc9d0d4;

// The wooden unit on the wall: one frame, a rack on the left, the opening on
// the right with its deep ledge, and one round wash button on the post between.
export function machinery(root,dock,s){
  const {L}=s, wood=finish(false), {unit,top,shelfBase,origin,size}=L;
  const z=L.glassZ, low=shelfBase-.05, frame=batch();
  // The middle post is shallow, so it never hides the landing.
  for(const x of [-unit,0,unit])
    frame.box(oak,x,(top+low)/2,x?z+.05:z+.012,bezel,top-low,x?.12:.044,2,.006);
  frame.box(oak,0,top+bezel/2,z+.05,2*unit+bezel,bezel,.13,2,.006);
  frame.box(oak,-unit/2,low,z+.05,unit,bezel,.12,2,.006);
  // Panel under the ledge closes the opening down to the frame's foot.
  frame.box(honey,origin.x,(origin.y-.07+low)/2,z+.004,unit-bezel,origin.y-.07-low,.02,2,.003);
  frame.box(dark,-unit/2,(top+low)/2,z-.004,unit-bezel,top-low,.012,2);
  const depth=.27*size+.02;
  for(let i=0;i<4;i++){
    const y=shelfBase+i*shelf*size;
    frame.box(honey,-unit/2,y-.011,z+depth/2,unit-bezel,.022,depth,2,.004);
    frame.box(oak,-unit/2,y+.012,z+depth,unit-bezel,.03,.012,2,.003);
  }
  frame.finish(root,wood).name='Oak frame and rack';

  const ledge=batch(), run=L.front*Math.hypot(1,slope), tip=-Math.atan(slope), w=2*L.half;
  ledge.box(honey,0,slope*L.front/2-.026,L.front/2,w+.1,.052,run,2,.006,tip);
  for(const side of [-1,1])
    ledge.box(oak,side*(L.max-.012),slope*L.front/2+.02,L.front*.55,.024,.04,L.front*.8,2,.006,tip);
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
