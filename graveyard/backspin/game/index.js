import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

function toy(g,w,h) {
  g.save(); g.scale(w/200,h/200);
  function paint(path,fill,edge,size=3) {
    const p=new Path2D(path);
    g.fillStyle=fill; g.fill(p);
    if (edge) { g.lineWidth=size; g.strokeStyle=edge; g.stroke(p); }
  }
  function ellipse(x,y,w,h,c) {
    g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=c;g.fill();
  }
  for (const x of [30,58]) {
    ellipse(x,71,19,19,'#ed2a14'); ellipse(x,70,8,9,'#841e10');
  }
  paint('M39 78L50 73L82 97L67 109Z','#f9ad30','#743419');
  ellipse(101,113,53,56,'#18294b');
  paint('M52 126Q77 144 144 127L139 145Q97 158 57 141Z','#ffdb98','#9c5d24');
  ellipse(101,80,45,38,'#342126');
  for(const x of [95,124]) {
    ellipse(x,83,8,13,'#ff9921'); ellipse(x,82,5,10,'#ffef89');
  }
  paint('M51 69Q54 25 99 25Q143 26 149 62Q107 50 70 74Z','#fff3cb','#b77327',5);
  ellipse(95,24,9,9,'#ffc952');
  paint('M134 89L177 101Q177 145 134 168Q94 145 94 101Z','#2961b4','#ffc95e',8);
  paint('M134 99L141 116L134 147L127 116ZM134 136Q108 100 107 127Q116 120 134 136Q152 120 161 127Q160 100 134 136','#ffe2a2');
  g.restore();
}

function blade(g,w,h) {
  g.save();g.scale(w/200,h/66);
  g.lineCap='round';
  for (const [size,c] of [[22,'#8d3812'],[18,'#f67b14'],[6,'#ffac40']]) {
    g.strokeStyle=c; g.lineWidth=size; g.stroke(new Path2D('M15 13 Q94 50 100 50 Q106 50 185 13'));
  }
  for (const [x,y] of [[40,24],[100,50],[160,24]]) {
    g.save();g.translate(x,y);g.rotate(.785);
    g.fillStyle='#fff2c2';g.fillRect(-8,-8,16,16);
    g.fillStyle='#14bdc0';g.fillRect(-5,-5,10,10);g.restore();
  }
  g.restore();
}

export default {
  id: 'backspin', title: 'Backspin', color: 0xffab38, order: 183, tool: null, room: true,
  icon(g, w, h) { toy(g,w,h); },
  preview: {
    back(g,w,h) {
      sky(g,w,h,'#1472d7','#a0efff');
      for (const d of [-1,1]) for (let i=0;i<5;i++) {
        g.fillStyle='#fff8e8';g.beginPath();
        g.arc(w*(.5+d*(.23+i*.05)),h*(.84-.09*i),w*(.18+.035*Math.sin(i*4)),0,Math.PI*2);
        g.fill();
      }
    },
    build(group,{r,depth}) {
      const bot=cutout(r*1.76,r*1.76,toy);
      const stick=cutout(r*1.64,r*.54,blade);
      group.add(bot,stick);
      return { update(dt,t) {
        bot.position.set(0,r*(.068+.064*Math.sin(t*2)),depth*.38);
        stick.position.set(.04*r*Math.cos(t*2),-.43*r,depth*.78);
        stick.rotation.z=.15+.24*Math.sin(t*2);
      } };
    },
  },
  load: () => import('./game.js'),
};
