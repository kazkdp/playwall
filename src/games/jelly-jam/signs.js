import { Mesh, PlaneGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { canvasTex } from '../kit.js';

const ink='#411933',custard='#ffeca4';
function oval(g,x,y,r,h,fill) {
  g.beginPath();g.ellipse(x,y,r,h,0,0,Math.PI*2);
  g.fillStyle=fill;g.fill();
}
function rect(g,x,y,w,h,r,c) {
  g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function shade(g,a,b,start,end) {
  const grad=g.createLinearGradient(0,a,0,b);
  grad.addColorStop(0,start);grad.addColorStop(1,end);
  return grad;
}
function label(g,str,x,y,sz,w,fill,stroke=ink,border=6) {
  g.font='1000 '+sz+'px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  g.textBaseline='middle';g.textAlign='center';g.lineJoin='round';
  g.lineWidth=border;g.strokeStyle=stroke;g.strokeText(str,x,y,w);
  g.fillStyle=fill;g.fillText(str,x,y,w);
}
export function panel(parent,map,w,h,x,y,z) {
  const mat=new MeshBasicMaterial({map,transparent:true,alphaTest:.06,toneMapped:false});
  const m=new Mesh(new PlaneGeometry(w,h),mat);
  m.position.set(x,y,z);parent.add(m);
  return m;
}

// The back of the pastry cart. A quiet, darker middle keeps the orange
// silhouette legible even on the palm-sized copies.
export function shop(parent) {
  const map=canvasTex(1792,896,(g,w,h)=>{
    const timber=shade(g,0,h,'#692338','#a54532');
    rect(g,0,0,w,h,60,timber);
    rect(g,20,14,w-40,h-30,45,'#f5ae56');
    rect(g,33,30,w-66,h-62,37,'#431e39');
    rect(g,49,47,w-98,h-92,31,shade(g,45,h,'#0e343d','#327879'));
    for(let j=0;j<14;j++) {
      const x=58+120*j;
      rect(g,x,65,112,781,8,'#002e4326');
      rect(g,x,66,4,775,2,'#88ffe820');
    }
    for(const side of [-1,1]) {
      g.save();
      g.translate(w/2,0);g.scale(side,1);
      // The two recessed, arched bakery windows.
      for(const [r,y,col] of [[167,361,'#381831'],[155,361,'#f1aa58'],[142,361,'#753637'],
        [129,361,shade(g,236,660,'#52b9cf','#ffe9b5')]]) {
        const x=624;
        g.fillStyle=col;g.beginPath();g.arc(x,y,r,Math.PI,Math.PI*2);
        g.lineTo(x+r,665);g.lineTo(x-r,665);g.closePath();g.fill();
      }
      for(let j=0;j<3;j++)oval(g,565+j*55,384-(j%2)*24,50,30,'#fff0ca');
      for(let j=0;j<5;j++) {
        const x=521+j*51,y=539-22*Math.sin(j*5);
        rect(g,x-26,y,51,143,0,['#477d9b','#77416a','#286278'][j%3]);
        oval(g,x,y,25,26,'#fff0d3');
        rect(g,x-9,y+42,16,28,5,custard);
      }
      rect(g,615,220,17,446,8,'#85402e');
      rect(g,482,430,282,17,4,'#85402e');
      rect(g,445,649,350,40,16,'#512336');
      rect(g,448,648,344,18,8,'#fdb473');
      g.restore();
    }
    // Small brass flourishes around the hand-painted shop name.
    for(const side of [-1,1])for(let j=0;j<3;j++) {
      g.save();g.translate(896+side*370,323);g.rotate((j-1)*.51);
      rect(g,side*49-21,-7,42,14,6,'#ffe398');g.restore();
    }
    g.save();g.translate(896,324);g.rotate(-.056);
    label(g,'JELLY HEIST!',0,14,105,680,'#692342','#2f172f',48);
    label(g,'JELLY HEIST!',0,0,105,680,'#fff5ca','#f9a644',33);
    label(g,'JELLY HEIST!',0,0,105,680,shade(g,-45,48,'#fffce6','#ffdc82'),'#a52947',18);
    g.restore();
    for(let k=0;k<6;k++) {
      const x=896+Math.sin(k*6.12+1.98)*337*(k%2?1:-1);
      const y=408+(k%3)*93;
      oval(g,x,y,4,12,'#ffe48983');oval(g,x,y,11,4,'#ffe48983');
    }
    rect(g,45,798,1702,38,10,'#512735');
    rect(g,46,798,1700,11,5,'#f59b52');
  });
  return panel(parent,map,3.86,1.93,0,.92,-.49);
}

export function glove(g,x,y,k,rotation=0) {
  g.save();g.translate(x,y);g.rotate(rotation);g.scale(k,k);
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
  g.closePath();g.lineWidth=13;g.strokeStyle=ink;g.stroke();
  g.fillStyle=shade(g,0,80,'white','#ffc9db');g.fill();
  rect(g,-47,66,120,46,19,ink);rect(g,-39,73,104,30,13,'#ffcb32');
  g.restore();
}

function line(s) {
  if(s.phase==='cheer')return s.winner==='you'?'You win!':'Pip wins!';
  if(s.phase==='result')return s.outcome==='stolen'?'Chomp!':s.outcome==='blocked'?'Blocked!':'Saved!';
  if(s.phase==='scatter')return 'Catch the doughnut!';
  if(s.phase==='pull')return 'Pull!';
  if(s.phase==='press')return 'Got him!';
  if(s.phase==='loot')return 'Catch Pip!';
  return s.started&&s.round%2?'Pinch & pull Pip!':'Guard the doughnut!';
}
export function signs(stage) {
  const map=canvasTex(1536,168,()=>{});
  const sign=panel(stage,map,3.55,.388,0,-.213,.86);
  sign.rotation.x=-.15;
  const hint=panel(stage,canvasTex(256,256,g=>glove(g,128,128,.98,-.49)),.293,.293,0,.40,.55);
  const g=map.image.getContext('2d');
  let previous='';
  return s=>{
    const str=line(s),key=str+s.you+s.pip;
    hint.visible=!s.started&&(s.phase==='loot'||(s.phase==='peek'&&s.age>.41)||s.phase==='dash');
    const tap=.5+.5*Math.cos(7*s.time);
    hint.position.set(s.body.x+.319-.089*tap,s.body.y-.165+.028*tap,s.body.z+.59-.122*tap);
    hint.scale.setScalar(1-.14*tap);
    if(previous===key)return;
    previous=key;
    g.clearRect(0,0,1536,168);
    rect(g,0,0,1536,168,84,'#482035');
    rect(g,8,7,1520,154,77,shade(g,0,160,'#ffed98','#df8031'));
    rect(g,17,16,1502,136,69,shade(g,0,146,'#255567','#102e41'));
    glove(g,91,82,.49,-.26);
    for(let i=0;i<3;i++)for(const side of [-1,1]) {
      const x=side<0?188+84*i:1348-84*i;
      const lit=i<(side<0?s.you:s.pip);
      oval(g,x,84,36,36,'#082237');oval(g,x,81,32,32,lit?custard:'#508592');
      oval(g,x,81,24,24,lit?(side<0?'#4fffc4':'#ffad2c'):'#25485e');
      if(lit)oval(g,x-8,70,7,5,'white');
    }
    oval(g,1440,82,54,51,shade(g,40,125,'#ffe251','#ff6905'));
    for(const x of [1421,1459]) {
      oval(g,x,78,6,9,ink);oval(g,x-2,74,2,2,'white');
    }
    oval(g,1440,96,13,8,ink);oval(g,1440,100,8,4,'#ff8383');
    label(g,str,768,85,79,716,'#fff3bb','#0c2036',8);
    map.needsUpdate=true;
  };
}
