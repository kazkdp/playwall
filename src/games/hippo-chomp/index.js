import { Group } from 'three';
import { carving, PAINT, CHEEKS, BRASS, INK, IVORY } from './paint.js';

function back(g,w,h) {
  g.fillStyle = '#087481'; g.fillRect(0,0,w,h);
  g.fillStyle = '#12a6aa';
  for (let i=0; i<15; i++) {
    const t = i*Math.PI*2/15;
    g.beginPath(); g.moveTo(w/2,h/2);
    g.lineTo(w*(.5+Math.cos(t)),h*(.5+Math.sin(t)));
    g.lineTo(w*(.5+Math.cos(t+.21)),h*(.5+Math.sin(t+.21)));
    g.fill();
  }
}

export default {
  id: 'hippo-chomp', title: 'Hippo Chomp', color: 0xff304a, order: 217,
  board: 'carnival', room: true, hideWallOutline: true,
  icon(g, w, h) {
    back(g,w,h);
    function oval(c,x,y,a,b) {
      g.fillStyle = c; g.beginPath(); g.ellipse(x*w,y*h,a*w,b*h,0,0,Math.PI*2); g.fill();
    }
    oval('#fe3049',.5,.49,.32,.33);
    oval('#241d42',.5,.4,.27,.15);
    for (const x of [.39,.61]) oval('#fff2cc',x,.4,.045,.08);
    oval('#ff8277',.5,.64,.35,.18);
    for (const x of [.35,.65]) oval('#672440',x,.6,.047,.034);
  },
  preview: {
    back,
    build(group,{r,depth}) {
      const toy = new Group(), face = carving(), bead = carving();
      group.add(toy);
      toy.scale.setScalar(r); toy.position.z = depth*.48;
      face.ball(PAINT[0],0,.09,0,.69,.62,.34);
      face.ball(INK,0,.22,.24,.59,.29,.18);
      face.ball(CHEEKS[0],0,-.14,.35,.72,.31,.22);
      face.ball(INK,0,-.47,.24,.51,.18,.15);
      for (const s of [-1,1]) {
        face.ball(PAINT[0],s*.51,.56,0,.16,.18,.09);
        face.ball(IVORY,s*.24,.26,.41,.087,.139,.045);
        face.ball(INK,s*.31,-.095,.55,.079,.048,.03);
        face.box(IVORY,s*.34,-.45,.41,.13,.17,.08);
      }
      face.mesh(toy);
      bead.ball(BRASS,0,0,0,.16);
      const m = bead.mesh(toy);
      return { update(_dt,t) {
        toy.rotation.y = .35*Math.sin(2*t);
        m.position.set(0,-.55-.24*Math.abs(Math.sin(4*t)),.49);
      } };
    },
  },
  load: () => import('./game.js'),
};
