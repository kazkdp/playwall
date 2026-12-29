import {
  Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry,
} from 'three';
import { sky } from '../preview-kit.js';
import { oct, solid } from './geometry.js';

const colors=[0x05efdb,0x0fbaff,0x803afe,0xff3086,0x2075ff];

function chamber(g,w,h) {
  sky(g,w,h,'#080e2e','#294576');
  g.save();
  g.scale(w/200,h/200);
  for(let i=0;i<4;i++) {
    const d=7+i*15;
    g.beginPath();
    g.roundRect(d,d,200-2*d,200-2*d,24);
    g.lineWidth=6-i;
    g.strokeStyle=i%2?'#385384':'#47eaff';
    g.stroke();
  }
  g.translate(100,94);
  g.fillStyle='#ffbd08';
  g.strokeStyle='#fff5ab';
  g.lineWidth=3;
  g.beginPath();
  for(let i=0;i<10;i++) {
    const r=i%2?19:37;
    g.lineTo(Math.sin(i*.62832)*r,-Math.cos(i*.62832)*r);
  }
  g.closePath(); g.fill(); g.stroke();
  g.restore();
}

export default {
  id: 'tile-smash', title: 'Tile Smash', color: 0x12defd, order: 219,
  board: 'carnival', room: true, hideWallOutline: true,
  icon(g, w, h) {
    chamber(g,w,h);
    g.save();
    g.scale(w/200,h/200);
    for(let i=0;i<15;i++) {
      const x=29+i%5*29, y=50+Math.floor(i/5)*29;
      g.fillStyle='#'+colors[(i+Math.floor(i/5))%5].toString(16).padStart(6,'0');
      g.beginPath(); g.roundRect(x,y,26,26,5); g.fill();
      g.fillStyle='#ffffff8a'; g.fillRect(x+4,y+2,18,3);
    }
    g.translate(90,133);
    const sun=g.createRadialGradient(-5,-5,1,0,0,36);
    sun.addColorStop(0,'#fff'); sun.addColorStop(.53,'#ffed78'); sun.addColorStop(1,'#ff7600');
    g.fillStyle=sun; g.beginPath(); g.arc(0,0,36,0,7); g.fill();
    for(let i=0;i<4;i++) {
      g.rotate(Math.PI/2);
      g.strokeStyle='#12213e'; g.lineWidth=14;
      g.beginPath(); g.arc(0,0,29,.08,1.31); g.stroke();
      g.strokeStyle='#96b2d0'; g.lineWidth=2;
      g.beginPath(); g.arc(0,0,34,.08,1.31); g.stroke();
    }
    g.restore();
  },
  preview: {
    back: chamber,
    build(group,{r,depth}) {
      const g=solid(), loop=oct(.4,.4,.3,.1);
      g.strip(oct(.49,.49,0,.1),loop,0x94c6ff);
      g.cap(loop,[0,0,.33],0xffffff);
      const tiles=new InstancedMesh(g.build(),new MeshBasicMaterial({vertexColors:true}),15);
      tiles.frustumCulled=false;
      const matrix=new Matrix4(), color=new Color();
      for(let i=0;i<15;i++) tiles.setColorAt(i,color.setHex(colors[(i+Math.floor(i/5))%5]));
      const ball=new Mesh(new SphereGeometry(1,16,12),new MeshBasicMaterial({color:0xffbe24}));
      ball.scale.setScalar(Math.min(r*.215,depth*.155));
      const shell=new Mesh(new TorusGeometry(.87,.19,6,24),new MeshBasicMaterial({color:0x182642}));
      ball.add(shell);
      const cross=shell.clone();
      cross.rotation.y=1.57;
      ball.add(cross);
      group.add(tiles,ball);
      const update=(_,t)=>{
        const k=.5+.5*Math.cos(t*3);
        ball.position.set(-r*.29*k,r*(.1-.49*k),depth*(.43+.36*k));
        ball.rotation.set(.48,t*2,t);
        for(let i=0;i<15;i++) {
          const x=i%5-2,y=1-Math.floor(i/5);
          const d=k<.45 ? Math.min(1,(.45-k)*4):0;
          matrix.makeScale(r*.28,r*.28,depth*.19);
          matrix.setPosition(r*x*(.3+.084*d),r*(.1+y*(.3+.13*d)),depth*.17);
          if(!x) matrix.elements[0]*=1-.987*d;
          tiles.setMatrixAt(i,matrix);
        }
        tiles.instanceMatrix.needsUpdate=true;
      };
      update(0,0);
      return {update};
    },
  },
  load: () => import('./game.js'),
};
