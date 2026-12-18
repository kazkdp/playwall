import {
  Group, Mesh, PlaneGeometry, MeshBasicMaterial, BoxGeometry, Pressed,
  PokeInteractable, Shape, ExtrudeGeometry, TorusGeometry,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { gold } from './sugar.js';
import { clamp } from './play.js';
import { keys } from './dive-input.js';
import { acts, names } from './dive.js';

const ink='#321037', cream='#fff6df', yellow='#ffdc53';
const basic=color=>new MeshBasicMaterial({color,toneMapped:false});
function plate(root,w,h,x,y,z,W,H) {
  const map=canvasTex(W,H,()=>{});
  const g=map.image.getContext('2d');
  const mesh=new Mesh(new PlaneGeometry(w,h),new MeshBasicMaterial({
    map,transparent:true,toneMapped:false,alphaTest:.08,
  }));
  mesh.position.set(x,y,z);
  root.add(mesh);
  let old;
  return {mesh,paint(key,draw) {
    if (old===key) return;
    old=key;
    g.clearRect(0,0,W,H);
    g.save();
    g.lineCap=g.lineJoin='round';
    g.textAlign='center';
    g.textBaseline='middle';
    draw(g,W,H);
    g.restore();
    map.needsUpdate=true;
  }};
}
function round(g,x,y,w,h,r,c) {
  g.fillStyle=c;
  g.beginPath();
  g.roundRect(x,y,w,h,r);
  g.fill();
}
function gradient(g,y,h,a,b) {
  const c=g.createLinearGradient(0,y,0,y+h);
  c.addColorStop(0,a);
  c.addColorStop(1,b);
  return c;
}
function text(g,line,x,y,size,width,color=cream,outline=0) {
  g.font='900 '+size+'px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  if (outline) {
    g.lineWidth=outline;
    g.strokeStyle=ink;
    g.strokeText(line,x,y,width);
  }
  g.fillStyle=color;
  g.fillText(line,x,y,width);
}
function spark(g,x,y,r,c) {
  g.beginPath();
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/5;
    g.lineTo(x+Math.sin(a)*r*(i%2 ? .48 : 1),y-Math.cos(a)*r*(i%2 ? .48 : 1));
  }
  g.closePath();
  g.fillStyle=c;
  g.fill();
}
function marquee(g,w) {
  g.translate(w/2,0);
  text(g,'J E L L Y   J A M',0,44,58,584,cream,17);
  const line='STAGE DIVE';
  g.font='900 156px sans-serif';
  const advance=Array.from(line,c=>g.measureText(c).width);
  let x=-advance.reduce((a,b)=>a+b)/2;
  for(let i=0;i<line.length;i++) {
    const at=x+advance[i]/2;
    g.save();
    g.translate(at,162+18*(at/520)**2);
    g.rotate(at*.00016+(i%2 ? .041 : -.033));
    const color=i<5 ? gradient(g,-52,113,'#fffabb','#ffad18') : gradient(g,-52,113,'#c1ffff','#27edda');
    text(g,line[i],0,11,156,190,'#c83b68',33);
    text(g,line[i],0,0,156,190,color,12);
    g.restore();
    x+=advance[i];
  }
  for(const sign of [-1,1]) {
    spark(g,sign*650,138,51,yellow);
    spark(g,sign*578,56,21,cream);
    spark(g,sign*372,39,16,yellow);
  }
}
function button(g,w,h,action) {
  const back=action==='menu', free=action==='free', again=action==='again';
  const shade=free || again ? ['#cafffb','#38e7d9'] : ['#fff6ad','#ffbc21'];
  round(g,3,2,w-6,h-5,h*.41,back ? '#411d65' : gradient(g,0,h,...shade));
  round(g,28,11,w-56,11,8,'#ffffff78');
  if (back) {
    text(g,'Menu',w*.58,h*.53,82,241,cream);
    g.strokeStyle=yellow;g.lineWidth=17;
    g.beginPath();g.moveTo(77,61);g.lineTo(45,92);g.lineTo(77,123);g.stroke();
    return;
  }
  g.fillStyle=ink;
  g.beginPath();g.arc(121,122,76,0,2*Math.PI);g.fill();
  g.fillStyle=cream;
  if(free) {
    g.lineWidth=13;g.strokeStyle=cream;
    g.beginPath();g.moveTo(101,144);g.lineTo(101,96);g.lineTo(153,83);g.lineTo(153,134);g.stroke();
    for(const [x,y] of [[90,146],[142,135]]) {
      g.beginPath();g.ellipse(x,y,19,14,-.43,0,Math.PI*2);g.fill();
    }
  } else if (again) {
    g.lineWidth=14;g.strokeStyle=cream;
    g.beginPath();g.arc(121,122,40,-.6,4.2);g.stroke();
    g.beginPath();g.moveTo(78,81);g.lineTo(123,65);g.lineTo(109,108);g.fill();
  } else {
    g.beginPath();g.moveTo(98,80);g.lineTo(162,122);g.lineTo(98,164);g.closePath();g.fill();
  }
  const label={play:'Play',free:'Free Play',next:'Next show',restart:'New tour',again:'Replay'}[action];
  const line={play:'Bounce the babies',free:'Make music',next:'New challenges',restart:'Start at act 1',again:'Beat your score'}[action];
  text(g,label,456,96,103,466,ink);
  text(g,line,456,177,46,474,ink);
}

function choice(root,key,k,world) {
  const base=new Group();
  base.position.set(key.x,key.y,key.z);
  root.add(base);
  const {w,h}=key;
  const outline=new Shape(), r=h*.394, u=w/2-r-.012, v=h/2-r-.012;
  outline.moveTo(-u,-v-r);
  outline.absarc(u,-v,r,-Math.PI/2,0);
  outline.absarc(u,v,r,0,Math.PI/2);
  outline.absarc(-u,v,r,Math.PI/2,Math.PI);
  outline.absarc(-u,-v,r,Math.PI,Math.PI*1.5);
  const rim=new Mesh(new ExtrudeGeometry(outline,{depth:.067,bevelSize:.012,bevelThickness:.012,
    bevelSegments:3,curveSegments:7}),gold());
  rim.position.z=-.083;
  base.add(rim);
  const face=plate(base,w-.03,h-.03,0,0,0,k===2?380:768,k===2?184:240);
  // A separate, motionless IWSDK proxy keeps bounce animation out of hit tests.
  const proxy=new Mesh(new BoxGeometry(w,h,.09),basic(0));
  proxy.material.visible=false;
  const entity=world?.createTransformEntity(proxy,{persistent:true}).addComponent(PokeInteractable);
  root.add(proxy);
  return {
    pressed:()=>!!entity?.hasComponent(Pressed),
    dispose:()=>entity?.dispose(),
    update(s,hover,t) {
      const action=key[s.screen];
      base.visible=!!action;
      proxy.position.set(key.x,action ? key.y : -100,key.z-.045);
      if (!action) return;
      const label=action==='next' && s.act===acts.length-1 ? 'restart' : action;
      face.paint(label,(g,W,H)=>button(g,W,H,label));
      const near=hover===k;
      base.position.z=key.z+(near ? .034 : 0);
      base.scale.setScalar(near ? 1.052 : k===0 ? 1+.016*Math.sin(4*t) : 1);
    },
  };
}

function caption(s,band) {
  if (s.screen==='free') {
    const c=band.challenge;
    if (c?.phase==='call') return ['Listen…','Copy the singers or play your own tune'];
    if (c?.phase==='listen') return ['Your turn!', 'Tap '+names[c.pattern[c.matched]]+' or keep jamming'];
    if (c?.phase==='cheer') return ['Bravo!', 'You played it back!'];
    const tips=['Tap a singer to make music','Pull the curl or tickle Pip','Turn the red handle to change the sound','Try holding two singers together'];
    return ['Free Play',tips[Math.floor(s.time/6)%tips.length]];
  }
  if (s.screen==='results') return [s.act===2 ? 'All shows complete!' : s.record ? 'New best!' : 'Show complete!',
    s.score+' points    •    Best '+s.best[s.act].best+'    •    '+s.longest+' in a row'];
  if (s.screen==='concert') return ['Full house!', 'Your bounces became a song'];
  const name=names[s.target];
  if (s.phase==='seat') return [s.filled===6 ? 'Full house!' : 'Made it!',s.filled+' of 6 seats filled'];
  if (s.phase==='flight' || s.phase==='squash')
    return [s.feedback,s.retry ? 'Wait for the star to reach the middle' :
      s.next<0 ? 'Into the front row!' : s.next===s.last ? 'Big baby! Bounce twice' : 'Next up • '+names[s.next]];
  if (s.held && s.age>.4) return ['Lift your hand','Then tap '+name+' again'];
  if (s.phase==='drop' && !s.filled) return [acts[s.act].title,'Bounce 6 babies into their seats'];
  if (s.assist) return ['Tap '+name+'!', 'I’ll hold the star for you'];
  if (s.practice) return ['Tap '+name+'!', 'Bounce me into my seat'];
  if (s.giant && !s.hint && !s.locked && s.phase==='drop') return ['Big baby!', 'Tap '+name+' twice'];
  return ['Tap '+name+'!',s.locked ? 'Tap when the star is in gold' : 'Star in the middle = bonus!'];
}

function signBoard(root) {
  const title=plate(root,2.92,.475,0,1.839,.121,1536,266);
  const info=plate(root,2.57,.385,.32,1.877,.135,1536,240);
  title.paint('title',marquee);
  return (s,band)=>{
    title.mesh.visible=s.screen==='menu';
    info.mesh.visible=!title.mesh.visible;
    if (!info.mesh.visible) return;
    const [line,tip]=caption(s,band);
    const stats=s.screen==='play' || s.screen==='concert';
    info.paint([s.screen,s.act,line,tip,s.score,s.stars,s.filled].join('|'),(g,w,h)=>{
      round(g,4,7,w-8,h-14,107,ink);
      round(g,12,14,w-24,h-28,99,gradient(g,0,h,'#ffeba1','#fb9531'));
      round(g,21,24,w-42,h-48,88,gradient(g,0,h,'#662665','#2d104c'));
      if (stats) {
        round(g,49,43,240,154,68,'#280e41');
        text(g,'ACT '+(s.act+1),169,84,56,182,'#75f7ec');
        text(g,s.filled+' / 6',169,156,68,193);
        text(g,s.score+'',1321,81,69,280,yellow);
        spark(g,1268,157,34,yellow);
        text(g,'× '+s.stars,1371,159,57,135);
      }
      text(g,line,w/2,85,101,stats ? 812 : 1344,yellow,7);
      text(g,tip,w/2,169,56,stats ? 806 : 1355);
    });
  };
}

function glove(g) {
  g.save();
  g.translate(128,128);
  g.rotate(-.53);
  g.beginPath();
  g.moveTo(-36,76);
  g.bezierCurveTo(-46,55,-94,19,-79,0);
  g.quadraticCurveTo(-67,-14,-37,12);
  g.lineTo(-37,-82);
  g.bezierCurveTo(-37,-108,1,-108,1,-83);
  g.lineTo(1,-26);
  g.quadraticCurveTo(27,-41,36,-17);
  g.quadraticCurveTo(57,-27,68,-5);
  g.bezierCurveTo(94,6,74,47,61,80);
  g.closePath();
  g.lineWidth=16;g.strokeStyle=ink;g.stroke();
  g.fillStyle=gradient(g,0,80,'white','#f5c8ed');g.fill();
  round(g,-47,66,120,46,19,ink);
  round(g,-38,73,102,29,13,'#ffcb32');
  g.restore();
}

function target(root) {
  const hand=plate(root,.363,.363,0,0,.58,256,256);
  hand.paint('tap',glove);
  const ring=new Mesh(new TorusGeometry(.435,.014,8,52),basic(0xffe353));
  root.add(ring);
  const rail=plate(root,.823,.16,0,.154,.432,640,124);
  const shape=new Shape();
  for (let i=0;i<10;i++) {
    const r=i%2 ? .041 : .082;
    const a=-i*Math.PI/5;
    shape[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a));
  }
  shape.closePath();
  const star=new Mesh(new ExtrudeGeometry(shape,{depth:.022,bevelSize:.007,bevelThickness:.005,bevelSegments:2}),gold());
  root.add(star);
  return (s,t)=>{
    const ready=s.screen==='play' && s.phase==='ready';
    ring.visible=ready;
    rail.mesh.visible=star.visible=ready && !s.practice;
    hand.mesh.visible=ready && (s.practice || s.hint>0 || s.assist || s.age>3);
    if (s.screen==='menu' && (s.hint>0 || (s.time>5 && s.time%6<2))) {
      const reach=(.5+.5*Math.sin(t*5))**2;
      hand.mesh.visible=true;
      hand.mesh.position.set(-.99,.09-.09*reach,.98-.21*reach);
      hand.mesh.scale.setScalar(.93-.12*reach);
    }
    if (!ready) return;
    const x=s.target-1, h=[.44,.57,.41][s.target];
    const beat=.5+.5*Math.cos(5.6*t), tap=beat**3;
    ring.position.set(x,h,.128);
    ring.scale.set(1+.09*beat,(1+.09*beat)*h/.424,1);
    ring.material.color.setHex(s.gold ? 0xfff6b5 : s.locked ? 0xff6996 : 0xffb437);
    hand.mesh.position.set(x+.326-.12*tap,h-.164+.055*tap,.563-.085*tap);
    hand.mesh.scale.setScalar(1-.14*tap);
    if (!rail.mesh.visible) return;
    rail.mesh.position.x=x;
    rail.paint(s.width,(g)=>{
      round(g,3,8,634,108,54,'#fff4bc');
      round(g,9,14,622,96,48,ink);
      const span=242*s.width;
      round(g,320-span,19,span*2,86,23,'#fba922');
      for(const sign of [-1,1]) {
        const at=320+sign*(span+22);
        round(g,at-4,29,8,67,4,cream);
      }
    });
    star.position.set(x+.31*s.cursor,.154,.45);
    star.rotation.z=-.33*s.cursor;
    star.scale.setScalar(s.gold ? 1.25 : .91);
  };
}

export function signs(stage,world) {
  const choices=keys.map((key,i)=>choice(stage,key,i,world));
  const board=signBoard(stage), cue=target(stage);
  return {
    read:()=>choices.map(c=>c.pressed()),
    update(t,band,hover) {
      const s=band.dive;
      choices.forEach(c=>c.update(s,hover,t));
      board(s,band);
      cue(s,t);
    },
    dispose:()=>choices.forEach(c=>c.dispose()),
  };
}
