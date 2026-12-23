import { cutout } from '../kit.js';
import { sky, stars } from '../preview-kit.js';

function boo(g,w,h) {
  g.save();
  g.scale(w/200,h/200);
  function oval(x,y,a,b,c,angle=0){
    g.fillStyle=c;
    g.beginPath();g.ellipse(x,y,a,b,angle,0,2*Math.PI);g.fill();
  }
  const body=g.createRadialGradient(76,56,5,93,90,96);
  body.addColorStop(0,'#ffffff');body.addColorStop(.51,'#9cffe2');
  body.addColorStop(.79,'#3dd8ce');body.addColorStop(1,'#448ccb');
  const edge='#362461';
  g.lineJoin='round';g.lineWidth=6;g.strokeStyle=edge;
  oval(30,109,16,32,body,-.71);g.stroke();
  oval(162,89,16,32,body,.85);g.stroke();
  g.fillStyle=body;
  g.beginPath();g.moveTo(28,98);
  g.bezierCurveTo(22,39,59,16,92,22);
  g.quadraticCurveTo(105,10,120,16);
  g.lineTo(113,25);
  g.bezierCurveTo(169,33,147,120,184,136);
  g.bezierCurveTo(206,145,158,169,139,154);
  g.quadraticCurveTo(119,194,97,162);
  g.quadraticCurveTo(60,196,53,150);
  g.quadraticCurveTo(25,147,28,98);g.stroke();g.fill();
  g.strokeStyle='#eaffff';g.lineWidth=3;
  g.beginPath();g.moveTo(55,135);g.quadraticCurveTo(76,157,95,138);
  g.quadraticCurveTo(116,157,132,134);g.quadraticCurveTo(153,142,165,133);g.stroke();
  for(const x of [67,82,105,120,145]) oval(x,136-((x-84)/20)**2,2,2,'#f4ffff');
  oval(63,41,21,6,'#ffffffd9',-.42);
  oval(42,57,5,4,'#ffffff');
  for(const x of [24,165,179]){
    const y=x===24?55:x===165?24:48;
    const s=x===165?14:7;
    oval(x,y,s*.28,s,'#ffdf69',.19);oval(x,y,s*.9,s*.27,'#fff2ac',.19);
  }
  for(const x of [66,119]) {
    oval(x,58,9,2.8,'#312053',x<100?-.36:.36);
    oval(x,83,14,19,'#22173d');
    oval(x,87,10,12,'#3655ab');
    oval(x,82,10,12,'#20142c');
    oval(x-4,76,5,6,'#fff');
    oval(x+5,91,2.8,3,'#7fffee');
    oval(x+(x<100?-17:17),104,11,5,'#fa7094');
  }
  oval(92,111,13,16,'#291637');
  oval(92,119,9,6,'#ff607e');
  g.restore();
}

export default {
  id: 'ghost-gulp', title: 'GHOST GULP', color: 0x51ffcf, order: 201,
  room:true, tool:null, hideWallOutline:true,
  icon(g, w, h) {boo(g,w,h);},
  preview:{
    back(g,w,h) {
      sky(g,w,h,'#101740','#a551af'); stars(g,w,h,48);
      g.save();g.scale(w/200,h/200);
      const halo=g.createRadialGradient(132,62,26,132,62,69);
      halo.addColorStop(0,'#ffcc78');halo.addColorStop(1,'#fe896700');
      g.fillStyle=halo;g.fillRect(0,0,200,200);
      g.fillStyle='#fff4ba';g.beginPath();g.arc(132,62,34,0,Math.PI*2);g.fill();
      for(const [x,y,s] of [[13,107,30],[59,124,46],[87,136,42],[151,108,33],[114,151,30]]) {
        g.fillStyle='#241a48';g.fillRect(x,y,s,200-y);
        g.beginPath();g.moveTo(x-6,y);
        g.quadraticCurveTo(x+s*.54,y-s*.54,x+s*.23,y-s*1.45);
        g.quadraticCurveTo(x+s*.56,y-s*.44,x+s+7,y);g.fill();
        g.fillStyle='#bc5c70';g.fillRect(x-2,y,s+4,3);
        for(let j=0;j<2;j++) for(let k=0;k<3;k++){
          const X=x+s*(.25+j*.48),Y=y+15+k*22;
          g.fillStyle=k===1?'#ffae34':'#ffe68a';
          g.beginPath();g.arc(X,Y,4,Math.PI,2*Math.PI);g.fill();
          g.fillRect(X-4,Y,8,9);
          g.fillStyle='#642d55';g.fillRect(X-4,Y+2,8,2);
        }
      }
      g.restore();
    },
    build(group,{r,depth}) {
      const ghost=cutout(1.49*r,1.49*r,boo);
      const swirl=cutout(1.54*r,1.54*r,(g,w,h)=>{
        g.translate(w/2,h/2);
        for(let j=0;j<3;j++){
          g.rotate(Math.PI*2/3);
          g.strokeStyle=j?'#acfff6':'#ffe690';g.lineWidth=4;g.lineCap='round';
          g.beginPath();g.arc(0,0,w*.44,0,1.01);g.stroke();
          g.fillStyle='#fff8cd';g.fillRect(w*.433,-19,6,6);
        }
      },128);
      group.add(ghost,swirl);
      return {update(dt,t){
        const rise=.5+.5*Math.cos(t*1.96);
        ghost.position.set(r*.156*Math.sin(t*1.96),r*.098*Math.sin(t*3.92),depth*(.22+.59*rise));
        ghost.rotation.z=.18*Math.cos(2*t);
        ghost.scale.set(.64+.36*rise,.81+.19*rise+.047*Math.sin(t*5),1);
        swirl.position.z=depth*.18;
        swirl.rotation.z=-t*1.96;
        swirl.scale.setScalar(1-.19*rise);
      }};
    },
  },
  load: () => import('./game.js'),
};
