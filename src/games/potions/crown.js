// Scenery growing independently of the eight fruit-bearing routes. Heights
// are relative to the locked wall, including the scanned ceiling and floor.
import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { trunkRadius, boughY } from './tree-shape.js';

const {min,max,sin,cos,PI}=Math;
const mix=(a,b,t)=>a+(b-a)*t;

export function crownPaths(w,h,space,home,grotto=false,fruitDistance) {
  const ceiling=(space?.ceilY??1.2)-.13;
  const clear=(space?.floorY??-1.4)+2.26;
  const reach=space?.scanned ? min(1.74,space.z1-.16) : 1.31;
  const paths=[];
  const r=trunkRadius(w),scale=min(1.28,w/1.08,h/.67);
  for(const side of [-1,1]) {
    let seed=side<0?311:577;
    function add(points,begin,end,radius,rings,count,kind,baseFlex=0,tipFlex=0) {
      const curve=new CatmullRomCurve3(points.map(([x,y,z])=>new Vector3(side*x,y,z)));
      const stem={curve,grotto,radius,rings,count,kind,side,seed:seed+=31,scale,
        start:t=>mix(begin,end,t),flex:t=>mix(baseFlex,tipFlex,t)};
      paths.push(stem);
      return stem;
    }
    // A thin, rooted ivy traces the inner reveal. Shorter outer sprays
    // stop before the pull lane. The shelf and the jewels stay clear.
    // On a shallow scan the short pendant sits directly in front of
    // the inner ivy. Tuck the trailing section toward the trunk.
    const tuck=grotto && space?.scanned && space.z1<.44 ? .044 : 0;
    const edge=w*.488, inner=r+.013*scale-tuck;
    add([[inner+.035*scale,h*.425,.01],[inner,h*.33,.055],
      [inner+.012*scale,h*.19,.060],[inner-.004*scale,h*.09,.056],
      [inner+.007*scale,h*(side<0?.006:-.077),.059]],.04,.38,.005*scale,22,10,'wall',0,.09);
    // The grotto has open gaps where Woodland has a timber reveal.
    // Keep the inner bough and leave both outer gaps clear.
    if(!grotto) for(const dir of [-1,1]) {
      const y=dir*h*.463;
      const end=dir>0 ? max(.035*h,side>0?home.y+.204:0) :
        min(-.039*h,side>0?home.y-.204:0);
      if(dir*(y-end)<.09) continue;
      add([[edge-.034*scale,y,.004],[edge,mix(y,end,.28),.045],
        [edge-.009*scale,mix(y,end,.53),.053],[edge+.003,mix(y,end,.8),.044],
        [edge-.014*scale,end,.052]],.02,.43,.006*scale,24,
        max(4,min(13,Math.round(Math.abs(y-end)/.031))),'wall',0,.11);
    }
    const x=min(.33,max(.12,w*(side<0?.139:.157)));
    const start=boughY(side*x,w,h);
    const bound=space?.scanned ? (side<0?-space.x0:space.x1)-.136 : .67;
    if(bound<x+.055 || ceiling<start+.105) continue;
    if(ceiling<clear+.008 || reach<.65) {
      // In a low room grow along the crown itself, never down towards
      // the player's face. Leave a margin for the full leaf and sway.
      if(reach>.22) {
        const end=min(bound,w*.416), top=min(ceiling,start+.22);
        add([[x,start-.004,.023],[x+.024,top-.057,.069],
          [mix(x,end,.56),top-.019,.114],[end,top-.069,.147],
          [end-.042,top-.102,.143]],side<0?.02:.13,.84,.009,26,12,'crest',0,.36);
      }
      continue;
    }
    const z=reach*(side<0?(grotto?.84:.93):1);
    const span=min(bound-.036,side<0?.55:.46);
    const depth=ceiling-clear;
    // Two shorter shoots per side. The inner pair curls over the open
    // centre. Outer sprays bridge to the side vines, at different depths.
    const top=h*.477;
    const tip=min(w*.30,bound-.057);
    if(tip>x+.07 && ceiling>top+.16) {
      const bow=min(bound-.043,tip+.12);
      const far=z*(side<0?.59:.69);
      add([[tip,boughY(side*tip,w,h)-.003,.022],[tip-.042,mix(top,ceiling,.53),.079],
        [bow,ceiling-.024-.036*depth,.197],[bow+.018,ceiling-.032,far*.79],
        [bow-.066,ceiling-.30*depth,far],[bow-.109,ceiling-.52*depth,far-.027]],
        side<0?.164:.239,side<0?.641:.73,.009,32,14,'spray',0,.55);
    }
    if(ceiling>top+.145) {
      const u=min(.55*x,.151), far=z*(side<0?.42:.51);
      const gap=grotto ? min(.14,bound-.09) : .035;
      add([[u,boughY(side*u,w,h)-.003,.022],[u+.022,mix(top,ceiling,.42),.072],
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
      side<0?.006:.061,side<0?.69:.77,grotto?.018:.014,56,26,'arm',0,.51);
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
    if(grotto) {
      for(const [i,dx,dz,fall] of [[17,.216,.078,.087],[22,-.205,.135,.113],
          [32,-.239,-.097,.069],[43,.208,.124,.14],[47,-.185,.103,.079]]) {
        const twig=forkFan(arm,i+(side>0?2:0),dx,dz,fall);
        if(twig && (i===22 || i===43)) forkFan(twig,6,dx*.28,-.137,.086);
      }
      // Bridge the bare rise off the oak with a shorter tier, set back
      // from the fruit. A low ceiling retains just the crest above.
      for(const spray of paths.filter(s=>s.side===side && s.kind==='spray')) {
        const outer=spray.rings===32;
        forkFan(spray,outer?16:13,outer?-.172:.19,.096,.107);
      }
    }
    for(let i=0;i<3;i++) {
      // A fork shares a real ring, its opening time and its wind weight.
      let fork=(side<0?[28,40,50]:[25,36,52])[i]/arm.rings;
      const p=arm.curve.getPointAt(fork);
      const length=(grotto?.222:.19)+.086*sin(4.4*i+side);
      let drop=min(p.y-clear,length);
      if(grotto && fruitDistance) {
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
      const a=p.x*side,d=(i===1?-1:1)*(grotto?.039:.027);
      const shoot=add([[a,p.y,p.z],[a+d,p.y-.013,p.z+.049],
        [a+.4*d,p.y-.58*drop,p.z+.077],[a-.6*d,p.y-drop,p.z+.052]],
        arm.start(fork)+.035,.71+.076*i+(side>0?.017:0),.0046,16,
        drop>.15?7:5,'drop',arm.flex(fork),.91);
      shoot.parent=arm;
      shoot.fork=fork;
    }
  }
  return paths;
}

export function plantCrown(stem,surface,vertex,{leaf,bell,curl}) {
  const {curve,rings,side,kind,count,seed,radius,start,flex}=stem;
  const wall=kind==='wall', arm=kind==='arm';
  const frames=curve.computeFrenetFrames(rings,false);
  const p=new Vector3(),centre=new Vector3();
  const wood=new Color(0x835839),olive=new Color(0x516735),green=new Color(0x729739);
  const tint=new Color();
  surface(arm?6:5,rings,(u,t)=>{
    const i=Math.round(t*rings), a=2*PI*u+.7*sin(7*t);
    if(!u) curve.getPointAt(t,centre);
    const emergence=stem.parent ? 1 : min(1,.03+17*t);
    const flared=stem.grotto && stem.parent ? 1+.43*Math.max(0,1-t*6)**2 : 1;
    const r=radius*flared*emergence*(1-.923*t)*(1+.104*sin(3*a+17*t)+.061*cos(35*t));
    p.copy(centre).addScaledVector(frames.normals[i],r*cos(a)).addScaledVector(frames.binormals[i],r*sin(a));
    if(stem.grotto && !u) {
      tint.copy(arm?wood:olive).lerp(olive,min(1,t*2.55)).lerp(green,max(0,(t-.31)/.69));
    }
    vertex(p,centre,stem.grotto ? tint : arm && t<.31 ? 0x7c5634 : t<.61 ? 0x516735 : 0x669434,
      .68+.28*(p.y-centre.y)/r+.2*(p.z-centre.z)/r,start(t),.033,flex(t),0,u,-7-t);
  });
  for(let j=1;j<=count;j++) {
    // Cluster the young pairs at a fork, leaving occasional open
    // windows to the room between fans of mature leaves.
    const phase=seed+j;
    const shift=stem.grotto && arm && j<count ? .39*sin(phase*1.47) : 0;
    const t=Math.round((j+shift)*rings/count)/rings,id=phase;
    const joint=curve.getPointAt(t), sign=j%2?side:-side;
    const dir=new Vector3(sign*(.72+.26*cos(id*1.7)),arm?-.61+.48*sin(id):-.27+.47*sin(id),
      wall?.11+.09*cos(id):.66*sin(id*2.4)).normalize();
    const fan=stem.grotto && (kind==='fan' || kind==='spray');
    // Let a fan show its broad underside to a player looking up. Layer
    // shadows and highlights at different depths instead of a flat row.
    if(fan) dir.set(.76*sign+.22*cos(id),-.52+.33*sin(id*1.68),
      .72*sin(2.4*id)+.19*side).normalize();
    const size=(arm?(stem.grotto?.145:.115):fan?(kind==='fan'?.124:.105):wall?.069*stem.scale:stem.grotto?.092:.072)*(1+.215*cos(id*1.84))*(1-.36*t);
    const delay=start(t)+.018;
    leaf(joint,dir,size,delay,flex(t),id,j===count || id%4===1);
    const pair=stem.grotto ? (fan && j%3===1 || id%7===2 || id%7===3 || id%9===4) : j%3===1;
    if(pair || j===count) {
      dir.set(-dir.x,dir.y-.32,wall?.1:.55).normalize();
      leaf(joint,dir,size*.71,delay+.012,flex(t),id+7,true);
    }
    if(stem.grotto && j===count && (kind==='drop' || kind==='fan' && seed%3===0)) {
      curl(joint,new Vector3(.68*sign,-.41,.42).normalize(),.082,delay+.008,flex(t),id);
    }
    if(arm && (j===11 || j===21)) curl(joint,dir,.094,delay+.015,flex(t),id);
    if((kind==='drop' || kind==='spray') && j===count) bell(joint,.037+.006*cos(id),delay,flex(t),id,true);
  }
}
