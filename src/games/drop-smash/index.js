import { Mesh, SphereGeometry, TorusGeometry } from 'three';
import { sky, toy } from '../preview-kit.js';

function back(g, w, h) {
  sky(g,w,h,'#4cbffa','#fff4c6');
  for (let i=0;i<5;i++) {
    g.fillStyle='#435d70'; g.fillRect(w*i*.2,h*(.58+i*.078),w*.201,h*.42);
    g.fillStyle='#7892a3'; g.fillRect(w*i*.2,h*(.58+i*.078),w*.201,h*.036);
  }
}

export default {
  id: 'drop-smash', title: 'Drop & Smash', color: 0x20b9ff, order: 193, board: 'carnival',
  room: true, tool: null, hideWallOutline: true,
  icon(g, w, h) {
    back(g,w,h);
    g.fillStyle='#086cdc'; g.beginPath(); g.ellipse(w*.49,h*.39,w*.253,h*.27,0,0,Math.PI*2); g.fill();
    g.fillStyle='#ebfbff'; g.beginPath(); g.ellipse(w*.39,h*.26,w*.061,h*.029,-.6,0,Math.PI*2); g.fill();
  },
  preview: {
    back,
    build(group,{r,depth}) {
      const blue=toy(0x008dff,.13);
      const ball=new Mesh(new SphereGeometry(.336*r,20,14),blue);
      const knot=new Mesh(new TorusGeometry(.052*r,.023*r,7,12),blue);
      knot.position.y=.35*r; knot.rotation.x=1.34; ball.add(knot);
      const ripple=new Mesh(new TorusGeometry(.31*r,.036*r,7,22),toy(0x7fe7ff,.16));
      ripple.rotation.x=1.19; ripple.position.set(0,-r*.39,depth*.48);
      group.add(ripple,ball);
      return {update(dt,t) {
        const u=Math.abs(Math.sin(1.86*t));
        ball.position.set(0,r*(u*.43-.127),depth*.51);
        ball.scale.set(1+.18*(1-u)**5,1-.28*(1-u)**5,1);
        ripple.scale.setScalar(1+.65*(1-u)); ripple.visible=u<.47;
      }};
    },
  },
  load: () => import('./game.js'),
};
