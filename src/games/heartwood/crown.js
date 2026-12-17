// Scenery growing independently of the eight fruit-bearing routes. Heights
// are relative to the locked wall, including the scanned ceiling and floor.
import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { placeTree } from './tree/shape.js';

const {min,max,sin,cos,PI}=Math;
const mix=(a,b,t)=>a+(b-a)*t;

export function crownPaths(w,h,space,fruitDistance) {
  // A tall, narrow opening can put the compact fruit almost at
  // ceiling height. Keep the hanging fans above both it and the head.
  const clear=max((space?.floorY??-1.4)+2.26,h*.5+.012);
  // A long vertical climb bows above the last knot as it rolls
  // horizontal. Reserve that extra arc before attaching any forks.
  const topY=(space?.ceilY??1.2)-.13;
  const ceiling=topY-.048*max(0,topY-clear-.50);
  const reach=space?.scanned ? min(1.74,space.z1-.16) : 1.31;
  const paths=[];
  const place=placeTree(space);
  for(const side of [-1,1]) {
    let seed=side<0?311:577;
    function add(points,begin,end,radius,rings,count,kind,baseFlex=0,tipFlex=0) {
      const curve=new CatmullRomCurve3(points.map(([x,y,z])=>new Vector3(side*x,y,z)));
      // Start the three leaders inside the fork, before sampling any
      // rings. Daughter curves, winds and leaves inherit the same centre.
      if(kind==='arm' || kind==='crest' || kind==='spray') {
        const arm=kind!=='spray', outer=rings===32;
        const root=place.toWall(new Vector3(side*(arm?.216:outer?.269:.162),
          arm?1.87:outer?1.812:1.939,.062));
        root.x=side*min(bound,Math.abs(root.x));
        root.y=min(root.y,ceiling-.11);
        curve.points[0].copy(root);
        const bridge=curve.points[1];
        bridge.x=mix(root.x,bridge.x,.55);
        bridge.y=mix(root.y,ceiling,.52);
        bridge.z=.028;
      }
      const stem={curve,radius,rings,count,kind,side,seed:seed+=31,
        start:t=>mix(begin,end,t),flex:t=>mix(baseFlex,tipFlex,t)};
      paths.push(stem);
      return stem;
    }
    const x=min(.33,max(.12,w*(side<0?.139:.157)));
    const start=.477*h;
    const bound=space?.scanned ? (side<0?-space.x0:space.x1)-.136 : .67;
    if(bound<x+.055 || ceiling<start+.105) continue;

    // Anchor the high branches on real, fully grown rings.
    function spreadCrown(parent,flat) {
      const width=space?.scanned ? min(bound,w/2+1.24,2.22) : min(1.47,w/2+.72);
      // A thin band above head height can still carry a shallow fan
      // along the ceiling even if there is no room for a hanging arm.
      const shallow=flat && reach>.65 && ceiling>clear-.035;
      const depth=flat ? shallow ? min(.86,reach*.92) : .148
        : space?.scanned ? min(space.z1-.19,2.24) : reach;
      const room=flat ? .075 : max(0,ceiling-clear);
      const low=shallow ? ceiling+.002 : ceiling-min(.18,.62*room);
      const high=shallow ? ceiling+.006 : ceiling-.009;
      for(let lane=0;lane<(flat?1:2);lane++) {
        // Leave the crest near its apex. A steep rise into the turn
        // can otherwise overshoot the ceiling between control points.
        const fork=flat ? 19/parent.rings : (lane?33:20)/parent.rings;
        const p=parent.curve.getPointAt(fork);
        if(!flat && p.y<clear) continue;
        const base=side*p.x;
        const far=depth*(flat?1:lane?(side<0?.97:.81):.42+.091*side);
        // A broad return and a shorter forward sweep leave pockets of
        // daylight. Retry a narrower arc if a vial occupies the bend.
        for(const fraction of [1,.78,.54]) {
          const end=width*fraction*(lane?(side<0?.74:.86):1);
          if(end<base+.14) break;
          const points=[[base,p.y,p.z],
            [mix(base,end,.23),shallow ? high : mix(p.y,high,.75),shallow ? .18 : mix(p.z,far,.25)],
            [mix(base,end,.53+side*.08),lane?high:low,mix(p.z,far,.51)],
            [mix(base,end,.87),lane?low:high,mix(p.z,far,.86)],
            [end,.5*(low+high),far],
            [end-.062,low,far*(flat?.89:lane?.96:1.16)]];
          const begin=parent.start(fork)+.045;
          const limb=add(points,begin,lane?.90:.81,lane?.010:.013,32,0,
            'sweep',parent.flex(fork),flat?.38:.65);
          limb.parent=parent;
          limb.fork=fork;
          if(fruitDistance && limb.curve.getSpacedPoints(64).some(q=>fruitDistance(q)<.116)) {
            paths.pop();
            continue;
          }
          // Turn off in depth between the two sweeps. Each fork starts
          // at its own wind weight and only grows after the parent.
          if(!flat && end-base>.32) {
            for(const ring of [side<0?10:13,side<0?23:20]) {
              const fork=ring/limb.rings,q=limb.curve.getPointAt(fork);
              const dz=lane ? -.34 : .39;
              const tx=min(width,max(.086,side*q.x+(ring<16?.19:-.22)));
              const tz=min(depth,max(.25,q.z+dz));
              const begin=limb.start(fork)+.039;
              const spray=add([[side*q.x,q.y,q.z],
                [mix(side*q.x,tx,.37),mix(q.y,high,.72),mix(q.z,tz,.47)],
                [tx,mix(low,high,.42),tz]],begin,min(.91,begin+.16),.006,12,0,
                'wing',limb.flex(fork),.69);
              spray.parent=limb;
              spray.fork=fork;
              if(fruitDistance && spray.curve.getSpacedPoints(24).some(q=>fruitDistance(q)<.10)) paths.pop();
            }
          }
          break;
        }
      }
    }
    if(ceiling<clear+.008 || reach<.65) {
      // In a low room grow along the crown itself, never down towards
      // the player's face. Leave a margin for the full leaf and sway.
      if(reach>.16) {
        const end=min(bound,w*.416);
        const crest=add([[x,start-.004,.023],[x+.024,mix(start,ceiling,.65),.069],
          [mix(x,end,.56),ceiling-.019,.114],[end,ceiling-.056,.147],
          [end-.042,ceiling-.093,.143]],side<0?.02:.09,.64,.009,26,12,'crest',0,.36);
        spreadCrown(crest,true);
      }
      continue;
    }
    const z=reach*(side<0?.84:1);
    const span=min(bound-.036,side<0?.55:.46);
    const depth=ceiling-clear;
    // Two shorter shoots per side. The inner pair curls over the open
    // centre. Outer sprays bridge to the side vines, at different depths.
    const top=h*.477;
    const tip=min(w*.30,bound-.057);
    if(tip>x+.07 && ceiling>top+.16) {
      const bow=min(bound-.043,tip+.12);
      const far=z*(side<0?.59:.69);
      add([[tip,start,.022],[tip-.042,mix(top,ceiling,.53),.079],
        [bow,ceiling-.024-.036*depth,.197],[bow+.018,ceiling-.032,far*.79],
        [bow-.066,ceiling-.30*depth,far],[bow-.109,ceiling-.52*depth,far-.027]],
        side<0?.164:.239,side<0?.641:.73,.009,32,14,'spray',0,.55);
    }
    if(ceiling>top+.145) {
      const u=min(.55*x,.151), far=z*(side<0?.42:.51);
      const gap=min(.14,bound-.09);
      add([[u,start,.022],[u+.022,mix(top,ceiling,.42),.072],
        [.058,ceiling-.025-.036*depth,.172],[.088,ceiling-.024,far*.78],
        [gap+.03,ceiling-.37*depth,far],[gap,ceiling-.48*depth,far-.015]],
        side<0?.36:.47,side<0?.79:.87,.008,28,12,'spray',0,.41);
    }
    // Rise against the wall before turning towards the room. Keep the
    // difference between the two silhouettes even in a narrow scan.
    const arm=add([[x,start-.004,.023],[x+.041,mix(start,ceiling,.46),.083],
      [x-.022,ceiling-.041,.19],[span*.64,ceiling-.017,z*.47],
      [span,ceiling-.30*depth,z*.71],[span*.66,ceiling-.08*depth,z*.91],
      [span*.36,ceiling-.16*depth,z],[span*.28,ceiling-.31*depth,z-.037]],
      side<0?.006:.061,side<0?.69:.77,.018,56,26,'arm',0,.51);
    // Grow forks in groups with a quiet stretch between crowns. Each
    // daughter shares a parent ring, including its reveal and flex.
    function forkFan(parent,ring,dx,dz,fall) {
      const fork=ring/parent.rings,p=parent.curve.getPointAt(fork);
      const x=p.x*side,tip=max(.038,min(bound-.029,x+dx));
      const end=min(reach+.035,max(.22,p.z+dz));
      const drop=min(fall,p.y-clear);
      if(drop<.031 || Math.hypot(tip-x,end-p.z)<.068) return;
      const fine=parent!==arm, begin=parent.start(fork)+.039;
      const finish=min(.873,begin+(fine?.106:.19));
      if(finish<=begin+.06) return;
      const twig=add([[x,p.y,p.z],[mix(x,tip,.32),p.y-.14*drop,mix(p.z,end,.18)],
        [mix(x,tip,.82),p.y-.42*drop,mix(p.z,end,.64)],
        [tip,p.y-drop,end]],begin,finish,fine?.0031:.0054,fine?8:12,fine?4:6,
        'fan',parent.flex(fork),fine?.9:.76);
      twig.parent=parent;
      twig.fork=fork;
      return twig;
    }
    for(const [i,dx,dz,fall] of [[17,.216,.078,.087],[22,-.205,.135,.113],
        [32,-.239,-.097,.069],[43,.208,.124,.14],[47,-.185,.103,.079]]) {
      const twig=forkFan(arm,i+(side>0?2:0),dx,dz,fall);
      if(twig && (i===22 || i===43)) forkFan(twig,6,dx*.28,-.137,.086);
    }
    // Bridge the bare rise from the bank with a shorter tier, set back
    // from the fruit. A low ceiling retains just the crest above.
    for(const spray of paths.filter(s=>s.side===side && s.kind==='spray')) {
      const outer=spray.rings===32;
      forkFan(spray,outer?16:13,outer?-.172:.19,.096,.107);
    }
    for(let i=0;i<3;i++) {
      // A fork shares a real ring, its opening time and its wind weight.
      let fork=(side<0?[28,40,50]:[25,36,52])[i]/arm.rings;
      const p=arm.curve.getPointAt(fork);
      const length=.222+.086*sin(4.4*i+side);
      let drop=min(p.y-clear,length);
      if(fruitDistance) {
        // Try the next rings before shortening a droop above a vial.
        // Keep a little room for the bell at the end of the shoot.
        const end=p.clone();
        for(let ring=0;ring<=4;ring++) {
          end.copy(p);
          end.y-=drop;
          end.z+=.052;
          if(fruitDistance(end)>.164) break;
          if(ring===4 || fork>=1) { drop=min(drop,fruitDistance(p)-.15); break; }
          fork+=1/arm.rings;
          arm.curve.getPointAt(fork,p);
          drop=min(p.y-clear,length);
        }
      }
      if(drop<.081 || p.z<.21) continue;
      const a=p.x*side,d=(i===1?-1:1)*.039;
      const shoot=add([[a,p.y,p.z],[a+d,p.y-.013,p.z+.049],
        [a+.4*d,p.y-.58*drop,p.z+.077],[a-.6*d,p.y-drop,p.z+.052]],
        arm.start(fork)+.035,.71+.076*i+(side>0?.017:0),.0046,16,
        drop>.15?7:5,'drop',arm.flex(fork),.91);
      shoot.parent=arm;
      shoot.fork=fork;
    }
    spreadCrown(arm,false);
  }
  return paths;
}

// getPointAt() uses arc length. Follow the chain of forks back to the
// trunk so light can never shortcut across a bend in the canopy.
export function crownDistance(stem,t) {
  let metres=t*stem.curve.getLength();
  while(stem.parent) {
    metres+=stem.fork*stem.parent.curve.getLength();
    stem=stem.parent;
  }
  return metres;
}

export function plantCrown(stem,surface,vertex,{leaf,bell,curl}) {
  const {curve,rings,side,kind,count,seed,radius,start,flex}=stem;
  const arm=kind==='arm',arch=kind==='arch',trail=kind==='trail';
  const frames=curve.computeFrenetFrames(rings,false);
  const p=new Vector3(),centre=new Vector3();
  const reed=new Color(0x225447),olive=new Color(0x516735),green=new Color(0x729739);
  const tint=new Color();
  let metres=0;
  surface(arm || arch ? 6 : trail ? 4 : 5,rings,(u,t)=>{
    const i=Math.round(t*rings), a=2*PI*u+.7*sin(7*t);
    if(!u) curve.getPointAt(t,centre);
    const emergence=stem.parent ? 1 : min(1,.03+17*t);
    const flared=stem.parent ? 1+.43*Math.max(0,1-t*6)**2 : 1;
    const taper=arch ? .77 : .923;
    const r=radius*flared*emergence*(1-taper*t)*(1+.104*sin(3*a+17*t)+.061*cos(35*t));
    p.copy(centre).addScaledVector(frames.normals[i],r*cos(a)).addScaledVector(frames.binormals[i],r*sin(a));
    if(!u) {
      metres=crownDistance(stem,t);
      tint.copy(arm || arch ? reed:olive).lerp(olive,min(1,t*2.55)).lerp(green,max(0,(t-.31)/.69));
    }
    vertex(p,centre,tint,
      .68+.28*(p.y-centre.y)/r+.2*(p.z-centre.z)/r,start(t),.033,flex(t),0,u,-7-t,undefined,metres,side);
  });
  for(let j=1;j<=count;j++) {
    // Cluster the young pairs at a fork, leaving occasional open
    // windows to the room between fans of mature leaves.
    const phase=seed+j;
    const shift=arm && j<count ? .39*sin(phase*1.47) : 0;
    const t=Math.round((j+shift)*rings/count)/rings,id=phase;
    const joint=curve.getPointAt(t), sign=j%2?side:-side;
    const dir=new Vector3(sign*(.72+.26*cos(id*1.7)),arm?-.61+.48*sin(id):-.27+.47*sin(id),
      .66*sin(id*2.4)).normalize();
    const fan=kind==='fan' || kind==='spray';
    // Let a fan show its broad underside to a player looking up. Layer
    // shadows and highlights at different depths instead of a flat row.
    if(fan) dir.set(.76*sign+.22*cos(id),-.52+.33*sin(id*1.68),
      .72*sin(2.4*id)+.19*side).normalize();
    const size=(arm?.145:fan?(kind==='fan'?.124:.105):.092)*(1+.215*cos(id*1.84))*(1-.36*t);
    const delay=start(t)+.018;
    // Keep the climbing ivy between the larger overhead oak fans.
    if((arm || fan) && t>=.25 && j%3!==0) continue;
    leaf(joint,dir,size,delay,flex(t),id,j===count || id%4===1);
    const pair=(fan && j%3===1) || id%7===2 || id%7===3 || id%9===4;
    if(pair || j===count) {
      dir.set(-dir.x,dir.y-.32,.55).normalize();
      leaf(joint,dir,size*.71,delay+.012,flex(t),id+7,true);
    }
    if(j===count && (kind==='drop' || kind==='fan' && seed%3===0)) {
      curl(joint,new Vector3(.68*sign,-.41,.42).normalize(),.082,delay+.008,flex(t),id);
    }
    if(arm && (j===11 || j===21)) curl(joint,dir,.094,delay+.015,flex(t),id);
    if((kind==='drop' || kind==='spray') && j===count) bell(joint,.037+.006*cos(id),delay,flex(t),id,true);
  }
}
