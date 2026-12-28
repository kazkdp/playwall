import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

function portrait(g,w,h) {
  g.save();g.scale(w/240,h/240);
  const oval=(x,y,a,b,c,angle=0)=>{
    g.beginPath();g.ellipse(x,y,a,b,angle,0,Math.PI*2);g.fillStyle=c;g.fill();
  };
  const ink='#3b1627',skin='#ffc480',ivory='#fff2be';
  const glaze=g.createLinearGradient(0,15,0,95);
  glaze.addColorStop(0,'#ff8746');glaze.addColorStop(.4,'#ff2840');glaze.addColorStop(1,'#a90836');
  oval(120,154,47,55,ink);
  oval(120,168,44,32,'#f82039');
  for(const x of [40,200]) {
    oval(x,112,36,36,ink);oval(x,112,28,28,skin);oval(x,112,18,20,'#e36148');
  }
  oval(120,99,82,81,ink);
  oval(120,142,63,40,ink);
  for(const x of [89,151]) oval(x,112,40,43,skin);
  oval(120,139,57,37,skin);
  for(const x of [90,150]) {
    oval(x,113,18,23,ivory);oval(x+2,112,15,21,ink);oval(x-2,105,5,6,'#fff');
    oval(x+(x<120?-13:13),139,11,6,'#f88661');
  }
  oval(120,143,24,17,ink);oval(120,130,31,10,skin);
  oval(120,153,12,5,'#ff6477');oval(120,135,8,4,ink);
  oval(120,63,83,56,ink);oval(120,61,79,52,glaze);
  oval(120,55,22,47,ivory);oval(120,55,9,47,'#df1641');
  oval(120,76,88,14,ink);oval(120,72,84,12,'#fe3943');
  oval(120,47,22,21,'#ffb622');oval(120,47,14,14,glaze);
  g.beginPath();
  for(let j=0;j<10;j++) {
    const a=j*Math.PI/5,r=j%2?6:14;
    g.lineTo(120+r*Math.sin(a),47-r*Math.cos(a));
  }
  g.fillStyle=ivory;g.fill();
  oval(75,39,18,7,'#ffb88a',-.63);
  // Thick braided climbing rope held by both hands instead of a wicker basket.
  g.fillStyle='#8c441c';g.fillRect(104,166,32,68);
  for(let y=170;y<234;y+=12) {
    oval(120,y,17,7,'#f3ad42',-.34);
    oval(120,y-2,13,4,'#ffe496',-.34);
  }
  oval(98,184,18,13,ink,-.2);oval(98,184,14,10,skin,-.2);
  oval(142,202,18,13,ink,.2);oval(142,202,14,10,skin,.2);
  g.restore();
}

export default {
  id: 'banana-hoist', title: 'Banana Hoist', color: 0xffb62c, order: 203, board: 'carnival',
  room: true, tool: null,
  icon(g, w, h) { portrait(g,w,h); },
  preview: {
    back(g,w,h) {
      sky(g,w,h,'#fff191','#0fcac6');
      for(let k=0;k<12;k++) {
        g.fillStyle=k%2?'#129979':'#31893c';
        g.beginPath();g.ellipse(w*(k%2 ? .82:.18),k*h/11,w*.19,h*.067,
          (k%2?-.5:.5)+k*.064,0,Math.PI*2);g.fill();
      }
      for(const x of [.24,.50,.76]) {
        g.fillStyle='#a85622';g.fillRect(w*x-.014*w,0,.028*w,h);
        g.fillStyle='#f6be58';g.fillRect(w*x-.007*w,0,.014*w,h);
      }
    },
    build(group,{r,depth}) {
      const model=cutout(1.52*r,1.52*r,portrait);
      group.add(model);
      return {update(dt,t) {
        model.position.set(.042*r*Math.cos(t*3),.16*r*Math.sin(t*2.5),.64*depth);
        model.rotation.z=.12*Math.sin(t*3.4);
      }};
    },
  },
  load: () => import('./game.js'),
};
