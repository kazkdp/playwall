import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

function captain(g, w, h) {
  g.save();
  g.scale(w / 200, h / 200);
  const oval = (x,y,a,b,c,r=0) => {
    g.fillStyle=c;
    g.beginPath(); g.ellipse(x,y,a,b,r,0,Math.PI*2); g.fill();
  };
  const ink='#271f4a', milk='#fff8db';
  const orange=g.createRadialGradient(70,55,4,100,100,75);
  orange.addColorStop(0,'#ffac44'); orange.addColorStop(.57,'#ff602c'); orange.addColorStop(1,'#d52448');
  oval(100,151,86,24,milk); oval(100,150,82,21,'#11bbbe');
  g.lineCap='round';
  for(const s of [-1,1]) {
    g.save(); g.translate(100,0); g.scale(s,1);
    for(const [color,width] of [['#bf2842',24],['#ff7842',18]]) {
      g.strokeStyle=color; g.lineWidth=width;
      g.beginPath(); g.moveTo(34,123); g.bezierCurveTo(64,165,91,132,77,102); g.stroke();
    }
    for(let i=0;i<3;i++) oval(71-i*10,132+6*i-i*i,4,3,'#ffd385');
    g.restore();
  }
  oval(100,100,62,58,orange);
  oval(78,66,17,6,'#ffbc6b',-.39);
  for(const x of [75,125]){
    oval(x,99,21,24,ink); oval(x,100,21,22,milk);
    oval(x+3,102,14,17,'#008aaf'); oval(x+3,100,12,14,ink);
    oval(x,94,5,5,'white'); oval(x+9,106,2,2,'white');
    const s=x<100?-1:1;
    oval(x+s*5,72,12,4,ink,s*.28);
    for(let i=0;i<3;i++) oval(x+s*(19+6*i),123-(i%2)*5,2.6,2.6,'#ffbf69');
    oval(x,149,21,13,'#ff7345',s*-.36);
  }
  oval(100,127,13,10,ink); oval(100,132,8,4,'#ff7a7a');
  g.translate(116,43); g.rotate(.3);
  oval(0,-10,35,13,milk); oval(0,1,30,10,ink); oval(0,-17,7,5,'#fa3858');
  oval(0,0,7,7,'#ffba13'); oval(0,0,3,3,ink);
  g.restore();
}
function hoop(g,w,h) {
  g.save(); g.scale(w/200,h/200);
  for(const [color,y,width] of [['#862847',105,14],['#ffbe19',100,14],['#fff6ad',98,4]]) {
    g.strokeStyle=color; g.lineWidth=width; g.beginPath(); g.ellipse(100,y,82,32,0,0,Math.PI*2); g.stroke();
  }
  g.restore();
}

const pod={
  id: 'kraken-rings', title: 'KRAKEN RINGS', order: 205, color: 0xff6538, room: true, tool: null,
  hideWallOutline: true,
  icon(g, w, h) { captain(g,w,h); },
  preview: {
    back(g,w,h) {
      sky(g,w,h,'#0375a5','#67fff2');
      for(let i=0;i<12;i++){
        g.fillStyle=i%2?'#ffe268':'#ff3760';
        g.beginPath(); g.moveTo(i*w/12,h*.14); g.lineTo((i+1)*w/12,h*.14);
        g.lineTo((i+.5)*w/12,h*.29); g.fill();
      }
      g.fillStyle='#008baf'; g.fillRect(0,h*.68,w,h*.32);
    },
    build(group,{r,depth}){
      const face=cutout(r*1.88,r*1.88,captain), ring=cutout(r*1.06,r*1.06,hoop);
      group.add(face,ring);
      return { update(dt,t) {
        face.position.set(0,r*.061*Math.sin(3*t),depth*.58);
        face.rotation.z=.12*Math.sin(t*2.2);
        ring.position.set(r*.28*Math.cos(2*t),r*(.85*Math.abs(Math.sin(2*t))-.53),depth*.81);
        ring.rotation.z=.34*Math.cos(2*t);
      }};
    },
  },
  load: () => import('./game.js'),
};
// Twenty occupied slots. Only an explicitly requested Kraken visit takes
// the last slot (between 193 and 194). Remove this override once slot 21 opens.
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('kraken-rings')) pod.order=193.5;
export default pod;
