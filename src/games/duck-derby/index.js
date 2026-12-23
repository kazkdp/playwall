import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

function sailor(g,w,h) {
  g.save(); g.scale(w/200,h/200);
  function oval(x,y,w,h,c,a=0) {
    g.beginPath(); g.ellipse(x,y,w,h,a,0,Math.PI*2); g.fillStyle=c; g.fill();
  }
  const rubber=g.createRadialGradient(75,66,10,103,104,87);
  rubber.addColorStop(0,'#fffb78'); rubber.addColorStop(.61,'#ffcf11'); rubber.addColorStop(1,'#fa8c16');
  oval(100,152,83,16,'#fff6d9');
  oval(100,150,79,13,'#43e8e0');
  oval(147,114,41,20,'#ffbe14',-.61);
  oval(109,122,65,32,rubber);
  oval(133,122,30,14,'#ff9d09',-.25);
  oval(135,117,30,13,'#ffe749',-.25);
  oval(81,118,42,10,'#087c91');
  oval(81,81,55,43,rubber);
  for (const x of [47,98]) {
    oval(x,81,8,11,'#142545');
    oval(x-2,77,3,3,'#fff');
    oval(x+(x<60?-8:10),95,9,5,'#ff8551');
  }
  oval(65,99,24,10,'#a14217');
  oval(66,103,21,6,'#ff791a');
  oval(64,94,26,9,'#ff8c23');
  oval(58,91,11,2,'#ffdc71');
  g.translate(83,40); g.rotate(.14);
  oval(-6,8,37,9,'#113961');
  oval(0,1,35,10,'#154872');
  oval(0,-7,39,12,'#ffffed');
  oval(0,-18,8,4,'#f04641');
  oval(-5,3,6,6,'#ffb220');
  g.restore();
}
export default {
  id: 'duck-derby', title: 'Duck Derby', color: 0xffcc28, order: 191, board: 'carnival',
  room: true, tool: null,
  icon(g, w, h) { sailor(g,w,h); },
  preview:{
    back(g,w,h){
      sky(g,w,h,'#1780c8','#8dfdfa');
      for(let i=0;i<10;i++){
        g.fillStyle=i%2?'#ff5355':'#fff6dd';
        g.fillRect(i*w/10,h*.16,w/10+1,h*.093);
      }
      g.fillStyle='#099eb8'; g.fillRect(0,h*.66,w,h);
    },
    build(group,{r,depth}) {
      const duck=cutout(1.98*r,1.98*r,sailor);
      group.add(duck);
      return {update(dt,t){
        duck.position.set(Math.cos(1.5*t)*r*.08,Math.sin(3*t)*r*.064,depth*.67);
        duck.rotation.z=Math.sin(2.4*t)*.081;
      }};
    },
  },
  load: () => import('./game.js'),
};
