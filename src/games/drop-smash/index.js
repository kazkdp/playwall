import { Mesh, CylinderGeometry, Group, Shape, ShapeGeometry } from 'three';
import { sky, toy } from '../preview-kit.js';

const hues=['#ff0870','#01ccea','#92d514'];
function back(g,w,h){
  sky(g,w,h,'#3fbaff','#fff6d2');
  for(let i=0;i<5;i++){
    g.fillStyle='#bfae99';g.fillRect(w*i*.2,h*(.46+i*.078),w*.201,h*.54);
    g.fillStyle='#f2ecdf';g.fillRect(w*i*.2,h*(.46+i*.078),w*.201,h*.047);
  }
}
export default {
  id: 'drop-smash', title: 'Drop & Smash', color: 0xff277a, order: 193,
  room: true, tool: null, hideWallOutline: true,
  icon(g, w, h) {
    back(g,w,h);
    g.fillStyle='#ff0c79';g.beginPath();
    for(let i=0;i<36;i++){
      const a=i*Math.PI/18,r=i%2?.19:.4;
      g.lineTo(w*(.5+r*Math.cos(a)),h*(.62+.74*r*Math.sin(a)));
    }
    g.closePath();g.fill();
    for(let i=0;i<3;i++){
      g.save();g.translate(w*(.32+i*.18),h*.46);g.rotate((i-1)*.32);
      g.fillStyle=hues[i];g.fillRect(-.065*w,-.16*h,.13*w,.32*h);g.fillRect(-.03*w,-.27*h,.06*w,.13*h);
      g.fillStyle='#fff9dc';g.fillRect(-.048*w,-.13*h,.02*w,.18*h);g.restore();
    }
  },
  preview:{back,build(group,{r,depth}){
    const burst=new Shape(), row=new Group();
    for(let i=0;i<40;i++){
      const a=i*Math.PI/20,l=i%2?.27*r:.72*r;
      burst.lineTo(Math.cos(a)*l,Math.sin(a)*l*.53);
    }
    const splash=new Mesh(new ShapeGeometry(burst),toy(0xff0570,.21));
    splash.position.set(0,-.28*r,depth*.38);group.add(splash,row);
    for(let i=-1;i<2;i++){
      const mat=toy(hues[1+i],.14), b=new Mesh(new CylinderGeometry(.116*r,.119*r,.45*r,16),mat);
      const neck=new Mesh(new CylinderGeometry(.054*r,.064*r,.16*r,12),mat);
      neck.position.y=.29*r;b.add(neck);b.position.set(i*.29*r,0,0);b.rotation.z=-i*.27;row.add(b);
    }
    row.position.z=depth*.56;
    return {update(dt,t){
      const y=Math.abs(Math.sin(2*t));
      row.position.y=(y*.41-.085)*r;splash.scale.setScalar(1.18-.62*y);
    }};
  }},
  load: () => import('./game.js'),
};
