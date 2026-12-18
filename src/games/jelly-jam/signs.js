import {
  Mesh, PlaneGeometry, MeshBasicMaterial,
  Shape, ExtrudeGeometry, TorusGeometry,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { gold } from './sugar.js';
import { total, rides } from './rides.js';
import { names } from './dive.js';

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
function caption(s) {
  if(s.screen==='results') return ['Tap any jelly to play again', (s.record?'New best!  ':'Best  ')+s.best+'   •   Tour '+s.tours];
  if(s.screen==='celebrate') return ['Park party!', 'All '+total+' babies aboard!'];
  if(s.phase==='seat') return [s.feedback,'+'+s.earned+'   •   '+rides[s.last]];
  if(s.phase==='pass') return [s.feedback,rides[s.next]];
  if(s.phase==='squash'||s.phase==='flight') return [s.feedback,s.retry ?
    'Watch for gold' : s.last===1 && s.phase==='squash' ? 'Slide sideways to steer' : rides[s.last]];
  const name=names[s.target];
  if(s.held && s.age>.4) return ['Lift your hand','Then tap '+name+' again'];
  if(s.phase==='drop' && !s.filled) return ['Jelly Park', 'Let’s fill the rides!'];
  if(s.assist) return ['Tap '+name+'!', 'I’ll hold the star for you'];
  if(s.practice || s.hint) return ['Tap '+name+'!', 'Off to the '+rides[s.target]];
  if((s.filled===3 || s.age>3) && s.rows.filter(row=>row.includes(0)).length>1) {
    return ['Tap '+name+' on gold', 'Or tap another jelly to pass'];
  }
  return ['Tap '+name+' on gold',s.giant ? 'Big baby!  •  Bonus ride' :
    s.target===1 ? 'Slide sideways as you tap to steer' : s.target===2 ? 'Tap again for a super bounce!' : 'Blue bounces in too!'];
}

function signBoard(root) {
  const info=plate(root,3.06,.423,0,-.192,.572,1536,216);
  info.mesh.rotation.x=-.23;
  return s=>{
    const [line,tip]=caption(s);
    info.paint([s.screen,line,tip,s.score,s.stars,s.filled].join('|'),(g,w,h)=>{
      round(g,4,5,w-8,h-10,104,ink);
      round(g,11,11,w-22,h-22,97,gradient(g,0,h,'#ffefa4','#ff9331'));
      round(g,20,20,w-40,h-40,88,gradient(g,0,h,'#662665','#2d104c'));
      round(g,44,34,246,148,72,'#280e41');
      text(g,'RIDERS',167,73,44,179,'#75f7ec');
      text(g,s.filled+' / '+total,167,139,65,202);
      text(g,s.score+'',1354,76,68,219,yellow);
      spark(g,1306,149,32,yellow);
      text(g,'× '+s.stars,1402,151,54,113);
      text(g,line,w/2,78,89,902,yellow,6);
      text(g,tip,w/2,151,53,905);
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
    const boost=s.phase==='flight' && s.last===2 && !s.from && !s.boost && !s.retry;
    ring.visible=ready||boost;
    rail.mesh.visible=star.visible=ready && !s.practice;
    hand.mesh.visible=boost || ready && (s.practice || s.hint>0 || s.assist || s.filled<=3 || s.age>3);
    if (!ready && !boost) return;
    const x=s.target-1, h=[.44,.57,.41][s.target];
    const beat=.5+.5*Math.cos(5.6*t);
    // Once timing matters, the glove demonstrates a tap on gold only.
    const tap=boost || s.practice || s.assist ? beat**3 :
      Math.max(0,1-Math.abs(s.cursor)/s.width);
    ring.position.set(x,h,.128);
    ring.scale.set(1+.09*beat,(1+.09*beat)*h/.424,1);
    ring.material.color.setHex(s.gold ? 0xfff6b5 : s.valid ? 0x63faff : 0xff6996);
    hand.mesh.position.set(x+.326-.12*tap,h-.164+.055*tap,.563-.085*tap);
    hand.mesh.scale.setScalar(1-.14*tap);
    if (!rail.mesh.visible) return;
    rail.mesh.position.x=x;
    rail.paint(s.width,(g)=>{
      round(g,3,8,634,108,54,'#fff4bc');
      round(g,9,14,622,96,48,ink);
      round(g,16,21,608,82,41,'#c42362');
      const safe=242*s.safe;
      round(g,320-safe,20,safe*2,84,17,'#17b6d9');
      const span=242*s.width;
      round(g,320-span,19,span*2,86,23,'#ffb020');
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

export function signs(stage) {
  const board=signBoard(stage),cue=target(stage);
  return (t,s)=>{board(s);cue(s,t);};
}
