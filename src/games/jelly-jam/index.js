import { CircleGeometry, Mesh, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';
import { sky, stars } from '../preview-kit.js';

// The hub pays for just one bouncing medallion. The choir is lazy-loaded.
function picture(g,w,h) {
  g.save();
  g.scale(w/256,h/256);
  g.lineCap='round';
  const ink='#311032';
  function oval(x,y,rx,ry,colour,angle=0) {
    g.fillStyle=colour;
    g.beginPath();
    g.ellipse(x,y,rx,ry,angle,0,2*Math.PI);
    g.fill();
  }
  function line(colour,width,draw) {
    g.beginPath();
    draw();
    g.lineWidth=width;
    g.strokeStyle=colour;
    g.stroke();
  }
  // Draw the notes as paths so they don't depend on the headset's fonts.
  for (const [x,y] of [[79,62],[184,76]]) {
    const gold='#ffdf68';
    line(gold,6,()=>{
      g.moveTo(x,y);
      g.lineTo(x+3,y-28);
      g.quadraticCurveTo(x+20,y-21,x+16,y-13);
    });
    oval(x-5,y,10,7,gold,-.35);
  }
  for (const i of [0,2,1]) {
    const lead=i===1, bass=i===0;
    g.save();
    g.translate(128+(i-1)*72,lead ? 135 : 157);
    const light=['#ef83ff','#49fff3','#ffe053'][i];
    const dark=['#9717e2','#00ae9e','#ff6600'][i];
    const jelly=g.createRadialGradient(-9,-24,3,0,0,lead ? 67 : 48);
    jelly.addColorStop(0,light);
    jelly.addColorStop(.78,dark);
    jelly.addColorStop(1,light);
    if (lead) {
      line(light,11,()=>{
        g.moveTo(0,-55);
        g.bezierCurveTo(23,-94,-28,-98,-10,-76);
      });
    }
    for (const sign of [-1,1]) oval(sign*21,lead ? 59 : 40,14,8,light);
    oval(0,0,lead ? 46 : 43,lead ? 64 : 44,jelly);
    oval(-22,lead ? -40 : -25,6,10,'#ffffffc9',.61);
    for (const sign of [-1,1]) {
      const x=sign*19;
      if (i===2 && sign===1) {
        oval(x,-8,6,8,ink);
        oval(x-2,-11,2.5,2.5,'white');
      } else {
        line(ink,5,()=>{
          g.moveTo(x-9,-8);
          g.quadraticCurveTo(x,bass ? 4 : -20,x+9,-8);
        });
      }
      if (i===2) for (const d of [-1,1]) oval(sign*30+3*d,5+2*d,2,2,'#d75517');
    }
    oval(0,13,bass ? 9 : 17,lead ? 16 : 12,ink);
    oval(0,lead ? 21 : 19,bass ? 5 : 10,4,'#ff6a8f');
    if (bass) {
      g.translate(-8,-39);
      g.rotate(-.34);
      oval(0,-4,25,19,'#eb2846');
      oval(0,-25,10,10,'#ff4b37');
      oval(0,3,30,8,'#ff6546');
      oval(-8,1,11,2,'#ffb685');
    }
    g.restore();
  }
  g.restore();
}
export default {
  id: 'jelly-jam', title: 'Jelly Jam', color: 0xff68be, accent: 0xffb643, order: 180,
  icon(g, w, h) { picture(g,w,h); },
  preview: {
    back(g,w,h) { sky(g,w,h,'#321653','#861da6'); stars(g,w,h,24); },
    build(group,{r,depth}) {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=256;
      picture(canvas.getContext('2d'),256,256);
      const map=new CanvasTexture(canvas);
      map.colorSpace=SRGBColorSpace;
      const choir=new Mesh(new CircleGeometry(r,36),new MeshBasicMaterial({
        map, transparent:true, depthWrite:false, toneMapped:false,
      }));
      choir.position.z=depth*.48;
      group.add(choir);
      return { update(dt,t) {
        choir.position.y=Math.sin(t*3.6)*r*.068;
        choir.rotation.z=Math.cos(t*3.6)*.065;
      } };
    },
  },
  load: () => import('./game.js'),
};
