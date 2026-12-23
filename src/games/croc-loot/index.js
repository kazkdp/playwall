import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

// A hand-drawn paper automaton. The cut ruby dances above the tongue.
function mascot(g,w,h,gem=true) {
  g.save();g.scale(w/200,h/200);
  function oval(x,y,a,b,c,r=0) {
    g.beginPath();g.ellipse(x,y,a,b,r,0,Math.PI*2);g.fillStyle=c;g.fill();
  }
  function shape(path,c) {g.fillStyle=c;g.fill(new Path2D(path));}
  const dark='#143d3e',leaf='#58da55',light='#c7fa58';
  for (const x of [83,117]) {
    oval(x,27,21,19,'#af4a14');oval(x,23,20,18,'#ffbf1c');
    oval(x,23,10,9,dark);oval(x-8,12,6,2,'#fff6a7',-.47);
  }
  oval(100,48,9,20,'#ffcc36');
  oval(100,123,80,60,dark);
  oval(100,129,75,50,light);
  oval(100,123,69,44,'#581534');oval(100,149,48,15,'#fc4051');
  for (const x of [61,139]) {
    oval(x,68,33,36,dark);oval(x,67,29,33,leaf);
    oval(x,68,23,26,'#fffbd1');oval(x+(x<100?5:-5),73,14,18,'#182344');
    oval(x,65,5,6,'white');
  }
  shape('M32 122 L61 114 53 144 Q46 149 32 122 M139 114 L168 122 Q154 149 147 144Z','#fff2c3');
  oval(100,103,82,32,dark);oval(100,99,82,30,leaf);oval(100,91,69,18,'#89ed46');
  for (const x of [74,126]) {
    oval(x,91,15,11,leaf);oval(x,94,8,6,dark);
    oval(x-3,83,7,3,light);
  }
  for (const x of [34,166]) {
    oval(x,108,8,6,'#1c9258');oval(x+(x<100?14:-14),114,5,4,'#1c9258');
  }
  if (gem) ruby(g);
  g.restore();
}
function ruby(g) {
  for (const [path,c] of [['M76 138L86 126H114L124 138L100 164Z','#ff234d'],['M76 138L86 126H114L124 138Z','#ff9a92'],
    ['M89 138L100 126L111 138L100 164Z','#e8075f'],['M92 138L100 126L108 138Z','white']]) {
    g.fillStyle=c;g.fill(new Path2D(path));
  }
}
export default {
  id: 'croc-loot', title: 'CROC LOOT', color: 0x09b677, order: 208, board: 'carnival',
  room: true, hideWallOutline: true,
  icon(g, w, h) {mascot(g,w,h);},
  preview:{
    back(g,w,h) {
      sky(g,w,h,'#102744','#009688');
      for (let i=0;i<20;i++) {
        g.fillStyle=i%2?'#146349':'#038671';
        g.beginPath();g.ellipse(w*(i%2),h*i/20,w*.29,h*.062,Math.sin(i),0,Math.PI*2);g.fill();
      }
    },
    build(group,{r,depth}) {
      const croc=cutout(2*r,2*r,(g,w,h)=>mascot(g,w,h,false));
      const stone=cutout(2*r,2*r,(g,w,h)=>{g.scale(w/200,h/200);ruby(g);});
      croc.add(stone);group.add(croc);
      return {update(dt,t){
        croc.position.set(0,.063*r*Math.sin(t*3),depth*.72);
        croc.rotation.z=.098*Math.sin(t*2);
        stone.position.set(0,.084*r*Math.abs(Math.sin(t*4)),.014);
      }};
    },
  },
  load: () => import('./game.js'),
};
