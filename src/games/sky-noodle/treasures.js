import { Vector3 } from '@iwsdk/core';
import { Sculpt, GOLD, LIGHT, GLASS } from './sculpt.js';
import { TAU, ease } from './flight.js';

const gold=0xffbb3e, coral=0xff6562;

// All five objects hang from the same attachment point at the top.
function bell(b) {
  b.oval([0,-.023,0],[.019,.019,.019],gold,GOLD);
  b.oval([0,-.03,0],[.0198,.002,.0198],0xff6046);
  b.oval([0,-.039,0],[.014,.004,.014],gold,GOLD);
  b.oval([0,-.044,0],[.006,.007,.006],0x74ffdb,LIGHT);
  b.sweep([[0,0,0,.002],[0,-.002,0,.002],[0,-.006,0,.002],[0,-.009,0,.002]],gold,GOLD);
  b.sweep([[0,-.045,0,.002],[0,-.052,0,.005],[.002,-.066,0,.007],[.002,-.069,0,.009]],coral);
}
function star(b) {
  for(let k=0;k<5;k++) {
    const a=k*TAU/5, x=Math.sin(a),y=Math.cos(a);
    b.sweep([[0,-.032,0,.013],[x*.014,-.032+y*.014,0,.013],
      [x*.019,-.032+y*.019,0,.004],[x*.032,-.032+y*.032,0,.002]],gold,GOLD,7,6,.71);
  }
  b.oval([0,-.032,0],[.013,.013,.011],0xfff391,LIGHT);
  b.oval([0,-.032,.011],[.004,.004,.004],0xffffff,LIGHT);
}
function blossom(b) {
  for(let j=0;j<5;j++){
    const a=j*TAU/5;
    for(const side of [-1,1]){
      const t=a+side*.21;
      b.oval([.016*Math.sin(t),-.031+.016*Math.cos(t),0],[.0078,.015,.005],
        j%2?0xff9ba9:0xffb5c8,GLASS,[0,0,-t],8);
    }
    b.oval([.009*Math.sin(a),-.031+.009*Math.cos(a),.006],[.002,.002,.002],0xffec8b,LIGHT,[0,0,0],6);
  }
  b.oval([0,-.031,.001],[.01,.01,.009],gold,GOLD);
}
function lantern(b) {
  b.oval([0,-.026,0],[.017,.022,.017],0xff7433,LIGHT);
  for(let i=0;i<8;i++) {
    const a=i*TAU/8,x=Math.cos(a),z=Math.sin(a);
    b.sweep([[.01*x,-.006,.01*z,.0009],[.021*x,-.017,.021*z,.0006],
      [.021*x,-.035,.021*z,.0006],[.01*x,-.046,.01*z,.001]],gold,GOLD,4,6);
  }
  for(const h of [-.006,-.046])b.oval([0,h,0],[.012,.004,.012],gold,GOLD);
  b.oval([0,-.053,0],[.004,.005,.004],0x66ffec,GLASS);
  b.oval([0,-.064,0],[.004,.009,.004],coral);
}
function feather(b) {
  b.sweep([[0,0,0,.0016],[-.01,-.04,0,.002],[.027,-.051,0,.001],[.024,-.073,0,0]],gold,GOLD);
  for(let j=0;j<7;j++)for(const s of [-1,1]){
    const x=.0027*j-.003,y=-.009-.0069*j;
    b.sweep([[x,y,0,.002],[x+s*.008,y-.002,0,.005],[x+s*.015,y-.009,0,.004],
      [x+s*.014+.004,y-.016,0,0]],j%2?0x62e9e2:0x88abff,GLASS,6,5,.53);
  }
}
const build={flower:blossom,bell,star,lantern,feather};
export function treasure(parent,material,kind) {
  const b=new Sculpt();
  build[kind](b);
  const m=b.mesh(parent,material);
  m.name=kind; m.visible=false;
  return m;
}

export function keepsakes(rig,head,mat) {
  const gifts={},jaw=new Vector3(),palm=new Vector3();
  for(const kind of Object.keys(build)) gifts[kind]=treasure(rig,mat,kind);
  let last=null;
  return s=>{
    const p=s.play;
    const sleeping=s.mode==='perch' && s.sleepy>.44 && (s.cuddle>.3 || s.sky===1);
    const kind=p.gift || (s.prizeSize>.001?'bell':sleeping?'star':'');
    if(last) last.visible=false;
    if(!kind) return;
    head.updateMatrix();
    const item=last=gifts[kind], t=s.time;
    jaw.set(0,-.49,.951).applyMatrix4(head.matrix);
    let size=s.prizeSize;
    item.rotation.set(0,0,.33*Math.sin(t*7)+.16*s.vel.x);
    if(p.gift) {
      const lift=ease((p.deposit-1.79)/1.03);
      palm.copy(s.guide); palm.y+=(.073+lift*.117)*s.scale;
      item.position.lerpVectors(jaw,palm,p.handover);
      item.position.y+=.034*Math.sin(p.handover*Math.PI)*s.scale;
      item.rotation.z*=1-p.handover;
      item.rotation.y=.35*Math.sin(t*4)*p.handover+TAU*lift;
      size=p.carrying*(1-ease((p.deposit-2.06)/.82));
    } else if(s.prizeSize>.001) item.position.lerpVectors(s.prize,jaw,s.carried);
    else {
      item.position.set(.37,-.53,.56).applyMatrix4(head.matrix);
      item.rotation.z=-.31;
      size=ease((s.sleepy-.44)/.5)*.67;
    }
    item.position.z=Math.min(s.ceiling+.052,item.position.z);
    item.visible=size>.002;
    item.scale.setScalar(size*s.scale);
  };
}
