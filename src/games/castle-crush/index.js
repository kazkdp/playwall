import { Mesh, CylinderGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { sky } from '../preview-kit.js';

function crest(g,w,h) {
  g.save();
  g.scale(w/100,h/100);
  for (const [x,y,paint] of [[69,24,'#cd3831'],[35,32,'#185aaf']]) {
    g.save(); g.translate(x,y);
    g.fillStyle='#ffe7b9';
    g.beginPath(); g.moveTo(-12,7); g.lineTo(12,7); g.lineTo(16,42); g.lineTo(-16,42); g.fill();
    g.fillStyle=paint;
    g.fillRect(-17,1,34,9);
    for(const i of [-1,0,1]) g.fillRect(12*i-5,-6,10,8);
    g.fillStyle='#543531';
    g.beginPath(); g.arc(0,22,4,Math.PI,2*Math.PI); g.lineTo(4,32); g.lineTo(-4,32); g.fill();
    g.restore();
  }
  g.restore();
}

export default {
  id: 'castle-crush', title: 'Castle Crush', color: 0xffb536, order: 184, board: 'carnival',
  room: true, hideWallOutline: true,
  icon(g, w, h) { crest(g,w,h); },
  preview: {
    back(g,w,h) {
      sky(g,w,h,'#479cf1','#fff2c4');
      g.fillStyle='#86d9ed'; g.fillRect(0,h*.64,w,h*.36);
      crest(g,w,h);
    },
    build(group,{r,depth}) {
      const coin=new Mesh(new CylinderGeometry(.25*r,.25*r,.11*r,20),
        new MeshBasicMaterial({color:0xffc031}));
      coin.rotation.x=.44;
      group.add(coin);
      return { update(dt,t) {
        coin.position.set(r*.52*Math.sin(t*2),r*(-.4+.09*Math.cos(t*4)),depth*.52);
      } };
    }
  },
  load: () => import('./game.js')
};
