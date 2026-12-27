import { Mesh, MeshBasicMaterial, PlaneGeometry } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { sky, stars } from '../preview-kit.js';

function icon(g, w, h) {
  g.save(); g.scale(w/100,h/100);
  function oval(c,x,y,a,b,r=0) {
    g.fillStyle=c; g.beginPath(); g.ellipse(x,y,a,b,r,0,Math.PI*2); g.fill();
  }
  // Compact portrait for the wall. The skin and rig load only on entry.
  for(const s of [-1,1]){
    oval('#925236',50+s*30,30,14,30,s*.62);
    oval('#edb881',50+s*30,30,13,29,s*.62);
    oval('#f7988c',50+s*31,30,10,26,s*.62);
    oval('#ffb8a5',50+s*32,30,7,21,s*.62);
    oval('#ffdfbc',50+s*24,45,3,9,s*.82);
  }
  oval('#cd8354',50,88,20,17);
  oval('#ffebd0',50,89,12,12);
  oval('#e2a575',50,53,29,28);
  oval('#ffecd3',50,66,29,15);
  oval('#542e28',50,34,28,6);
  for(const s of [-1,1]){
    oval('#71392c',50+s*13,32,13,10,s*.5);
    oval('#ffca6e',50+s*13,30,12,9,s*.5);
    oval('#543325',50+s*13,30,10,7.3,s*.5);
    oval('#91bfd7',50+s*13,30,8.7,6,s*.5);
    oval('#e8faff',48+s*13,29,2,5,.72);
    oval('#422327',50+s*14,55,7,7.7);
    oval('#fff9eb',50+s*14,55,6.4,6.6);
    oval('#532a25',50+s*13,55,5.8,6.7);
    oval('#221725',50+s*13,54,5,5.6);
    oval('#fffefa',48+s*13,52,1.7,1.7);
    oval('#f99888',50+s*21,64,4.6,2.6);
  }
  oval('#61272b',50,68,5.9,5.6);
  oval('#fa8e83',50,71,4.1,2.2);
  for(const s of [-1,1])oval('#ffecd3',50+s*4,63,5,3);
  oval('#c15b61',50,61,3,1.8);g.restore();
}

export default {
  id: 'peek', title: 'PEEK!', color: 0xff934a, order: 224, room: true, hideWallOutline: true,
  icon,
  preview: {
    back(g,w,h){
      sky(g,w,h,'#201352','#048898');stars(g,w,h,68);
      g.fillStyle='#8ef7dc';g.beginPath();
      for(const [x,y] of [[.48,0],[.41,.42],[.33,.5],[.51,1],[.68,.52],[.59,.35]]) g.lineTo(w*x,h*y);
      g.fill();
    },
    build(group,{r,depth}){
      const face=new Mesh(new PlaneGeometry(1.52*r,1.52*r),new MeshBasicMaterial({
        map:canvasTex(256,256,icon),transparent:true,depthWrite:false,toneMapped:false
      }));
      group.add(face); face.position.z=depth*.54;
      return {update(dt,t){
        face.rotation.z=.17*Math.sin(t*1.6);
        face.position.y=.09*r*Math.sin(2.4*t);
      }};
    }
  },
  load: () => import('./game.js'),
};
