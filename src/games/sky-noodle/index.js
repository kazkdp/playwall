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
      const butterfly=cutout(.74*r,.58*r,(g,w,h)=>{
        g.translate(w/2,h/2); g.scale(w/100,h/80);
        for(const d of [-1,1]){
          g.fillStyle='#ff9454'; g.beginPath(); g.ellipse(d*18,9,16,12,d*.6,0,Math.PI*2);g.fill();
          g.fillStyle='#ffdf63'; g.beginPath(); g.ellipse(d*21,-12,27,13,-d*.76,0,Math.PI*2);g.fill();
          g.fillStyle='#fff9d3'; g.beginPath(); g.arc(d*27,-16,6,0,Math.PI*2);g.fill();
        }
      },96);
      group.add(pip,butterfly);
      return { update(dt,t) {
        pip.position.set(.036*r*Math.cos(t),.072*r*Math.sin(2.2*t),depth*(.56+.18*Math.sin(t)));
        butterfly.position.set(r*.66*Math.cos(t*1.84),r*(.49+.12*Math.sin(t*3.7)),depth*.83);
        butterfly.scale.x=.75+.25*Math.sin(t*17);
        butterfly.rotation.z=.39*Math.sin(t*2.34);
        pip.rotation.z=.135*Math.sin(t*1.6);
      } };
    },
  },
  load: () => import('./game.js'),
};
