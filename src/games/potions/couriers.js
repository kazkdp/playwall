import { CatmullRomCurve3, Euler, Matrix4, Quaternion, Vector3 } from '@iwsdk/core';
import { sculpt } from './harvest-art.js';
import { PLUCK, ARRIVE, DEPART } from './harvest-cycle.js';
import { ease, STEM_REACH } from './orchard-flower.js';
import { clearView } from './vines.js';
import { trunkRadius } from './tree-shape.js';

const {min,max,sin,cos,PI}=Math;

function courier() {
  const g=sculpt();
  g.oval(0,.024,-.008,.019,.018,.032,0x2072be,.007,14);
  g.oval(0,.021,.006,.017,.015,.024,0xffdea3,.004,12);
  g.oval(0,.04,.019,.018,.018,.018,0x419de0,0,14);
  g.oval(0,.033,.028,.015,.012,.011,0xfff1c9);
  for(const s of [-1,1]) {
    g.oval(.012*s,.038,.028,.005,.004,.006,0xffad6a);
    g.oval(.011*s,.044,.032,.0037,.0045,.004,0x171a30);
    g.oval(.012*s,.046,.035,.0014,.0016,.001,0xffffff,0,6);
    g.oval(.007*s,.02,-.042,.006,.003,.024,0x224999,-.009);
    g.oval(.004*s,.056,.011,.003,.003,.010,0x3266bb,-.005);
    g.twig([[.005*s,.013,.001],[.005*s,.003,0],[.003*s,0,.004],[.002*s,-.002,0]],.0019,0xc87923);
  }
  g.surface(9,3,(u,v,add)=>{
    add(.006*(1-v)*cos(2*PI*u),.038+.004*(1-v)*sin(2*PI*u)-.003*v,.036+.019*v,0xffb02f,u,v);
  });
  return g.geometry();
}

function fan() {
  const g=sculpt();
  for(let j=0;j<6;j++) g.surface(4,8,(u,v,add)=>{
    const r=sin(PI*v)**.64;
    const l=.058-.003*j;
    add(v*l,.006*r*(1-.5*u)+.006*v*v,.012-j*.004-v*(.009+.007*j)+(u-.5)*r*.016,
      v>.86 ? 0xffefd0 : [0x174780,0x235da3,0x4089dd,0x46ace9,0x6fd2fa,0x9adceb][j],u,v,.7+.36*u);
  });
  return g.geometry();
}

// Every route has a fixed point at each arch, independently of the viewer.
// The whole bird and its cargo use one position at handoff, even during sway.
export function couriers(art,flower,w,h,space,magic,fit,{perch,cargoScale}) {
  const bird=art.batch('Courier',courier()), wing=art.batch('Wing',fan(),2);
  const lane=(w*.5+trunkRadius(w))*.5;
  const high=min((space?.ceilY??1.2)-.104,max(h*.5+.11,.40));
  const p=new Vector3(), tangent=new Vector3(), socket=new Vector3();
  const frame=new Matrix4(), q=new Quaternion(), rot=new Euler(), scale=new Vector3();
  const source=new Vector3(...fit.anchors.PondFlight);
  function arch(s){return new Vector3(s*lane,.091*h,.021);}
  function arc(j,pickup) {
    const s=Math.sign(pickup.x);
    const safe=min(high,pickup.y+.13);
    const highTurn=new Vector3(s*lane,high,.224);
    const enter=[source,arch(1),new Vector3(lane,high,.182)];
    if(s<0) enter.push(new Vector3(0,high,.204),highTurn);
    const approach=pickup.clone();
    approach.y=safe;
    approach.z=min(pickup.z+.15,space?.scanned ? space.z1-.075 : Infinity);
    enter.push(approach,pickup.clone());
    const away=pickup.clone();
    away.y=safe;
    away.z=min(pickup.z+.075,approach.z);
    const exit=[pickup.clone(),away,highTurn];
    if(s>0) exit.push(new Vector3(0,high,.203),new Vector3(-lane,high,.18));
    exit.push(arch(-1),new Vector3(...fit.anchors.WalkFlight),perch);
    j.inbound=new CatmullRomCurve3(enter);
    j.outbound=new CatmullRomCurve3(exit);
  }
  function fly(j,pickup,t,reach) {
    const a=j.trip;
    if(a<0 || a>=ARRIVE+DEPART) return;
    if(!j.inbound) {
      // Aim at the extended tip even while the stalk is still unfurling.
      const target=pickup.clone();
      target.z+=STEM_REACH*(1-reach);
      arc(j,target);
    }
    const leaving=a>=PLUCK;
    const curve=leaving?j.outbound:j.inbound;
    const u=leaving?ease(PLUCK,ARRIVE,a):ease(0,PLUCK-.53,a);
    curve.getPointAt(u,p);
    curve.getTangentAt(u,tangent);
    const lock=leaving ? 1-ease(0,.16,u) : ease(.81,1,u);
    p.lerp(j.pickup??pickup,lock);
    // A brief hover, wings folding around the catch, then a weighted
    // lift and a long glide. Phase stays continuous through the beat.
    const beat=t*27+j.id*4;
    const catchPose=ease(PLUCK-.74,PLUCK-.28,a)*(1-ease(PLUCK,PLUCK+.41,a));
    const glide=leaving ? Math.sin(PI*u)**4 : .5*Math.sin(PI*u)**4;
    // Only change scale behind the arch. Slow the wingbeat amplitude
    // under the awning and back out into the clearing before climbing.
    const far=ease(0,-perch.z,-p.z);
    const miniature=1-(1-cargoScale)*far;
    const lift=ease(ARRIVE,ARRIVE+DEPART,a);
    p.y+=.016*miniature*sin(beat*.45)*(1-lock)*sin(PI*u)+.14*lift*lift;
    p.z+=.31*lift;
    if(leaving && a<ARRIVE) {
      const weight=1-ease(PLUCK,PLUCK+.68,a);
      p.y-=weight*.019*sin(PI*ease(PLUCK,PLUCK+.68,a));
    }
    const k=clearView(p,magic)*ease(0,.55,a)*(1-ease(ARRIVE+.38,ARRIVE+DEPART,a));
    const turn=Math.atan2(tangent.x,tangent.z);
    const yaw=turn+Math.atan2(sin(-turn),cos(turn))*lock;
    q.setFromEuler(rot.set(-.13*tangent.y*(1-lock),yaw,.17*cos(t*5)*sin(PI*u),'YXZ'));
    if(k>.014) {
      bird(p,q,k*miniature);
      frame.compose(p,q,scale.setScalar(k*miniature));
      const stroke=(.23-.35*catchPose+(.61+.22*lock)*sin(beat)*(1-.79*glide)*(1-.75*catchPose))
        *(1-.84*ease(.92,1,far));
      for(const side of [-1,1]) {
        socket.set(side*.015,.032,0);
        wing(socket,[.16*cos(beat),0,side*stroke],[side,1,1],0xffffff,0,frame);
      }
      if(leaving && a<ARRIVE) {
        const lights=magic.berries.value;
        const cargo=lights.at(-1);
        cargo.id=j.id;
        flower.fruit(p,j.hex,k*miniature,1,.16*sin((a-PLUCK)*4.7)*sin(PI*u),0,cargo);
      }
    }
  }
  return fly;
}
