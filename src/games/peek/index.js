import { Mesh, MeshBasicMaterial, PlaneGeometry } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { sky, stars } from '../preview-kit.js';

function icon(g, w, h) {
  g.save(); g.scale(w/100,h/100);
  function oval(c,x,y,a,b,r=0) {
    g.fillStyle=c; g.beginPath(); g.ellipse(x,y,a,b,r,0,Math.PI*2); g.fill();
  }
  for(const s of [-1,1]){
    oval('#ff943b',50+s*18,26,9,24,s*.38);
    oval('#723143',50+s*25,10,7.6,8);
    oval('#ff6667',50+s*18,26,4.5,14,s*.38);
  }
  oval('#1bddcf',50,79,25,10);
  oval('#ff963e',50,53,38,32);
  oval('#fff0bf',50,64,29,17);
  for(const s of [-1,1]){
    oval('#fff5d8',50+s*14,49,12,14);
    oval('#2a1835',50+s*13,49,8.7,11);
    oval('#ffffff',47+s*13,45,3.2,3.6);
    oval('#ff727a',50+s*23,61,5,2.4);
    oval('#ffae53',50+s*26,76,11,10);
    oval('#fff0bf',50+s*26,76,7,6);
  }
  oval('#321930',50,60,4,2.5);oval('#592637',50,67,6,3);
  oval('#ff8484',50,68,3.6,1.6);g.restore();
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
