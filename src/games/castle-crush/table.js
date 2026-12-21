import { Color, Float32BufferAttribute, InstancedMesh, Object3D, PlaneGeometry, SRGBColorSpace, TextureLoader } from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, ease } from '../kit.js';
import { Carver, brass, cream, gold, ink, lit, mesh, paint, part, place, plane, roll, TAU } from './craft.js';
import iceUrl from './rink.webp?url';
import { END, REACH, BAT, KNIGHT_BAT, PUCK, LINE, BLUE, clamp } from './rink.js';

// Shared UVs and a continuous rim shadow across the glass seam. Align
// the hand-painted stripe with the physical half-line at z = 0.
function iceSheet(root,ice,a,b) {
  const geo=new PlaneGeometry(2,b-a,32,Math.ceil((b-a)*20));
  const {uv,position}=geo.attributes;
  const colors=[];
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), z=(a+b)*.5-position.getY(i);
    // Keep the painted compass circular and the end trim at its original
    // size. Only stretch the open ice between the two markings.
    const d=Math.abs(z), centre=.5, trim=.35;
    const sample=d<centre ? d : d>END-trim ? REACH-(END-d)
      : centre+(d-centre)*(REACH-centre-trim)/(END-centre-trim);
    uv.setY(i,.509-Math.sign(z)*sample*(z>0?.509:.491)/REACH);
    const edge=Math.min(1-Math.abs(x),END-d);
    const light=1-.53*Math.exp(-edge*22);
    const sun=Math.exp(-((.79+x+.56*z)**2)*6);
    colors.push(light*(.88+.21*sun),light*(.93+.04*sun),.93*light+.033);
  }
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  return mesh(root,geo,ink({map:ice,vertexColors:true}),0,0,(a+b)*.5);
}

function wood() {
  const rng=roll(4442);
  return canvasTex(512,256,(g,w,h)=>{
    const wash=g.createLinearGradient(0,0,0,256);
    for (const [k,c] of [[0,'#794126'],[.14,'#ae6227'],[.38,'#c8874c'],[.7,'#80401d'],[.95,'#64321b'],[1,'#d79f5b']]) wash.addColorStop(k,c);
    g.fillStyle=wash;g.fillRect(0,0,w,h);
    for(let i=0;i<750;i++){
      const y=rng()*h;
      g.beginPath(); g.moveTo(0,y);
      g.bezierCurveTo(98,y+12*Math.sin(y/43),365,y-24*Math.sin(y/33),512,y+rng()*6);
      g.lineWidth=.18+rng()**4*4;
      g.strokeStyle=i%2?'#3916272f':'#ffc0752f'; g.stroke();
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
    for(const y of [30,226]){
      g.fillStyle='#3b1b19';g.fillRect(0,y-5,512,11);
      g.fillStyle='#fad784';g.fillRect(0,y-2,512,4);
    }
    for(let x=0;x<512;x+=32) {
      g.fillStyle='#5a2a1e';g.beginPath();g.moveTo(x-10,128);g.lineTo(x,89);
      g.lineTo(x+10,128);g.lineTo(x,167);g.fill();
      g.fillStyle='#d89849';g.fillRect(x-2,117,4,22);
    }
  });
}

// Split both the continuous ice UVs and the wood at the glass, so even at
// grazing angles only the projecting section is visible outside the window.
export function table(near,far,seam) {
  let loaded=false;
  const sheets=[],grain=wood();
  const ice=new TextureLoader().load(iceUrl,()=>{loaded=true;},undefined,()=>{
    for(const sheet of sheets){
      sheet.material.map=null;
      sheet.material.color.set(0x99d7ed);
      sheet.material.needsUpdate=true;
    }
    loaded=true;
  });
  ice.colorSpace=SRGBColorSpace;
  ice.anisotropy=4;
  for (const behind of [false,true]) {
    const root=behind?far:near, a=behind?-END:seam,b=behind?seam:END;
    const iceMesh=iceSheet(root,ice,a,b);
    iceMesh.rotation.x=-Math.PI/2;
    sheets.push(iceMesh);
    const plank=new Carver(), hardware=new Carver();
    const end=behind?-1:1;
    const count=Math.max(1,Math.round((b-a)/REACH)), length=(b-a)/count;
    const beam=new RoundedBoxGeometry(length,.205,.109,1,.012);
    for (const side of [-1,1]) {
      const x=side*1.054;
      for (let i=0;i<count;i++)
        plank.add(beam,0xffebe4,x,-.026,a+(i+.5)*length,1,1,1,0,Math.PI*.5);
      hardware.box(0xffcc69,side*.998,.065,(a+b)/2,.007,.014,b-a);
      hardware.box(0x49221e,x,.076,(a+b)/2,.035,.004,b-a);
      hardware.box(0xd7a059,x,.079,(a+b)/2,.008,.004,b-a);
      hardware.box(0x552632,x,-.073,(a+b)/2,.119,.041,b-a);
      hardware.box(brass,x,-.046,(a+b)/2,.117,.016,b-a);
      const n=Math.max(2,Math.round((b-a)/.6));
      for(let i=0;i<n;i++) {
        const z=(i+.5)/n*(b-a)+a;
        hardware.box(brass,x,.028,z,.121,.118,.08);
        hardware.box(gold,x,.084,z,.124,.009,.068);
        for(const dz of [-.026,.026]) hardware.box(0xffd584,x,.089,z+dz,.117,.003,.005);
        hardware.oval(0x6e3515,x,.09,z,.019,.006,.019,10);
        hardware.oval(0xffda68,x,.094,z,.016,.009,.016,10);
        hardware.oval(gold,x-side*.061,.042,z,.006,.017,.017,8);
      }
      hardware.add(new RoundedBoxGeometry(.126,.121,.127,1,.021),brass,x,.026,end*(END+.049));
      hardware.drum(0x783623,x,.086,end*(END+.049),.042,.012,.041,8);
      hardware.drum(gold,x,.096,end*(END+.049),.036,.012,.032,8);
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
    hardware.finish(root,{roughness:.34,metalness:.36});
  }
  return ()=>loaded;
}

export function mallet(parent,side) {
  const p=new Carver(), c=paint(side);
  p.drum(0x48272a,0,.013,0,BAT,.024,BAT,32);
  p.drum(brass,0,.027,0,BAT,.01,BAT,32);
  p.drum(c,0,.051,0,BAT,.045,BAT-.003,32);
  p.drum(c,0,.079,0,BAT-.004,.011,BAT-.015,32);
  p.drum(gold,0,.086,0,.158,.004,.158,32);
  p.drum(c,0,.089,0,.148,.005,.148,32);
  p.drum(c,0,.114,0,.063,.051,.041,20);
  p.oval(c,0,.156,0,.066,.059,.066,18);
  // Lacquered enamel, a scalloped grip and a double line of gilt studs.
  for (let i=0;i<16;i++) {
    const a=i*TAU/16;
    p.oval(i%2 ? brass : gold,.097*Math.cos(a),.091,.097*Math.sin(a),.006,.003,.006,6);
  }
  p.drum(gold,0,.125,0,.053,.009,.054,20);
  p.drum(brass,0,.21,0,.026,.008,.028,12);
  p.drum(gold,0,.216,0,.026,.005,.02,12);
  const bat=p.finish(parent,{roughness:.29});
  const scale=side===BLUE ? 1 : KNIGHT_BAT/BAT;
  bat.scale.set(scale,1,scale);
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
    for (const y of [.045,.154]) {
      const size=y>.1?.269:.286;
      rivets.box(brass,0,y,0,size,.011,size);
      rivets.box(gold,0,y+.005,0,size+.002,.004,size+.002);
    }
    // Recessed crown in the battlement. Visible even when looking down.
    rivets.drum(gold,0,.209,0,.077,.01,.077,16);
    rivets.drum(side===BLUE?0x14307a:0x8e1d2a,0,.216,0,.067,.006,.067,16);
    rivets.box(gold,0,.221,.024,.065,.004,.012);
    for (const i of [-1,0,1]) {
      rivets.box(gold,i*.024,.221,0,.016,.005,i===0?.065:.048,0,-i*.28);
      rivets.oval(0xffec91,i*.032,.223,i===0?-.035:-.027,.009,.005,.009,7);
    }
    rivets.finish(detail,{metalness:.36});
    plane(detail,side===BLUE?.106:.079,.136,ink({map:cloth,alphaTest:.5}),0,.089,.151);
    function brick(x,y,z,w,h,d,team=false) {
      const tint=color.set(team?paint(side):cream).multiplyScalar(.61+y*1.28+rng()*.245).clone();
      blocks.push({id, x:x+cx,y,z:z+LINE*side,w:w-.002,h:h-.001,d:d-.002,tint,
        vx:(rng()-.5)*.85+x*3,vy:.62+rng()*.89,vz:-side*(rng()*.47+.09)+z*1.9,
        spin:rng()*14-7, offset:rng()*.15});
    }
    for(let j=0;j<4;j++) {
      const size=[.284,.263,.247,.29][j], y=.026+.052*j;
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
  const bricks=place(parent,new InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.091),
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
