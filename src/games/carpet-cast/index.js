import { SceneUnderstandingSystem, XRPlane } from '@iwsdk/core';
import { Mesh, MeshBasicMaterial, PlaneGeometry, TorusGeometry } from 'three';
import { canvasTex } from '../kit.js';
import { sky } from '../preview-kit.js';

function sea(g,w,h) {
  sky(g,w,h,'#42edd9','#053071');
  g.save(); g.scale(w,h);
  g.lineCap='round'; g.lineWidth=.034;
  for(let i=0;i<8;i++){
    const x=.12+i*.11;
    g.strokeStyle=i%2?'#fd7554':'#ea5994';
    g.beginPath(); g.moveTo(x,1);g.lineTo(x,.73+Math.sin(i)*.07);
    g.moveTo(x,.84);g.lineTo(x+.05,.8);g.lineTo(x+.05,.76);g.stroke();
  }
  g.strokeStyle='#ffe69a';g.lineWidth=.009;g.beginPath();g.moveTo(.7,0);g.lineTo(.7,.36);g.stroke();
  for(const [c,a] of [['#ff302d',Math.PI],['#fff4dc',0]]){
    g.fillStyle=c;g.beginPath();g.arc(.7,.36,.073,a,a+Math.PI);g.fill();
  }
  g.restore();
}
function fry(g,w,h){
  g.save();g.scale(w,h);
  const oval=(x,y,a,b,c)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,2*Math.PI);g.fill();
  };
  oval(.14,.5,.11,.2,'#ff8133');oval(.49,.27,.2,.12,'#e65617');
  oval(.56,.5,.373,.28,'#ff7917');g.clip();
  for(const x of [.27,.46,.7]){
    oval(x,.5,.065,.37,'#34203a');oval(x,.5,.045,.36,'#fff8cf');
  }
  oval(.56,.59,.087,.08,'#eb5412');oval(.817,.45,.056,.066,'#23162d');
  oval(.833,.43,.017,.02,'white');g.restore();
}

export default {
  id: 'carpet-cast', title: 'Carpet Cast', order: 250, color: 0x28dfce, room: true,
  icon(g, w, h) { sea(g,w,h);g.save();g.translate(w*.04,h*.26);fry(g,w*.72,h*.57);g.restore(); },
  preview: {
    back:sea,
    build(group,{r,depth}){
      const hoop=new Mesh(new TorusGeometry(.72*r,.048*r,6,32),new MeshBasicMaterial({color:0xffca58}));
      const fish=new Mesh(new PlaneGeometry(r*1.15,r*.85),new MeshBasicMaterial({map:canvasTex(128,96,fry),alphaTest:.42}));
      hoop.position.z=depth*.18;group.add(hoop,fish);
      return {update(dt,t){
        fish.position.set(r*(.135*Math.sin(t*2)-.1),r*.13*Math.sin(2*t),depth*(.5+.24*Math.cos(t)));
        fish.rotation.z=.19*Math.cos(t*2);
      }};
    },
  },
  load: () => import('./game.js').then(({default:game}) => ({create: ctx => game.create({...ctx,planes})})),
};

function* planes(world){
  const entities=world?.getSystem?.(SceneUnderstandingSystem)?.queries?.planeEntities?.entities;
  for(const entity of entities||[]){
    try {yield [entity.object3D,entity.getValue(XRPlane,'_plane')];} catch { /* expired plane */ }
  }
}
