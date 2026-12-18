import { CircleGeometry, Mesh, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';
import { sky, stars } from '../preview-kit.js';

function icon(g, w, h) {
  g.save();
  g.scale(w/256,h/256);
  const oval=(x,y,a,b,c)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill();
  };
  const ink='#40102a';
  const glaze=g.createRadialGradient(102,64,10,122,125,105);
  glaze.addColorStop(0,'#ffe45e');glaze.addColorStop(.73,'#ff8d08');glaze.addColorStop(1,'#ff5007');
  oval(118,112,92,91,glaze);oval(79,49,14,7,'#ffffffd9');
  for(const x of [80,146]) {
    oval(x,87,11,15,ink);oval(x-4,80,4,4,'#fff');
    for(let i=0;i<3;i++)oval(x+(x<100?-17:17)+i*6-6,110+i%2*5,2.3,2.3,'#ee5c29');
  }
  oval(113,118,19,12,ink);oval(113,124,11,5,'#ff84a4');
  oval(148,183,75,53,'#bf6b16');oval(148,173,74,50,'#ff4779');
  oval(148,171,29,19,'#842638');oval(148,176,21,12,'#ffad2d');
  for(let i=0;i<21;i++)oval(147+50*Math.cos(i*2.4),172+35*Math.sin(i*2.4),4,3,i%2?'#fff695':'#4cffee');
  oval(71,175,22,31,'#ffa822');oval(217,155,18,28,'#ffb431');
  g.restore();
}

export default {
  id: 'jelly-jam', title: 'Jelly Heist!', order: 180, room: true, color: 0xff5b85, accent: 0xffbb42,
  icon,
  preview:{
    back(g,w,h){sky(g,w,h,'#074655','#28a596');stars(g,w,h,17);},
    build(group,{r,depth}) {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=256;
      icon(canvas.getContext('2d'),256,256);
      const map=new CanvasTexture(canvas);
      map.colorSpace=SRGBColorSpace;
      const pip=new Mesh(new CircleGeometry(r,36),new MeshBasicMaterial({
        map,transparent:true,depthWrite:false,toneMapped:false,
      }));
      pip.position.z=depth*.48;
      group.add(pip);
      return {update(dt,t) {
        pip.position.y=.055*r*Math.sin(t*4.1);
        pip.rotation.z=.115*Math.cos(3*t);
      }};
    },
  },
  load: () => import('./game.js'),
};
