import { Color, InstancedMesh, Object3D, PlaneGeometry } from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, ease } from '../kit.js';
import { Carver, brass, cream, gold, ink, lit, mesh, paint, part, place, plane, roll, TAU } from './craft.js';
import { END, BAT, PUCK, LINE, BLUE, clamp } from './rink.js';

function frost() {
  const rng=roll(831);
  return canvasTex(1024,1536,(g,w,h)=>{
    const blue=g.createLinearGradient(0,0,w*.5,h);
    for(const [f,c] of [[0,'#7fc2dc'],[.21,'#ccedf4'],[.54,'#9bd4e6'],[.85,'#c7e9f4'],[1,'#80b7d1']]) blue.addColorStop(f,c);
    g.fillStyle=blue; g.fillRect(0,0,w,h);
    for (let i=0;i<8500;i++) {
      g.save(); g.translate(rng()*w,rng()*h); g.rotate(rng()*Math.PI);
      g.fillStyle=i%4?'#ffffff4a':'#3285aa28';
      g.fillRect(0,0,3+rng()**5*103,.27+rng()*.81); g.restore();
    }
    g.translate(w/2,h/2);
    g.strokeStyle='#34729867'; g.fillStyle='#3276aa5a'; g.lineWidth=3;
    for(const r of [185,198]) {
      g.beginPath(); g.arc(0,0,r,0,TAU); g.stroke();
    }
    g.fillRect(-w/2,-1,w,2);
    for(let i=0;i<8;i++) {
      g.rotate(TAU/8);
      g.beginPath(); g.moveTo(0,0); g.lineTo(0,i%2?222:129);
      g.lineTo(-18,34); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0,0); g.lineTo(0,i%2?222:129); g.lineTo(18,34);
      g.fillStyle='#edfaff8a'; g.fill(); g.fillStyle='#286e955a';
    }
    g.translate(-w/2,-h/2);
    for (let i=0;i<4;i++) {
      const fade=g.createLinearGradient(0,0,0,62);
      fade.addColorStop(0,'#133451ad'); fade.addColorStop(1,'#43769300');
      g.fillStyle=fade; g.fillRect(0,0,i%2?h:w,62);
      g.translate(i%2?h:w,0); g.rotate(Math.PI/2);
    }
  });
}

function wood() {
  const rng=roll(4442);
  return canvasTex(512,256,(g,w,h)=>{
    g.fillStyle='#9e592c'; g.fillRect(0,0,w,h);
    for(let i=0;i<1200;i++){
      const y=rng()*h;
      g.beginPath(); g.moveTo(0,y);
      g.bezierCurveTo(98,y+7,365,y-9,512,y);
      g.lineWidth=.18+rng()**4*4;
      g.strokeStyle=i%2?'#39162738':'#ffc07538'; g.stroke();
    }
    for (let i=0;i<10;i++) {
      g.strokeStyle='#581f1161'; g.beginPath();
      g.ellipse(293,112,12+i*5,4+i*1.8,-.016,0,TAU); g.stroke();
    }
    for(let i=0;i<920;i++){
      g.fillStyle=i%2?'#fcd99060':'#43152045';
      g.fillRect(rng()*512,rng()*256,rng()**4*33+1,rng()**3*6+.6);
    }
    g.strokeStyle='#ffd282aa'; g.lineWidth=6; g.strokeRect(0,0,w,h);
  });
}

// Split both the continuous ice UVs and the wood at the glass, so even at
// grazing angles only the projecting section is visible outside the window.
export function table(near,far,seam) {
  const ice=frost(), grain=wood();
  for (const behind of [false,true]) {
    const root=behind?far:near, a=behind?-END:seam,b=behind?seam:END;
    const geo=new PlaneGeometry(2,b-a);
    const uv=geo.attributes.uv;
    for (let i=0;i<4;i++) uv.setY(i,.5-(uv.getY(i)===1?a:b)/(2*END));
    mesh(root,geo,ink({map:ice}),0,0,(a+b)/2).rotation.x=-Math.PI/2;
    const plank=new Carver(), hardware=new Carver();
    const end=behind?-1:1;
    const beam=new RoundedBoxGeometry(b-a,.205,.109,1,.012);
    for (const side of [-1,1]) {
      const x=side*1.054;
      plank.add(beam,0xffebe4,x,-.026,(a+b)/2,1,1,1,0,Math.PI*.5);
      hardware.box(0xb67832,side*.998,.065,(a+b)/2,.007,.014,b-a);
      hardware.box(0x552632,x,-.073,(a+b)/2,.119,.041,b-a);
      hardware.box(brass,x,-.046,(a+b)/2,.117,.016,b-a);
      const n=behind?2:3;
      for(let i=0;i<n;i++) {
        const z=(i+.5)/n*(b-a)+a;
        hardware.box(brass,x,.028,z,.121,.118,.08);
        hardware.box(gold,x,.084,z,.124,.009,.068);
        for(const dz of [-.026,.026]) hardware.box(0xffd584,x,.089,z+dz,.117,.003,.005);
        hardware.oval(0x6e3515,x,.09,z,.019,.006,.019,10);
        hardware.oval(0xffda68,x,.094,z,.016,.009,.016,10);
        hardware.oval(gold,x-side*.061,.042,z,.006,.017,.017,8);
      }
      hardware.box(brass,x,.026,end*(END+.049),.126,.121,.127);
      hardware.oval(gold,x,.091,end*(END+.049),.025,.014,.025,8);
    }
    plank.add(new RoundedBoxGeometry(2,.2,.104,1,.009),0xffffff,0,-.024,end*(END+.052));
    for(const x of [-.69,0,.69]) {
      hardware.box(brass,x,-.005,end*(END+.052),.092,.174,.118);
      hardware.oval(gold,x,.087,end*(END+.052),.017,.01,.017,10);
      hardware.oval(gold,x,.016,end*(END+.11),.018,.018,.009,10);
    }
    hardware.box(0x663035,0,-.108,(a+b)/2,2.196,.064,b-a);
    hardware.box(gold,0,-.072,end*(END+.103),2.21,.016,.012);
    plank.finish(root,{map:grain,roughness:.72});
    hardware.finish(root,{roughness:.39,metalness:.32});
  }
}

export function mallet(parent,side) {
  const p=new Carver(), c=paint(side);
  p.drum(0x48272a,0,.013,0,BAT,.024,BAT,32);
  p.drum(brass,0,.027,0,BAT,.01,BAT,32);
  p.drum(c,0,.051,0,BAT,.045,BAT-.003,32);
  p.drum(c,0,.079,0,BAT-.004,.011,BAT-.015,32);
  p.drum(gold,0,.086,0,.122,.004,.122,32);
  p.drum(c,0,.089,0,.115,.005,.115,32);
  p.drum(c,0,.114,0,.063,.051,.041,20);
  p.oval(c,0,.156,0,.066,.059,.066,18);
  const bat=p.finish(parent,{roughness:.37});
  return b=>{
    bat.position.set(b.x,0,b.z);
    bat.material.color.set(b.ice>0?0x50edff:0xffffff);
    bat.material.emissive.set(b.ice>0?0x3892cb:0);
  };
}

export function coin(parent) {
  const c=new Carver();
  c.drum(0xab5013,0,.014,0,PUCK,.023,PUCK,32);
  c.drum(0xffbd1a,0,.032,0,PUCK,.027,PUCK,32);
  c.drum(0xffed89,0,.047,0,PUCK,.006,PUCK-.005,32);
  c.drum(0xf59a0e,0,.051,0,PUCK-.013,.004,PUCK-.013,32);
  for (let i=0;i<4;i++) c.box(0xffef8a,0,.056,0,.012,.006,i%2?.066:.097,0,i*Math.PI/4);
  return c.finish(parent,{metalness:.46,roughness:.29,emissive:0x8e4100});
}

function stamp() {
  const rng=roll(131);
  return canvasTex(128,128,g=>{
    g.fillStyle='#fff9ed'; g.fillRect(0,0,128,128);
    for(let i=0;i<450;i++){
      g.fillStyle=i%2?'#98493012':'#fffdf136';
      g.fillRect(rng()*128,rng()*128,1+rng()**2*31,rng()*3);
    }
    const fade=g.createLinearGradient(0,0,0,128);
    fade.addColorStop(0,'#fff5d700'); fade.addColorStop(.83,'#9a3c0a11'); fade.addColorStop(1,'#57291070');
    g.fillStyle=fade; g.fillRect(0,0,128,128);
    g.strokeStyle='#70472f7f'; g.lineWidth=5; g.strokeRect(0,0,128,128);
  });
}

function badge(side) {
  return canvasTex(128,192,g=>{
    if(side===BLUE) {
      g.beginPath(); g.moveTo(7,8); g.lineTo(121,8); g.lineTo(117,136); g.lineTo(64,185); g.lineTo(11,136); g.closePath();
      g.fillStyle='#21428c'; g.fill(); g.strokeStyle='#ffce7d'; g.lineWidth=7; g.stroke();
      g.fillStyle='#ffe39c';
      g.fillRect(60,54,8,86);
      for (const i of [-1,0,1]) {
        g.beginPath(); g.ellipse(64+i*19,62+Math.abs(i)*22,9,26,i*.62,0,TAU); g.fill();
      }
    } else {
      g.fillStyle='#481e1b'; g.beginPath(); g.arc(64,73,36,Math.PI,TAU);
      g.lineTo(100,151); g.lineTo(28,151); g.closePath(); g.fill();
      g.lineWidth=6; g.strokeStyle='#b87b42'; g.stroke();
    }
  });
}

// The blocks are the actual tower, not a second debris model. Each course
// staggers its joints. Outbound splinters and returning bricks share one pool.
export function keeps(parent,side) {
  const rng=roll(93+side), blocks=[], trim=[];
  const temp=new Object3D(), color=new Color();
  const cloth=badge(side);
  for (const [id,cx] of [-.69,0,.69].entries()) {
    const detail=part(parent,cx,0,LINE*side);
    trim.push(detail);
    const rivets=new Carver();
    for(const i of [-1,1]) {
      rivets.oval(gold,i*.087,side===BLUE?.157:.033,.143,.014,.014,.012,8);
    }
    if (side===BLUE) rivets.box(brass,0,.156,.141,.178,.01,.01);
    rivets.finish(detail,{metalness:.36});
    plane(detail,side===BLUE?.106:.079,.136,ink({map:cloth,alphaTest:.5}),0,.089,.151);
    function brick(x,y,z,w,h,d,team=false) {
      const tint=color.set(team?paint(side):cream).multiplyScalar(.67+y*.87+rng()*.19).clone();
      blocks.push({id, x:x+cx,y,z:z+LINE*side,w:w-.002,h:h-.001,d:d-.002,tint,
        vx:(rng()-.5)*.85+x*3,vy:.62+rng()*.89,vz:-side*(rng()*.47+.09)+z*1.9,
        spin:rng()*14-7, offset:rng()*.15});
    }
    for(let j=0;j<4;j++) {
      const size=[.284,.264,.254,.29][j], y=.026+.052*j;
      const count=j%2?3:2, w=size/count;
      for(const sign of [-1,1]) {
        for(let i=0;i<count;i++)
          brick((i-(count-1)*.5)*w,y,sign*size*.33,w,.052,.34*size,j===3);
      }
      brick(0,y,0,size,.052,.32*size,j===3);
    }
    for(const i of [-1,0,1]) for(const j of [-1,0,1]) {
      if (i||j) brick(i*.112,.234,j*.112,.066,.052,.066,true);
    }
  }
  const bricks=place(parent,new InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.067),
    lit({map:stamp(),roughness:.82}),blocks.length));
  bricks.frustumCulled=false;
  let last;
  return s=>{
    const offset=side===BLUE?0:3;
    const key=s.towers.slice(offset,offset+3).map(t=>t.up).join();
    if (last===key && (s.phase!=='rebuild') && s.towers.slice(offset,offset+3).every(t=>t.up || s.time-t.broken>1.3)) return;
    last=key;
    trim.forEach((obj,i)=>{obj.visible=s.towers[i+offset].up || (s.phase==='rebuild' && s.timer>1.36);});
    let n=0;
    for (const b of blocks) {
      const tower=s.towers[b.id+offset];
      let scale=1,x=b.x,y=b.y,z=b.z,angle=0;
      if (!tower.up) {
        if (s.phase==='rebuild') {
          const u=ease((s.timer-b.y*2.3-b.offset)/.64);
          x+=b.vx*(1-u)*.45; y+=(1-u)*.43; z+=b.vz*(1-u)*.33;
          angle=(1-u)*b.spin; scale=Math.min(1,u*2);
        } else {
          const t=s.time-tower.broken;
          scale=clamp((1.06+b.offset-t)*3,0,1);
          if (scale===0) continue;
          x+=b.vx*t*.62; z+=b.vz*t*.6; angle=t*b.spin;
          const arc=b.y+t*(b.vy-2.52*t);
          y=arc>.04?arc:.034+Math.abs(Math.sin((arc-.04)*5))*.051*Math.exp(arc*3);
        }
      }
      temp.position.set(x,y,z); temp.rotation.set(angle,angle*.26,-angle*.6);
      temp.scale.set(b.w*scale,b.h*scale,b.d*scale); temp.updateMatrix();
      bricks.setMatrixAt(n,temp.matrix); bricks.setColorAt(n++,b.tint);
    }
    bricks.count=n; bricks.instanceMatrix.needsUpdate=true; bricks.instanceColor.needsUpdate=true;
  };
}
