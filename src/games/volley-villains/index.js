import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

function pirate(g,w,h) {
  g.save(); g.scale(w/200,h/200);
  function oval(x,y,a,b,color,theta=0) {
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,a,b,theta,0,Math.PI*2);g.fill();
  }
  const ink='#1b1640',gold='#ffc343';
  for(const i of [-1,1]){
    g.lineCap='round';
    for(const [width,c] of [[26,ink],[19,'#fb474e']]){
      g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(100+i*36,132);
      g.bezierCurveTo(100+i*70,178,100+i*95,126,100+i*83,110);g.stroke();
    }
    oval(100+i*82,112,6,4,'#ffbd78');
    oval(100+i*85,125,5,4,'#ffbd78');
  }
  oval(100,112,71,67,ink);oval(100,110,66,63,'#ff4857');
  oval(100,139,21,12,ink,-.14);oval(103,145,11,5,'#ff8080');
  oval(100,103,59,28,gold);oval(100,103,55,24,ink);
  for(const i of [-1,1]){
    oval(100+i*24,106,7,12,'#45ffff');
    oval(100+i*25,95,15,4,'#adffff',-i*.32);
  }
  oval(150,40,36,10,'#23ebdf',-.81);
  g.beginPath();g.moveTo(40,82);g.lineTo(19,42);g.quadraticCurveTo(52,54,70,30);
  g.quadraticCurveTo(100,-3,134,32);g.quadraticCurveTo(150,49,181,36);
  g.lineTo(163,79);g.quadraticCurveTo(100,65,40,82);
  g.fillStyle=ink;g.fill();g.strokeStyle=gold;g.lineWidth=6;g.lineJoin='round';g.stroke();
  oval(100,45,19,15,'ivory');g.fillStyle='ivory';g.fillRect(90,54,20,10);
  for(const i of [-1,1])oval(100+i*7,46,4,5,ink);
  g.restore();
}
export default {
  id: 'volley-villains', title: 'Volley Villains', order: 265, color: 0xff4055, accent: 0x45ffff,
  room: true, tool: null, hideWallOutline: true,
  icon(g, w, h) { pirate(g,w,h); },
  preview:{
    back(g,w,h) { sky(g,w,h,'#0570d8','#ffdf87'); },
    build(group,{r,depth}) {
      const boss=cutout(1.66*r,1.66*r,pirate);
      const shot=cutout(.44*r,.44*r,(g,w,h)=>{
        const a=g.createRadialGradient(w*.34,h*.32,2,w*.5,h*.5,w*.45);
        a.addColorStop(0,'white');a.addColorStop(.64,'cyan');a.addColorStop(1,'#1181ff');
        g.fillStyle=a;g.beginPath();g.arc(w*.5,h*.5,w*.45,0,Math.PI*2);g.fill();
      },64);
      group.add(boss,shot);
      return {update(dt,t) {
        boss.position.set(0,Math.cos(t*3)*.054*r,.22*depth);
        boss.rotation.z=Math.sin(t*2)*.09;
        shot.position.set(.47*r*Math.sin(3*t),-.39*r,.56*depth);
        shot.scale.setScalar(1+.32*Math.cos(t*3));
      }};
    }
  },
  load: () => import('./game.js'),
};
