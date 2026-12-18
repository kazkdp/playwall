import { cutout } from '../kit.js';
import { sky, stars } from '../preview-kit.js';

// A two-layer illustrated miniature. The full character stays lazy.
function portrait(g,w,h) {
  g.save(); g.scale(w/200,h/200);
  function oval(x,y,rx,ry,c,r=0) {
    g.fillStyle=c; g.beginPath(); g.ellipse(x,y,rx,ry,r,0,Math.PI*2); g.fill();
  }
  function line(d,c,size) {
    g.strokeStyle=c; g.lineCap='round'; g.lineWidth=size; g.stroke(new Path2D(d));
  }
  for(const side of [-1,1]) {
    g.save(); g.translate(100,100); g.scale(side,1);
    line('M30 -27 Q33 -48 48 -59 L46 -75 M45 -56 Q63 -55 66 -68','#ffbe40',9);
    line('M47 -57 Q62 -55 65 -68','#fff4af',3);
    oval(62,-14,35,14,'#82ebd0',-.36); oval(64,-12,25,9,'#ff9975',-.36); g.restore();
  }
  const fill = g.createLinearGradient(60,44,122,153);
  fill.addColorStop(0,'#bdffe8'); fill.addColorStop(1,'#2fbab5');
  oval(100,103,65,55,fill); oval(100,126,54,32,'#ffebc7');
  for (const x of [72,128]) {
    oval(x,104,21,24,'#ffefd9'); oval(x,104,17,20,'#29203b');
    oval(x,106,14,17,'#ed9648'); oval(x,102,13,15,'#2d1933');
    oval(x-5,95,5,6,'#fff'); oval(x+7,104,2,2,'white');
    oval(x<100?55:145,126,10,5,'#ff938c');
  }
  line('M83 138 Q100 151 117 138','#854441',3);
  oval(100,132,9,6,'#ff8273');
  line('M67 132 Q20 152 11 119 M133 132 Q181 152 189 119','#ffeb9d',2);
  oval(89,56,31,15,'#ef5261',-.44); oval(113,56,31,15,'#ff8964',.64);
  oval(102,58,14,26,'#ff6f55',.29);
  line('M89 59 Q100 36 114 49','#ffbe82',4); g.restore();
}

export default {
  id: 'sky-noodle', title: 'Sky Noodle', color: 0x5ae7c9, order: 182,
  room: true, tool: null,
  icon(g, w, h) { portrait(g,w,h); },
  preview: {
    back(g,w,h) {
      sky(g,w,h,'#554bad','#ffab9b'); stars(g,w,h,39);
      g.beginPath(); g.arc(w*.5,h*.51,w*.3,0,Math.PI*2);
      g.lineWidth=w*.018; g.strokeStyle='#ffdc67'; g.stroke();
    },
    build(group,{r,depth}) {
      const pip = cutout(1.88*r,1.88*r,portrait);
      const hoop=cutout(1.13*r,1.24*r,(g,w,h)=>{
        g.translate(w/2,h/2);
        for(const [radius,weight,color] of [[.43,.045,'#ef9732'],[.42,.016,'#fff6a4'],[.47,.009,'#ffe78f']]){
          g.beginPath();g.ellipse(0,0,w*radius,w*radius,0,0,Math.PI*2);
          g.strokeStyle=color;g.lineWidth=w*weight;g.stroke();
        }
      },128);
      group.add(pip,hoop);
      return { update(dt,t) {
        pip.position.set(.24*r*Math.sin(t*1.7),.11*r*Math.cos(2*t),depth*(.55+.18*Math.sin(t)));
        hoop.position.set(.45*r,-.18*r,depth*.58);
        hoop.rotation.y=-.95+.35*Math.sin(1.7*t);
        pip.rotation.z=.135*Math.sin(t*1.6);
      } };
    },
  },
  load: () => import('./game.js'),
};
