import {
  CatmullRomCurve3, TubeGeometry, Vector3, BufferGeometry, BufferAttribute, Color,
  Float32BufferAttribute, DynamicDrawUsage,
} from '@iwsdk/core';
import { group, mesh, paint, lathe, rounded, oval, ring, disc, badge, lit, ceramic,
  gold, ink, cream, coral, tau } from './toys.js';
import { clamp, smooth, targetZ, cues, lookLength } from './score.js';

const plum=0x7424bd, purple=0xb64bf5, pink=0xfd72af;
function armSkin(points,r) {
  const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
  const tube=new TubeGeometry(curve,32,r,10);
  const v=tube.attributes.position;
  for(let i=0;i<=32;i++){
    const p=curve.getPointAt(i/32), k=1-.86*(i/32)**1.6;
    for(let j=0;j<=10;j++){
      const n=i*11+j;
      v.setXYZ(n,p.x+(v.getX(n)-p.x)*k,p.y+(v.getY(n)-p.y)*k,p.z+(v.getZ(n)-p.z)*k);
    }
  }
  return tube;
}

function makeEye(parent,inside) {
  const g=group(parent), p=paint();
  p.add(oval(.157,.166,.086,24),plum,0,0,-.019);
  p.add(oval(.142,.149,.085,24),cream);
  p.at(g,inside);
  p.add(oval(.088,.099,.044,20),0xf88c16);
  p.add(oval(.073,.088,.04,20),0x160d39,0,.005,.014);
  p.add(oval(.029,.032,.011),0xffffff,-.031,.051,.051);
  p.add(oval(.013,.013,.008,10),0xffffff,.025,.013,.054);
  const iris=p.at(g,inside,0,0,.061);
  return {g,iris};
}

export function kraken(world,inside) {
  const root=group(world), head=group(root), p=paint();
  p.add(lathe([[0,-.36],[.23,-.35],[.31,-.293],[.379,-.148],[.372,.068],[.329,.205],[.22,.298],[.131,.331],[0,.346]],32).scale(1,1,.87),purple);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    p.add(oval(.039,.024,.043,10),pink,.338*Math.cos(a),.081+.061*Math.sin(3*a),.275*Math.sin(a));
  }
  p.at(head,inside);
  // Tilted captain's bandanna, tied in a knot with two flapping tails.
  p.add(lathe([[.358,.115],[.354,.167],[.307,.239],[.195,.31],[0,.335]],32).scale(1,1,.902),coral,0,.02,0,-.12);
  p.add(ring(.347,.023,32).rotateX(Math.PI/2).scale(1,1,.91),0xff9650,0,.165,0,-.12);
  p.add(oval(.075,.08,.08),coral,.344,.142,.023);
  p.add(oval(.15,.049,.046),coral,.467,.18,.04,.39);
  p.add(oval(.124,.049,.043),coral,.452,.092,.02,-.46);
  p.add(badge(.054,.012),gold,-.009,.226,.277,.08);
  const scarf=p.at(head,inside);
  // The goggles have open lenses, so both eyes still track through them.
  for(const side of [-1,1]){
    p.add(ring(.143,.024,28),0x195696,side*.154,.009,.389);
    p.add(ring(.14,.012,28),0x53fffc,side*.154,.009,.412);
    p.add(oval(.036,.013,.013,10),cream,side*.154-.071,.129,.42,.58);
    p.add(rounded(.067,.071,.064,.02),gold,side*.311,.019,.328);
  }
  p.add(rounded(.062,.036,.037,.014),gold,0,.018,.408);
  const goggles=p.at(head,inside);
  p.add(oval(.104,.073,.068),0xff5496,0,-.167,.304);
  p.add(oval(.063,.046,.026),0x440f58,0,-.166,.36);
  p.add(rounded(.04,.025,.016,.007),cream,.018,-.141,.386,-.18);
  for(const side of [-1,1]){
    p.add(oval(.068,.026,.026),pink,side*.249,-.13,.247,.13*side);
    for(let j=0;j<3;j++)p.add(oval(.009,.008,.007,8),cream,side*(.22+j*.026),-.128,.275);
  }
  p.at(head,inside);
  p.add(oval(.053,.039,.044),pink,0,-.09,.374);
  const nose=p.at(head,inside);
  const eyes=[],arms=[];
  for(const side of [-1,1]){
    const eye=makeEye(head,inside);
    eye.g.position.set(side*.145,.01,.278);
    eye.g.rotation.y=.22*side;
    eye.g.scale.setScalar(side<0?1.06:.92); eyes.push(eye);
    for(let j=0;j<4;j++){
      const y=[.45,.27,.23,.16][j];
      const length=[.57,.82,.74,.43][j],z=[-.13,.06,.37,.54][j];
      const pts=[[0,0,0],[length*.34,-.018,z*.36],[length*.69,.056,z*.69],
        [length*.94,y*.56,z],[length*.99,y*.94,z+.041],[length*.845,y,z+.074],[length*.811,y*.75,z+.085]];
      const radius=.107-j*.007;
      p.add(armSkin(pts,radius),j%2?purple:0x9638d7);
      const curve=new CatmullRomCurve3(pts.map(pt=>new Vector3(...pt)));
      for(let i=0;i<10;i++){
        const f=.21+i*.076,pt=curve.getPointAt(f),s=radius*(1-.86*f**1.6);
        p.add(oval(s*.52,s*.44,s*.28,8),pink,pt.x,pt.y,pt.z+s*.94);
        p.add(oval(s*.26,s*.22,s*.16,8),plum,pt.x,pt.y,pt.z+s*1.13);
      }
      const arm=p.at(root,inside,.147*side,-.226+j*.008,-.09);
      arm.scale.x=side;arms.push(arm);
    }
  }
  const scan=makeEye(world,inside);
  const shock=mesh(world,ring(.174,.013,48),lit(0xffef84,true));
  return {update(t,b,state,act,sink,fling,inverse){
    const freeze=state.phase==='freeze'?state.time-cues.freezeStart:0;
    const rise=smooth(freeze/.84)*(1-smooth((state.time-cues.turnUp)/1.53));
    const won=act.waveAge,final=state.finalBy!==null;
    const push=final?smooth((act.travel-.76)/.24)*(1-smooth(sink/.9)):
      won>0?Math.sin(Math.PI*clamp((won-.11)/.71))*act.wavePower:0;
    const smack=act.smack,bonk=act.self,tangle=act.tangle;
    const flop=act.flop;
    scarf.rotation.z=-flop*.53;
    scarf.position.set(0,-flop*.122,flop*.162);
    goggles.visible=act.goggles>0&&rise===0;
    goggles.rotation.z=smack*.24-.09;
    goggles.position.y=.21*smooth((act.goggles-2.25)/.36);
    nose.scale.setScalar(1+smack*.55);
    root.position.set(.475+.043*Math.sin(t*1.36),.055+.018*Math.cos(b*Math.PI)-smooth(sink/1.15)*1.04,
      -1.15-1.07*push-.21*smack);
    root.rotation.y=-.245+smooth(sink/1.24)*tau;
    root.rotation.z=.033*Math.sin(t*3)+.28*push+smooth(sink/1.25)*.49-.22*smack;
    head.rotation.z=.37*bonk+.29*smack*Math.sin(t*24)+tangle*.195;
    head.rotation.x=-.31*smack;
    head.scale.y=1+.032*Math.sin(tau*b);
    for(let i=0;i<arms.length;i++) {
      const s=i<4?-1:1,j=i%4;
      const reach=j===3?(s===act.side?bonk*2.37:0)+tangle*2.23:
        j===2?tangle*1.83:j===1?.46*fling+act.copy*.56:act.copy*.53;
      arms[i].rotation.z=s*(.11*Math.sin(b*Math.PI+i*1.33)+reach+.38*push);
      arms[i].rotation.x=j>=2?-.34*tangle-.21*bonk:0;
      arms[i].position.z=-.09+(j>=2?.16*tangle:0);
    }
    for(let i=0;i<2;i++){
      const e=eyes[i];
      e.iris.position.x=-.019+.026*Math.sin(t*2.9)+(i?-1:1)*.04*smack;
      e.iris.position.y=-.013+.009*Math.cos(t*3)-.033*smack;
      e.g.scale.y=(i?.92:1.06)*Math.max(.09,clamp(Math.abs(t%4.27-1.41)*11));
      e.g.visible=!i||!rise;
    }
    act.nose.set(0,-.086,.4);
    head.localToWorld(act.nose);act.nose.applyMatrix4(inverse);
    scan.g.visible=rise>0;
    if(scan.g.visible){
      const u=(state.time-cues.holdStart)/lookLength;
      const blink=u<-.14?1:smooth(Math.abs(u-Math.round(u))/.118);
      const zoom=.98+rise*(.43+.24*smooth(u/3));
      scan.g.position.set(.56*(1-rise)+.092*Math.sin(freeze*2),.057+.013*Math.sin(freeze*3),-.83+.612*rise);
      scan.g.scale.set(zoom,zoom*(.06+.94*blink),zoom);
      scan.iris.position.x=.049*Math.sin(freeze*2.37+act.peek*3);
      scan.iris.position.y=-.029*act.peek;
    }
    shock.visible=act.travel>0&&act.travel<1;
    if(shock.visible){
      const q=act.travel;
      shock.position.set(.38*q,-.112+q*.17,-.018-q*1.08);
      shock.scale.setScalar(.45+q*(final?4.4:2.94)*act.wavePower);
      shock.material.color.setHex(final?0xffef84:0x9affff);
    }
  }};
}

// A tapered, striped sweep. Keep the same vertices through anticipation,
// extension and retreat. The coil starts behind the window for three beats.
const segments=44,sides=12;
export function tentacle(parent,inside,w,h,crossing) {
  const geom=new BufferGeometry(), idx=[], colors=[], c=new Color();
  const pos=new BufferAttribute(new Float32Array((segments+1)*sides*3),3).setUsage(DynamicDrawUsage);
  const nrm=new BufferAttribute(new Float32Array(pos.array.length),3).setUsage(DynamicDrawUsage);
  for(let i=0;i<=segments;i++)for(let j=0;j<sides;j++){
    const k=i*sides+j,l=i*sides+(j+1)%sides;
    if(i<segments)idx.push(k,k+sides,l,l,k+sides,l+sides);
    c.setHex(j>=2&&j<=4 ? (i%4<2?0xffb998:0xff5093) : i%6<3?0xeb3180:0x8028cf);
    c.toArray(colors,colors.length);
  }
  geom.setIndex(idx);geom.setAttribute('position',pos);geom.setAttribute('normal',nrm);
  geom.setAttribute('color',new Float32BufferAttribute(colors,3));
  const out=ceramic(false,null,null,crossing), arm=mesh(parent,geom,out);
  arm.frustumCulled=false;
  const warn=group(parent), p=paint();
  for(let j=0;j<2;j++)for(const s of [-1,1])
    p.add(rounded(.019,.071,.026,.008),cream,j*.043,s*.022,0,s*.85);
  const arrow=p.at(warn,lit(0xffef7b,true));
  const lamps=[];
  for(let i=0;i<3;i++)lamps.push(mesh(warn,disc(.014,.011),lit(gold,true),i*.043-.021,-.084,.01));
  const points=Array.from({length:segments+1},()=>new Vector3());
  const dir=new Vector3(),axis=new Vector3(),side=new Vector3();
  return { dispose(){if(arm.material!==out)out.dispose();}, update(u,pose,eye,base,safe){
    const active=u>=0&&u<4;
    arm.visible=active; warn.visible=active&&(u<3.58||safe);
    if(!active)return;
    const duck=pose==='duck', sign=pose==='leanL'?-1:1;
    const spread=Math.min(.45,w*.38);
    const y=base.y-(duck?.063:.161);
    const size=Math.min(.089,w*.076,h*.14);
    const extend=smooth((u-3)/.36)*(1-smooth((u-3.56)/.44));
    arm.material=extend>0?out:inside;
    warn.position.set(duck?0:sign*spread*.59,Math.min(h*.5-.085,y-(duck?.133:.006)),-.016);
    arrow.rotation.z=duck?-Math.PI/2:sign===1?0:Math.PI;
    arrow.scale.setScalar(safe?1.42:1.05+.18*Math.cos(u*tau));
    arrow.material.color.setHex(safe?0x42ffad:0xffef7b);
    for(let i=0;i<3;i++)lamps[i].material.color.setHex(safe?0x42ffad:i<=u?0xffda24:ink);
    for(let i=0;i<=segments;i++){
      const f=i/segments,q=f*7.6-2.6+.13*Math.sin(u*tau),r=size*(2.24-f*1.7);
      const cx=sign*(-spread*.67+r*Math.cos(q));
      const cy=Math.min(h*.5-size,Math.max(-h*.5+size,y+r*Math.sin(q)));
      const reach=duck?spread*2.35:spread*1.35;
      const x=base.x+sign*(-spread*1.12+reach*f);
      const fy=y+(duck?.022*Math.sin(f*5):.116*Math.cos(f*7));
      const z=Math.min(.53,targetZ(eye.z))-.018;
      const entry=smooth(f/.38);
      points[i].set(cx+(x-cx)*extend,cy+(fy-cy)*extend,
        (-.55+.43*f)*(1-extend)+extend*(-.24+(z+.24)*entry));
    }
    for(let i=0;i<=segments;i++){
      const pt=points[i], r=size*(1-.62*(i/segments)**2)*(i===segments?.02:1);
      dir.subVectors(points[Math.min(i+1,segments)],points[Math.max(0,i-1)]).normalize();
      axis.set(-dir.y,dir.x,0).normalize(); side.crossVectors(dir,axis);
      for(let j=0;j<sides;j++){
        const a=j*tau/sides,ca=Math.cos(a),sa=Math.sin(a);
        const x=ca*axis.x+sa*side.x,y=ca*axis.y+sa*side.y,z=sa*side.z;
        nrm.setXYZ(i*sides+j,x,y,z);
        pos.setXYZ(i*sides+j,pt.x+r*x,pt.y+r*y,pt.z+r*z);
      }
    }
    pos.needsUpdate=nrm.needsUpdate=true;
  }};
}
