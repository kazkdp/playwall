import {Mesh, MeshBasicMaterial, TorusGeometry} from '@iwsdk/core';
import {sky} from '../preview-kit.js';

function icon(g, w, h){
  sky(g,w,h,'#44edec','#072956');
  g.save();g.scale(w,h);
  for(let i=0;i<12;i++){
    g.strokeStyle='#bdfaff';g.lineWidth=.005;
    g.beginPath();g.arc((.09+i*.29)%1,(.14+i*.17)%1,.016+i%3*.013,0,Math.PI*2);g.stroke();
  }
  const plate=(x,y,w,h,r,c)=>{
    g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  };
  plate(.18,.18,.64,.57,.28,'#ff671d');
  plate(.20,.225,.6,.56,.21,'#ffca26');
  for(const x of [.134,.75])plate(x,.39,.116,.25,.053,'#ff6219');
  plate(.245,.32,.51,.38,.148,'#102345');
  for(const x of [.378,.57])plate(x,.407,.052,.115,.026,'#33fff2');
  g.strokeStyle='#33fff2';g.lineWidth=.019;g.lineCap='round';
  g.beginPath();g.arc(.5,.548,.059,.45,Math.PI-.45);g.stroke();
  g.restore();
}

export default {
  id: 'boombox-run', title: 'Bop’s Adventures', color: 0xffb824, order: 261,
  kind: 'board', places: 5, room: true, hideWallOutline: true, icon,
  preview:{
    back:icon,
    build(parent,{r,depth}){
      const bubble=new Mesh(new TorusGeometry(.085*r,.012*r,5,18),new MeshBasicMaterial({color:0xbaffff}));
      parent.add(bubble);
      return {update(_,t){
        const u=t*.33%1;
        bubble.position.set((.65+.06*Math.sin(5*t))*r,(u-.5)*r,depth*.55);
        bubble.scale.setScalar(.01+Math.sin(u*Math.PI));
      }};
    },
  },
  load: () => import('./game.js'),
};
