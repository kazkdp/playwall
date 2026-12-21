import { DoubleSide, Vector3 } from '@iwsdk/core';
import { canvasTex, clamp01 } from '../kit.js';
import { Carver, gold, brass, cream, scarlet, lit, mesh, part, surface } from './craft.js';
import { OFFSET } from './rink.js';

const maroon=0x791f27, copper=0xf66937, steel=0x9fb1c7, shadow=0x302332;
const moods=['focus','parry','hurt','miss','cheer','win','bow','blink'];

// An atlas keeps expressions sharp at arm's length, with no canvas uploads mid-rally.
function portrait() {
  const map=canvasTex(1024,512,g=>{
    for (const [i,mood] of moods.entries()) {
      g.save(); g.translate(i%4*256,Math.floor(i/4)*256);
      const grin=mood==='parry'||mood==='win'||mood==='cheer';
      const sad=mood==='hurt', shock=mood==='miss'||sad;
      const shut=mood==='bow'||mood==='blink'||mood==='win';
      function spot(x,y,w,h,c) {
        g.fillStyle=c; g.beginPath(); g.ellipse(x,y,w,h,0,0,2*Math.PI); g.fill();
      }
      function line(x,y,a,b,u,v,w,c='#492027') {
        g.strokeStyle=c; g.lineWidth=w; g.lineCap='round'; g.beginPath();
        g.moveTo(x,y); g.quadraticCurveTo(a,b,u,v); g.stroke();
      }
      const skin=g.createRadialGradient(128,125,25,128,130,148);
      skin.addColorStop(0,'#ffda9f'); skin.addColorStop(.74,'#ffbb81'); skin.addColorStop(1,'#d4774a');
      g.fillStyle=skin; g.fillRect(0,0,256,256);
      for (const side of [-1,1]) {
        g.save(); g.translate(128,130); g.scale(side,1);
        const blush=g.createRadialGradient(66,26,3,66,26,29);
        blush.addColorStop(0,'#ec674f8f'); blush.addColorStop(1,'#ed684a00');
        spot(66,26,29,25,blush);
        for (const j of [0,1,2]) spot(55+j*7,26-Math.sin(j*3)*4,1.5,1.7,'#b94d3d');
        if (shut) line(20,1,44,grin?-28:13,64,-3,6);
        else {
          spot(43,-4,24,shock?28:23,'#502331');
          spot(42,-1,23,shock?26:21,'#fff8e8');
          spot(37,0,shock?11:15,shock?16:20,'#753217');
          spot(37,6,10,12,'#cb6423'); spot(37,-3,9,14,'#2b1618');
          spot(37-side*5,-11,4.3,5,'white'); spot(37+side*5,4,2,2,'white');
          if (!shock) {
            g.fillStyle='#ffca8d'; g.beginPath(); g.moveTo(12,-38); g.lineTo(72,-38);
            g.lineTo(72,-32); g.lineTo(12,-8); g.fill();
          }
        }
        if (sad) {
          line(17,-38,44,-19,69,-25,7);
          spot(57,28,4.5,12,'#81deff'); spot(56,31,1.5,4,'white');
        } else if (shock||grin||mood==='bow') line(18,-30,45,-52,69,-34,6);
        else line(14,-13,34,-16,66,-39,8);
        g.restore();
      }
      line(125,146,122,151,130,151,2,'#b25f48');
      if (grin) {
        spot(128,170,28,17,'#6b2222'); spot(128,179,18,7,'#e77165');
        g.fillStyle='ivory'; g.fillRect(106,158,44,7);
      } else if (sad) line(110,179,126,160,146,179,4);
      else if (shock) spot(128,171,10,13,'#7f3231');
      else line(105,168,125,187,153,165,3);
      g.restore();
    }
  });
  map.repeat.set(.25,.5);
  return map;
}

// Curved, ridged vanes. A serrated trailing edge breaks up the silhouette.
function plume(head) {
  const pivot=part(head,0,.31,0);
  const batch=new Carver();
  for (const [j,color] of [0xffe9bd,0xb71822,0xff412a].entries()) {
    const len=[.64,.54,.47][j], rise=[.188,.304,.342][j];
    const vane=(u,v)=>{
      const a=u*2.29;
      const width=.112*Math.pow(Math.sin(u*Math.PI),.62)*(1-.18*(Math.floor(u*32)%2));
      const w=width*(v-.5)*1.76;
      return [len*Math.sin(a*.824)-w*Math.cos(a),rise*Math.sin(a*(j===0?1.47:1.19))+w*Math.sin(a),j*.067-.052-u*.08+.037*Math.sin(v*Math.PI)];
    };
    batch.add(surface(32,4,vane),color);
    batch.add(surface(20,1,(u,v)=>{
      const [x,y,z]=vane(u,.5); return [x,y+(v-.5)*.012,z+.004];
    }),j?0xff9361:0xffc564);
  }
  batch.finish(pivot,{side:DoubleSide});
  return pivot;
}

function helm(head) {
  const h=new Carver();
  h.oval(0x512520,0,.012,-.035,.269,.25,.232,24);
  // Hair, a turned-up great helm and a pierced, gold-edged brow.
  for (const i of [-1,1]) {
    h.oval(0xffac71,.236*i,-.028,.025,.041,.059,.044);
    h.oval(0x562c1b,.207*i,.012,.123,.048,.123,.056,12,0,0,.31*i);
    h.oval(scarlet,.246*i,.012,-.047,.05,.16,.172,14,0,0,.13*i);
    h.drum(brass,.28*i,.083,.031,.071,.038,.067,20,0,0,Math.PI/2);
    h.drum(gold,.304*i,.083,.031,.048,.016,.045,16,0,0,Math.PI/2);
  }
  for (let j=-3;j<=3;j++) {
    h.oval(j%2?0x512514:0x68371e,j*.054,.092+Math.abs(j)*.005,.201-j*j*.007,.046,
      j===0?.076:.062,.037,12,0,0,.47*Math.sin(j+1));
  }
  h.add(surface(32,8,(u,v)=>{
    const r=Math.cos(v*1.57);
    return [Math.sin(u*6.283)*.3*r,.096+.222*Math.sin(v*1.57),Math.cos(u*6.283)*r*.272-.018];
  }),scarlet);
  const visor=(a,t,r)=>{
    const centre=Math.max(0,1-Math.abs(a)/1.36);
    return [r*Math.sin(a),.041+.084*centre+t*(.125+.082*centre),r*Math.cos(a)+.025*centre];
  };
  for(const [y,c] of [[-.06,gold],[0,maroon],[.95,copper],[1.011,gold]]) {
    h.add(surface(28,1,(u,v)=>visor((u-.5)*2.68,y+v*.066,.308)),c);
  }
  for (let i=-4;i<=4;i++) {
    const a=i*.28;
    h.add(surface(4,1,(u,v)=>visor(a+(u-.5)*.284,.02+.95*v,.303)),scarlet);
    if(i!==0) {
      h.add(surface(1,1,(u,v)=>visor(a+(u-.5)*.119,.18+.64*v,.306)),0x621d1b);
      h.add(surface(1,1,(u,v)=>visor(a+(u-.5)*.083,.24+.55*v,.309)),0x26181b);
    }
  }
  h.box(gold,0,.226,.337,.017,.219,.013);
  h.box(0x8a3019,0,.184,.344,.049,.049,.012,0,0,.785);
  h.box(gold,0,.184,.352,.036,.036,.009,0,0,.785);
  for(const i of [-1,1]) {
    for(const j of [1,2,3,4]){
      const [x,y,z]=visor(i*j*.28,.09,.311);
      h.oval(gold,x,y,z,.008,.008,.008,6);
    }
    h.add(surface(10,1,(u,v)=>{
      const a=Math.PI*u*.5;
      return [i*(.125+.011*v)*Math.cos(a),.098+.224*Math.sin(a),.253*Math.cos(a)-.032];
    }),brass);
  }
  h.drum(brass,0,.314,0,.056,.049,.038);
  h.drum(gold,0,.339,0,.049,.012);
  h.finish(head,{side:DoubleSide,roughness:.38,metalness:.22});
}

function mantle(torso) {
  const heraldry=canvasTex(256,128,g=>{
    g.fillStyle='#ca262a'; g.fillRect(0,0,256,128);
    g.strokeStyle='#ffb75e'; g.lineWidth=4; g.strokeRect(6,6,244,116);
    g.fillStyle='#ffdfa0';
    for(let j=-1;j<=1;j++) {
      const x=153+j*23, y=j===0?27:43;
      g.fillRect(x-9,y,19,91-y);
      for(const i of [-1,0,1]) g.fillRect(x-10+i*8,y-6,5,8);
    }
    g.fillRect(125,57,60,34);
    g.fillStyle='#ca262a'; g.fillRect(148,79,12,13);
    g.beginPath(); g.arc(154,79,6,0,Math.PI*2); g.fill();
  });
  const cape=mesh(torso,surface(18,5,(u,v)=>[u*.86,.1+v*.31,-.13-u*.25]),
    lit({map:heraldry,side:DoubleSide}));
  const pos=cape.geometry.attributes.position;
  return t=>{
    for(let i=0;i<pos.count;i++) {
      const u=(i%19)/18,v=Math.floor(i/19)/5;
      pos.setY(i,.1+.31*v+u*(.11+.076*Math.sin(9*u-t*3.6)));
      pos.setZ(i,-.13-u*.25+u*.046*Math.sin(7*u-t*4+v*2));
    }
    pos.needsUpdate=true;
    cape.geometry.computeVertexNormals();
  };
}

function arm(parent) {
  const up=new Carver();
  up.drum(maroon,0,.5,0,.084,1,.072);
  for (let i=0;i<3;i++) {
    up.drum(i===1?brass:scarlet,0,.26+i*.19,0,.115-i*.009,.26,.123-i*.009);
  }
  const lower=new Carver();
  lower.drum(steel,0,.5,0,.08,1,.056);
  lower.drum(brass,0,.12,0,.093,.09,.086);
  lower.drum(0x485063,0,.8,0,.07,.11,.07);
  for (const y of [.32,.53,.75]) {
    const r=.091-y*.026;
    lower.drum(0x50627e,0,y,0,r,.034,r);
    lower.drum(0xc6d1d8,0,y+.04,0,r,.052,r+.001);
  }
  const hand=new Carver();
  hand.oval(steel,0,0,0,.089,.063,.075);
  for (let i=0;i<4;i++) {
    hand.oval(i%2?steel:0xd3ddea,(i-1.5)*.035,-.025,.05,.021,.052,.04,8,-.35);
  }
  hand.oval(steel,.07,-.026,.012,.029,.047,.044,8);
  const upper=up.finish(parent), fore=lower.finish(parent,{metalness:.33}), fist=hand.finish(parent);
  const yAxis=new Vector3(0,1,0), dir=new Vector3();
  const shoulder=new Vector3(), elbow=new Vector3();
  function link(o,from,to) {
    o.position.copy(from); dir.subVectors(to,from);
    o.scale.y=dir.length(); o.quaternion.setFromUnitVectors(yAxis,dir.normalize());
  }
  return (x,y,bat,raise)=>{
    shoulder.set(x-.282,y+.316,-OFFSET-1.81);
    elbow.set(.46*bat.x+.54*x-.32,y+.438+raise*.07,-OFFSET-1.405);
    fist.position.set(bat.x,.206+raise*.42,bat.z-.017);
    link(upper,shoulder,elbow); link(fore,elbow,fist.position);
  };
}

export function knight(parent) {
  const root=part(parent), torso=part(root), head=part(torso,0,.592,.069);
  head.scale.setScalar(1.134);
  torso.scale.set(1.15,1.12,1.13);
  const b=new Carver();
  b.oval(maroon,0,.066,0,.262,.284,.177);
  b.oval(scarlet,0,.165,.045,.237,.178,.145);
  b.drum(brass,0,.286,0,.205,.055,.171);
  b.oval(gold,0,.24,.189,.043,.043,.019);
  b.oval(0xb11c1c,0,.24,.204,.027,.027,.013);
  for (let i=0;i<3;i++) {
    b.box(0x732128,0,.119+i*.035,.179,.249-i*.023,.021,.012);
    b.box(gold,0,.126+i*.035,.188,.25-i*.023,.007,.006);
  }
  for(const side of [-1,1]) {
    b.oval(0x9e2820,.252*side,.24,0,.131,.121,.138);
    b.drum(gold,.26*side,.216,0,.139,.027,.141,16,0,0,.42*side);
    b.oval(scarlet,.253*side,.263,0,.137,.119,.146);
    b.oval(gold,.253*side,.261,.148,.019,.019,.015,8);
  }
  b.finish(torso,{roughness:.34,metalness:.19});
  const waving=mantle(torso), reach=arm(parent);
  const face=portrait();
  mesh(head,surface(24,14,(u,v)=>{
    const a=(u-.5)*3.5, f=(v-.5)*Math.PI;
    return [.244*Math.sin(a)*Math.cos(f),.217*Math.sin(f)-.018,.242*Math.cos(a)*Math.cos(f)+.009];
  }),lit({map:face,roughness:.88}));
  helm(head);
  const feather=plume(head);
  let x=.228;
  return (s,dt,t)=>{
    const won=s.face==='win', bow=s.face==='bow' ? Math.sin(Math.PI*clamp01(s.timer/1.5)) : 0;
    const cheer=won || s.face==='cheer';
    const lift=cheer?.065*Math.abs(Math.sin(s.timer*8)):0;
    const hurt=s.face==='hurt' ? Math.min(1,s.reaction*3) : 0;
    const flinch=s.face==='miss' ? Math.sin(s.reaction*5.4) : 0;
    x+=(s.red.x*.81+.228-x)*Math.min(1,dt*8);
    root.position.set(x,.014*Math.sin(t*3.4)+lift-.045*hurt+.106*bow,-OFFSET-1.875);
    torso.rotation.x=.07+bow*.72-.16*flinch-.11*lift;
    torso.rotation.z=.055*Math.sin(t*3)+hurt*.1*Math.sin(t*29);
    head.rotation.set(.14+.35*bow-.24*flinch+.23*hurt-.23*Number(cheer),
      .5*(s.balls[0].x-x),s.face==='parry'?-.16:0);
    feather.rotation.z=.06*Math.sin(6*t)-.1*bow;
    const i=moods.indexOf(s.face==='focus' && t%3.8<.112?'blink':s.face);
    face.offset.set((i%4)*.25,i<4?.5:0);
    reach(x,root.position.y,s.red,won?1:0);
    waving(t);
  };
}
