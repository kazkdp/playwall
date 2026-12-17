import { CatmullRomCurve3, Euler, Matrix4, Quaternion, Vector3 } from '@iwsdk/core';
import { sculpt } from './harvest-art.js';
import { PLUCK, ARRIVE, DEPART } from './harvest-cycle.js';
import { ease, STEM_REACH } from './orchard-flower.js';
import { clearView } from './vines.js';
import { trunkRadius } from './wall-fit.js';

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
export function couriers(art,flower,w,h,space,magic,fit) {
  const {perch,cargoScale}=fit.destination;
  const bird=art.batch('Courier',courier()), wing=art.batch('Wing',fan(),2);
  const lane=(w*.5+trunkRadius(w))*.5;
  const high=min((space?.ceilY??1.2)-.104,max(h*.5+.11,.40));
  const p=new Vector3(), tangent=new Vector3(), socket=new Vector3();
  const frame=new Matrix4(), q=new Quaternion(), rot=new Euler(), scale=new Vector3();
  const source=new Vector3(...fit.roost.nest);
  const launch=new Vector3(...fit.anchors.rightFlight);
  const perchedSize=min(1.25,max(.78,fit.roost.scale*2.10));
  const landingSize=min(.92,.62+w*.16);
  // Lift out over the channel, then circle back along the bank to
  // the mooring post. Both eyes see the full delivery in the opening.
  const homeward=new CatmullRomCurve3([perch,
    new Vector3(perch.x-.04*w,perch.y+.13*h,perch.z-.035),
    new Vector3(perch.x*.62,.16*h,perch.z*1.2),new Vector3(0,.18*h,perch.z*1.27),
    new Vector3(source.x*.68,.15*h,perch.z),
    new Vector3(source.x-.072,source.y+.095,source.z-.16),source]);
  // Past the threshold the wetland aperture and per-eye Home mask
  // already protect the view. Fading against the full room approach
  // there would hide the perched bird on a Pocket wall.
  const distant={...magic,home:null};
  function visibility(at) {
    const room=clearView(at,magic);
    const back=ease(.098,-.095,at.z)*(1-ease(0,.28,magic.homeReach.value));
    return back ? room+(clearView(at,distant)-room)*back : room;
  }
  const facing=-.93;
  function show(size,beat,stroke,fold,turn=0) {
    if(size<.014) return;
    bird(p,q,size,0xffffff,turn);
    frame.compose(p,q,scale.setScalar(size));
    for(const side of [-1,1]) {
      socket.set(side*.015,.032,0);
      const flap=stroke*(1-fold)-.31*fold;
      wing(socket,[.16*cos(beat)*(1-fold),side*1.01*fold,side*flap],
        [side*(1-.19*fold),1,1],0xffffff,0,frame);
    }
  }
  function rest(t,listening) {
    // Keep both feet on the lip. A look towards the vines interrupts
    // the occasional tuck of the beak into the shoulder.
    const preen=ease(.89,.997,cos(t*.58))*(1-magic.harvestFocus.value);
    const glance=.26*sin(.91*t)*ease(-.24,.53,sin(1.35*t));
    const tilt=.035*sin(2.47*t)+.32*preen;
    p.copy(source);
    q.setFromEuler(rot.set(tilt,facing,.048*sin(t*2.14),'YXZ'));
    show(perchedSize*visibility(p),0,0,1,listening ? -.62 : glance+.91*preen);
  }
  function returnHome(t,a,outbound) {
    const u=ease(.72,DEPART,a);
    homeward.getPointAt(u,p);
    homeward.getTangentAt(u,tangent);
    const rise=ease(.48,.98,a),settle=ease(DEPART-.64,DEPART,a);
    const aim=Math.atan2(tangent.x,tangent.z);
    // Keep the arrival orientation through handover, then turn on
    // the loop before lifting. Wrap the angle along the shorter arc.
    const pitch=tangent.y;
    outbound.getTangentAt(1,tangent);
    const incoming=Math.atan2(tangent.x,tangent.z);
    const swivel=1-ease(.1,.72,a);
    const yaw=aim+Math.atan2(sin(incoming-aim),cos(incoming-aim))*swivel
      +Math.atan2(sin(facing-aim),cos(facing-aim))*settle;
    const dip=.13*sin(PI*ease(0,.49,a));
    q.setFromEuler(rot.set(dip-.13*(pitch*(1-swivel)+tangent.y*swivel)*(1-settle),yaw,.13*sin(PI*u),'YXZ'));
    const size=landingSize+(perchedSize-landingSize)*ease(.56,1,u);
    const beat=t*21, glide=sin(PI*u)**4;
    show(size*visibility(p),beat,.19+.68*sin(beat)*(1-.88*glide),1-rise+settle);
  }
  // Reserve the open water on the right. Keep the carried vial well
  // beyond the back row while crossing the wall and approaching the boat.
  const low=1-ease(.4,.55,h);
  const passX=.334*w;
  const passY=.114*h+.029;
  const bank=min(1.57,max(0,2.92-3.05*h));
  function arc(j,pickup) {
    const s=Math.sign(pickup.x);
    const safe=min(high,pickup.y+.13);
    const highTurn=new Vector3(s*lane,high,.224);
    const enter=[source,launch,new Vector3(passX,.143*h,.021),new Vector3(lane,high,.182)];
    if(s<0) enter.push(new Vector3(0,high,.204),highTurn);
    const approach=pickup.clone();
    approach.y=safe;
    approach.z=min(pickup.z+.15,space?.scanned ? space.z1-.075 : Infinity);
    enter.push(approach,pickup.clone());
    const away=pickup.clone();
    away.y=safe;
    away.z=min(pickup.z+.075,approach.z);
    const exit=[pickup.clone(),away,highTurn];
    if(s<0) exit.push(new Vector3(0,high,.203),new Vector3(lane,high,.18));
    const turnZ=space?.scanned ? min(.275,space.z1-.063) : .275;
    exit.push(new Vector3(passX,passY+.086,turnZ),
      new Vector3(passX,passY+.022,.221),new Vector3(passX,passY+.007-.002*low,.18),
      new Vector3(passX,passY+.002-.006*low,.075),
      new Vector3(passX,passY-.018,-.045),new Vector3(passX,passY-.017,-.18));
    exit.push(new Vector3(passX,.102*h,.54*perch.z-.09),
      new Vector3(perch.x*.96,perch.y+.08*h,perch.z*.93),perch);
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
    if(a>=ARRIVE) return returnHome(t,a-ARRIVE,j.outbound);
    const leaving=a>=PLUCK;
    const curve=leaving?j.outbound:j.inbound;
    // Brake above the handle, look down, then settle both feet on
    // the loop. Lift under load before committing to the long glide.
    const u=leaving?ease(PLUCK+.27,ARRIVE,a):ease(.45,PLUCK-1.3,a);
    curve.getPointAt(u,p);
    curve.getTangentAt(u,tangent);
    const lock=leaving ? 1-ease(0,.16,u) : ease(.81,1,u);
    p.lerp(j.pickup??pickup,lock);
    // A brief hover, wings folding around the catch, then a weighted
    // lift and a long glide. Phase stays continuous through the beat.
    const beat=t*22+j.id*4;
    const hover=leaving ? 0 : ease(PLUCK-2.25,PLUCK-1.27,a)*(1-ease(PLUCK-.93,PLUCK-.14,a));
    p.y+=hover*(.055+.005*sin(t*4.6));
    const catchPose=ease(PLUCK-.46,PLUCK-.1,a)*(1-ease(PLUCK+.05,PLUCK+.55,a));
    const glide=leaving ? Math.sin(PI*u)**4 : .5*Math.sin(PI*u)**4;
    // Only change scale behind the arch. Slow the wingbeat amplitude
    // over the sill and back out into the room before climbing.
    // Let the entire 50 mm radius vial cross the mouth before shrinking.
    const threshold=.063;
    const far=leaving ? ease(threshold,-perch.z,-p.z) : ease(0,-source.z,-p.z);
    const miniature=1+((leaving?cargoScale:perchedSize)-1)*far;
    const through=(1-ease(.14,.29,p.z))*ease(-.49,-.18,p.z);
    p.y+=.016*miniature*sin(beat*.45)*(1-lock)*sin(PI*u)*(1-through);
    if(leaving) {
      const weight=1-ease(PLUCK,PLUCK+.95,a);
      p.y-=weight*.019*sin(PI*ease(PLUCK,PLUCK+.95,a));
    }
    const crossing=leaving
      ? ease(.05,.185,u)*(1-ease(.185,.385,p.z))*ease(-.55,-.18,p.z)
        *(1-ease(.08,.205,Math.abs(p.x-passX)))*(1-ease(.11,.30,p.y-passY))
      : 0;
    const k=visibility(p);
    const turn=Math.atan2(tangent.x,tangent.z);
    const fold=1-ease(.16,.58,a);
    const yaw=turn+Math.atan2(sin(-turn),cos(turn))*lock+
      Math.atan2(sin(facing-turn),cos(facing-turn))*fold;
    q.setFromEuler(rot.set(-.13*tangent.y*(1-lock)+.25*hover,yaw,.14*cos(t*3.4)*sin(PI*u),'YXZ'));
    if(k>.014) {
      const stroke=(.23-.35*catchPose+(.61+.22*lock)*sin(beat)*(1-.79*glide)*(1-.75*catchPose))
        *(1-.84*ease(.92,1,far));
      const birdSize=leaving ? 1+(landingSize-1)*far : miniature;
      show(k*birdSize,beat,stroke,max(fold,through*.85),-.62*fold+.29*hover);
      if(leaving) {
        const lights=magic.berries.value;
        const cargo=lights.at(-1);
        cargo.id=j.id;
        flower.fruit(p,j.hex,k*miniature,1,.16*sin((a-PLUCK)*3.2)*sin(PI*u)*(1-crossing),cargo,bank*crossing);
      }
    }
  }
  return {fly,rest};
}
