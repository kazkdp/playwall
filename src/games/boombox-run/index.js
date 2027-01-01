import { BoxGeometry, Mesh, MeshBasicMaterial, CylinderGeometry, Group } from '@iwsdk/core';
import { sky, toy } from '../preview-kit.js';

function bay(g,w,h){
  sky(g,w,h,'#2abafa','#fff7ac');
  g.save(); g.scale(w,h);
  g.fillStyle='#ffdf59'; g.beginPath(); g.arc(.73,.27,.15,0,2*Math.PI); g.fill();
  g.fillStyle='#16b9cb'; g.fillRect(0,.55,1,.45);
  for(let i=0;i<9;i++){
    g.strokeStyle=i%2?'#fc6093':'#a939cd';
    g.lineWidth=.072; g.lineCap='round'; g.beginPath();
    const sign=i%2?-1:1;
    g.moveTo(.5,.77);g.quadraticCurveTo(.5+sign*.41,.8,.5+sign*.42,.37+i*.044);
    g.stroke();
  }
  g.restore();
}

export default {
  id: 'boombox-run', title: 'Boombox Run', color: 0xff6045, order: 261,
  room: true, hideWallOutline: true,
  icon(g, w, h){
    bay(g,w,h); g.fillStyle='#ff4834'; g.fillRect(.19*w,.35*h,.62*w,.34*h);
    for(const x of [.34,.66]){
      g.fillStyle='#0d1850'; g.beginPath(); g.arc(x*w,h*.52,w*.113,0,Math.PI*2);g.fill();
      g.fillStyle='#73fff0'; g.beginPath(); g.arc(x*w,h*.52,w*.053,0,Math.PI*2);g.fill();
    }
  },
  preview:{
    back:bay,
    build(parent,{r,depth}){
      const g=new Group(); parent.add(g); g.scale.setScalar(r);
      const edge=toy(0x12214f), glow=new MeshBasicMaterial({color:0x46fff2});
      g.add(new Mesh(new BoxGeometry(1.19,.64,.17),toy(0xff482c)));
      const handle=new Mesh(new BoxGeometry(.61,.27,.09),edge); handle.position.set(0,.36,-.05);g.add(handle);
      const speakers=[];
      for(const sign of [-1,1]){
        const cone=new Mesh(new CylinderGeometry(.249,.25,.09,14).rotateX(Math.PI/2),edge);
        cone.position.set(sign*.31,0,.105);g.add(cone);
        const cap=new Mesh(new CylinderGeometry(.128,.12,.05,14).rotateX(Math.PI/2),glow);
        cap.position.set(sign*.31,0,.16);g.add(cap);speakers.push(cap);
      }
      return {update(_,t){
        g.position.set(0,r*.09*Math.sin(t*4),depth*.56);
        g.rotation.z=.1*Math.sin(t*6.54);
        const k=.85+.23*Math.cos(t*13.09);
        speakers[0].scale.setScalar(k); speakers[1].scale.setScalar(k);
      }};
    }
  },
  load: () => import('./game.js'),
};
