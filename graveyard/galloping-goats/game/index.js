import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

function badge(g,w,h) {
  g.save(); g.scale(w/200,h/200);
  function oval(x,y,a,b,c,k=0) {
    g.beginPath(); g.ellipse(x,y,a,b,k,0,Math.PI*2); g.fillStyle=c; g.fill();
  }
  oval(100,161,62,23,'#b8122a');
  oval(100,157,59,20,'#ff3630');
  oval(100,174,16,16,'#ffbe13'); oval(96,168,5,4,'#fff9ab');
  for(const side of [-1,1]) {
    g.save(); g.translate(100,100); g.scale(side,1);
    oval(60,-8,32,15,'#fff4d6',-.32);
    oval(64,-6,21,9,'#ffad80',-.32);
    g.beginPath(); g.moveTo(17,-43); g.quadraticCurveTo(14,-82,57,-88);
    g.quadraticCurveTo(34,-66,49,-38); g.fillStyle='#7d4235'; g.fill();
    g.restore();
  }
  oval(100,100,63,61,'#fff7de');
  for(const i of [-1,0,1]) oval(100+i*14,48,15,17,'#fff9e7');
  for(const side of [-1,1]) {
    oval(100+side*32,96,14,18,'#3a2030');
    oval(95+side*32,90,5,6,'white');
    oval(100+side*44,116,9,5,'#ffa87b');
  }
  oval(100,127,33,23,'#ffd29e');
  g.beginPath(); g.arc(100,127,11,.2,Math.PI-.2); g.lineWidth=3; g.strokeStyle='#713532'; g.stroke();
  oval(100,119,11,7,'#4f2636'); g.restore();
}

export default {
  id: 'galloping-goats', title: 'Galloping Goats', order: 195, board: 'carnival', color: 0xff3f34,
  room: true, tool: null, hideWallOutline: true,
  icon(g, w, h) { badge(g,w,h); },
  preview: {
    back(g,w,h) {
      sky(g,w,h,'#257bcd','#bafafa');
      g.fillStyle='#86c340'; g.fillRect(0,h*.64,w,h*.36);
      for(let i=0;i<12;i++) for(let j=0;j<2;j++) {
        g.fillStyle=(i+j)%2?'#fff6d8':'#301b37';
        g.fillRect(i*w/12,h*(.66+j*.083),w/12+1,h*.084);
      }
    },
    build(group,{r,depth}) {
      const kid=cutout(1.89*r,1.89*r,badge);
      group.add(kid);
      return { update(dt,t) {
        kid.position.set(.048*r*Math.sin(t*2),.05*r*Math.sin(t*4),depth*.63);
        kid.rotation.z=.105*Math.sin(t*2);
      }};
    },
  },
  load: () => import('./game.js'),
};
