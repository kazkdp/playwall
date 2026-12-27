import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

// A two-layer illustrated miniature. The full character stays lazy.
function portrait(g,w,h) {
  g.save(); g.scale(w/200,h/200);
  function oval(x,y,rx,ry,c,r=0) {
    g.fillStyle=c; g.beginPath(); g.ellipse(x,y,rx,ry,r,0,Math.PI*2); g.fill();
  }
  function line(d,c,size) {
    g.strokeStyle=c; g.lineCap='round'; g.lineWidth=size; g.stroke(new Path2D(d));
  }
  function fill(d,c){
    g.fillStyle=c; g.fill(new Path2D(d));
  }
  const wing=g.createLinearGradient(0,27,0,92);
  wing.addColorStop(0,'#ffe390'); wing.addColorStop(.5,'#ff8498'); wing.addColorStop(1,'#9c4aaa');
  for(const side of [-1,1]){
    g.save(); g.translate(100,0); g.scale(side,1);
    const sail='M32 96 Q45 45 93 32 Q82 48 94 62 Q73 59 77 84 Z';
    fill(sail,wing); line(sail,'#ffca60',3);
    line('M38 85 Q59 52 93 32 M38 85 Q64 62 94 62','#8053b0',3);
    fill('M74 47 l2 5 5 1 -5 2 -2 5 -2 -5 -5 -2 5 -1Z','white');
    fill('M47 101 Q72 99 88 76 Q68 72 47 84Z','#7351bf');
    fill('M50 96 Q72 94 81 81 Q64 82 50 89Z','#ff94aa');
    fill('M23 61 Q49 16 30 16 Q32 30 11 51Z','#ffae34');
    line('M24 36 Q31 41 38 41 M18 45 Q25 50 34 51','#ffefae',3);
    g.restore();
  }
  oval(100,46,11,15,'#ff8a87');
  const face=g.createLinearGradient(100,43,100,155);
  face.addColorStop(0,'#decbff'); face.addColorStop(1,'#8863ed');
  oval(100,102,63,56,face); oval(100,131,47,28,'#ffefcb');
  for(const x of [71,129]){
    oval(x,103,16,20,'#342053'); oval(x,106,13,15,'#2acac4');
    oval(x,101,11,13,'#211437'); oval(x-4,96,5,5,'white'); oval(x+6,107,2,2,'white');
    oval(x<100?55:145,120,10,5,'#ff8ba7');
  }
  oval(100,67,9,12,'#ffbd42'); oval(100,67,6,9,'#74ffe0'); oval(98,64,2,3,'white');
  oval(100,127,27,13,'#fff5d9');
  oval(91,124,2.6,2,'#985565'); oval(109,124,2.6,2,'#985565');
  line('M86 136 Q92 143 100 137 Q108 143 114 136','#512850',3);
  g.restore();
}

export default {
  id: 'sky-noodle', title: 'Sky Noodle', color: 0xb397ff, order: 182,
  room: true, tool: null,
  icon(g, w, h) { portrait(g,w,h); },
  preview: {
    back(g,w,h) {
      sky(g,w,h,'#554bad','#ffab9b');
      g.beginPath(); g.arc(w*.5,h*.51,w*.3,0,Math.PI*2);
      g.lineWidth=w*.018; g.strokeStyle='#ffdc67'; g.stroke();
    },
    build(group,{r,depth}) {
      const mochi = cutout(1.88*r,1.88*r,portrait);
      const hoop=cutout(1.13*r,1.24*r,(g,w,h)=>{
        g.translate(w/2,h/2);
        for(const [radius,weight,color] of [[.43,.045,'#ef9732'],[.42,.016,'#fff6a4'],[.47,.009,'#ffe78f']]){
          g.beginPath();g.ellipse(0,0,w*radius,w*radius,0,0,Math.PI*2);
          g.strokeStyle=color;g.lineWidth=w*weight;g.stroke();
        }
      },128);
      group.add(mochi,hoop);
      return { update(dt,t) {
        mochi.position.set(.24*r*Math.sin(t*1.7),.11*r*Math.cos(2*t),depth*(.55+.18*Math.sin(t)));
        hoop.position.set(.45*r,-.18*r,depth*.58);
        hoop.rotation.y=-.95+.35*Math.sin(1.7*t);
        mochi.rotation.z=.135*Math.sin(t*1.6);
      } };
    },
  },
  load: () => import('./game.js'),
};
