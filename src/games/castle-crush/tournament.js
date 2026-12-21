import { Color, DoubleSide, InstancedMesh, Object3D, PlaneGeometry } from '@iwsdk/core';
import { canvasTex, ease } from '../kit.js';
import { brass, Carver, gold, ink, paint, place, plane, roll, surface, TAU } from './craft.js';
import { BLUE, RED, END, OFFSET, LINE } from './rink.js';

function medallion(side) {
  const map=canvasTex(512,256,g=>{
    for (const earned of [false,true]) {
      g.save();
      g.translate(earned?384:128,128);
      const enamel=g.createLinearGradient(0,-120,0,120);
      enamel.addColorStop(0,side===BLUE?'#11204a':'#620e25');
      enamel.addColorStop(1,side===BLUE?'#2d7def':'#fc4b27');
      function ring(r,color,width) {
        g.beginPath();g.arc(0,0,r,0,TAU);
        if (width) { g.strokeStyle=color; g.lineWidth=width; g.stroke(); }
        else {g.fillStyle=color;g.fill();}
      }
      ring(124,'#663215');ring(117,'#ffca59');ring(106,enamel);
      ring(95,earned?'#ffce5d':'#fff6dc72',3);
      const foil=g.createLinearGradient(0,-56,0,48);
      for (const [v,c] of [[0,'#ffffcd'],[.4,'#ffe684'],[.7,'#ed872c'],[1,'#ffe782']]) foil.addColorStop(v,c);
      g.fillStyle=earned?foil:'#0b152081';
      g.lineJoin='round';g.lineWidth=4;g.strokeStyle=earned?'#fff9cd':'#fff4bfa0';
      g.beginPath();
      for(const [x,y] of [[-48,32],[-65,-38],[-31,-12],[0,-59],[31,-12],[65,-38],[48,32]])g.lineTo(x,y);
      g.closePath();g.fill();g.stroke();
      g.fillRect(-49,43,98,11);
      for (const x of [-65,0,65]) {
        g.save();g.translate(x,x?-40:-61);ring(8,earned?'#ffffc8':'#ffe8b897');g.restore();
      }
      g.restore();
    }
  });
  map.repeat.set(.5,1);
  return map;
}

// Each enamel socket has an unlit crown outline. The matching relief turns
// gold on a round win and stays on the rail during the next serve.
function scoreRail(parent) {
  const mount=new Carver(), coins=[];
  for (const side of [BLUE,RED]) {
    const x=-side*1.112;
    const atlas=medallion(side);
    for (let i=0;i<2;i++) {
      const z=OFFSET-.077+i*.34;
      mount.drum(0x5c2b1d,x,.101,z,.116,.07,.108,20,.43);
      mount.drum(brass,x,.126,z+.011,.112,.025,.107,20,.43);
      const map=i===0?atlas:atlas.clone();
      const disc=plane(parent,.205,.205,ink({map,alphaTest:.45}),x,.141,z+.018);
      disc.rotation.x=.43-Math.PI/2;
      coins.push({side,i,disc});
    }
  }
  mount.finish(parent,{metalness:.26});
  return s=>{
    for (const {side,i,disc} of coins) {
      disc.material.map.offset.x=s.wins[side]>i ? .5 : 0;
      const fresh=s.phase==='finish' && s.winner===side && s.wins[side]===i+1;
      const beat=fresh?Math.sin(Math.PI*Math.min(1,s.timer/.63)):0;
      disc.scale.setScalar(1+beat*.2);
      disc.position.y=.141+beat*.045;
    }
  };
}

function trophy(root) {
  const c=new Carver();
  c.drum(0xa34c16,0,.032,0,.176,.052,.184,32);
  c.drum(gold,0,.017,0,.183,.022,.183,32);
  c.drum(0xffdf72,0,.063,0,.187,.017,.19,32);
  for (let j=0;j<8;j++) {
    const a=j*TAU/8;
    c.add(surface(8,3,(u,v)=>{
      const angle=a+(u-.5)*TAU/8, peak=Math.pow(1-2*Math.abs(u),2);
      const h=v*(.043+peak*.127);
      return [(.181+h*.22)*Math.sin(angle),.052+h,(.181+h*.22)*Math.cos(angle)];
    }),gold);
    c.oval(0xffe697,.219*Math.sin(a),.222,.219*Math.cos(a),.022,.022,.022,10);
    c.box(j%2?0xffe48a:0xef3427,.186*Math.sin(a),.04,.186*Math.cos(a),.03,.03,.014,0,a,Math.PI/4);
  }
  const crown=c.finish(root,{side:DoubleSide,metalness:.43,roughness:.23});
  const jewel=new Carver();
  for (let i=0;i<8;i++) {
    const a=i*TAU/8;
    jewel.box(0xffffff,.199*Math.sin(a),.126,.199*Math.cos(a),.035,.044,.018,0,a,.77);
  }
  const gems=jewel.finish(crown,{roughness:.18});
  const random=roll(284), strips=new PlaneGeometry(.023,.056);
  const bits=place(root,new InstancedMesh(strips,ink({side:DoubleSide}),88));
  bits.frustumCulled=false;
  const pose=new Object3D(), hue=new Color();
  const paths=Array.from({length:88},()=>({
    dx:random()*2-1,dz:random()*1.2-.6,vy:1+random()*1.35,delay:random()*.6
  }));
  return s=>{
    crown.visible=bits.visible=!!s.champion && s.phase==='finish';
    if (!crown.visible) return;
    const t=s.timer;
    const k=ease(t/.45)*(1-ease((t-2.12)/.4));
    gems.material.color.set(paint(s.champion));
    crown.scale.setScalar(k);
    crown.position.set(0,.05+.235*k+.033*Math.sin(t*6),OFFSET+.135);
    crown.rotation.set(.19,t*1.5,.065*Math.sin(t*5));
    let n=0;
    for (const [i,p] of paths.entries()) {
      const age=t-p.delay;
      if(age<=0)continue;
      const y=.1+age*(p.vy-1.59*age);
      if(y<.02)continue;
      pose.position.set(p.dx*age+.025*Math.sin(age*9+i),y,OFFSET+.25+p.dz*age*.52);
      pose.rotation.set(i+age*12,age*7,age*9-i);
      pose.scale.setScalar(k);pose.updateMatrix();
      bits.setMatrixAt(n,pose.matrix);
      bits.setColorAt(n++,hue.set(i%3===0?0xffed99:i%3===1?gold:paint(s.champion)));
    }
    bits.count=n;bits.instanceMatrix.needsUpdate=true;
    if(n)bits.instanceColor.needsUpdate=true;
  };
}

// The little winged buckler starts on the blue rail, flies to the
// threatened tower once, then vanishes until the next round.
function guardian(parent) {
  const map=canvasTex(256,128,g=>{
    for(const sign of [-1,1]) {
      g.save();g.translate(128,58);g.scale(sign,1);
      for (let j=0;j<3;j++) {
        g.beginPath();g.moveTo(23,-19+j*16);
        g.quadraticCurveTo(74,-10+j*15,123-j*14,-43+j*23);
        g.quadraticCurveTo(112-j*15,-1+j*25,28,12+j*15);
        g.fillStyle=j%2?'#bdfcff':'#fff9d5';g.fill();
        g.strokeStyle='#c47d27';g.lineWidth=3;g.stroke();
      }
      g.restore();
    }
    g.beginPath();g.moveTo(128,5);g.lineTo(175,22);g.quadraticCurveTo(180,94,128,121);
    g.quadraticCurveTo(76,94,81,22);g.closePath();
    g.fillStyle='#1867c4';g.fill();g.strokeStyle='#ffc44a';g.lineWidth=8;g.stroke();
    g.fillStyle='#f0ffff';g.beginPath();
    for(let i=0;i<8;i++){
      const r=i%2 ? 10 : 30;
      g.lineTo(128+r*Math.sin(i*Math.PI/4),57+r*Math.cos(i*Math.PI/4));
    }
    g.fill();
  });
  const wings=plane(parent,.297,.148,ink({map,alphaTest:.5,side:DoubleSide}));
  wings.rotation.x=-.67;
  return (s,t)=>{
    const saving=s.phase==='point' && s.face==='miss';
    wings.visible=s.guard || saving;
    if (!wings.visible) return;
    const u=saving ? ease(s.timer/.34) : 0;
    wings.position.set(u*s.balls[0].x,.137+u*.225+.008*Math.sin(t*3.4),END+.088-u*(END+.16-LINE));
    wings.scale.setScalar((1+.45*u)*(saving ? 1-ease((s.timer-.4)/.43) : 1));
  };
}

export function tournament(near) {
  const display=scoreRail(near), prize=trophy(near), guard=guardian(near);
  return (s,t)=>{display(s);prize(s);guard(s,t);};
}
