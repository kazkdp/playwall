import { SceneUnderstandingSystem, XRPlane } from '@iwsdk/core';
import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { canvasTex } from '../kit.js';
import { sky } from '../preview-kit.js';

function sea(g,w,h) {
  sky(g,w,h,'#1edde7','#071351');
  g.save(); g.scale(w,h);
  g.fillStyle='#eafff428';
  for(const x of [.28,.36,.5,.67]){
    g.beginPath();g.moveTo(x,0);g.lineTo(x+.047,0);g.lineTo(x-.19,.88);g.lineTo(x-.29,.88);g.fill();
  }
  g.lineCap='round'; g.lineWidth=.028;
  for(let i=0;i<8;i++){
    const x=.12+i*.11;
    g.strokeStyle=i%2?'#fd7554':'#ea5994';
    g.beginPath(); g.moveTo(x,1);g.lineTo(x,.73+Math.sin(i)*.07);
    g.moveTo(x,.84);g.lineTo(x+.05,.8);g.lineTo(x+.05,.76);g.stroke();
  }
  for(const [x,y,r] of [[.76,.33,.12],[.67,.14,.043],[.87,.18,.028]]){
    g.strokeStyle="#aafffa";g.lineWidth=.012;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.stroke();
    g.strokeStyle="#fffdea";g.beginPath();g.arc(x,y,r*.75,3.6,4.5);g.stroke();
  }
  g.restore();
}
function fry(g,w,h){
  g.save();g.scale(w,h);
  const oval=(x,y,a,b,c)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,2*Math.PI);g.fill();
  };
  const body=g.createLinearGradient(0,.19,0,.82);
  body.addColorStop(0,'#ffb72f');body.addColorStop(.34,'#ff7417');
  body.addColorStop(.7,'#ff4815');body.addColorStop(1,'#ffdb8e');
  function fin(path,c){
    g.beginPath();path();
    g.strokeStyle='#301635';g.lineWidth=.031;g.lineJoin='round';g.stroke();
    g.fillStyle=c;g.fill();
  }
  fin(()=>{
    g.moveTo(.29,.5);g.bezierCurveTo(.02,.08,.02,.32,.034,.53);
    g.bezierCurveTo(.01,.88,.13,.75,.29,.5);
  },body);
  fin(()=>{
    g.moveTo(.32,.44);g.bezierCurveTo(.28,.09,.44,.2,.48,.17);
    g.bezierCurveTo(.63,.015,.72,.15,.78,.31);
  },'#ff5425');
  g.save();
  fin(()=>{
    g.moveTo(.19,.45);g.bezierCurveTo(.42,.25,.46,.19,.71,.205);
    g.bezierCurveTo(.89,.21,.95,.37,.973,.54);
    g.bezierCurveTo(.99,.83,.6,.89,.41,.71);
    g.lineTo(.19,.59);g.closePath();
  },body);
  g.clip();
  for(const x of [.264,.475,.69])for(const [c,r] of [['#2d1638',.111],['#fffee5',.076]]){
    g.strokeStyle=c;g.lineWidth=x<.3?r*.65:r;g.beginPath();g.moveTo(x,.09);
    g.bezierCurveTo(x-.051,.4,x+.086,.44,x-.02,.87);g.stroke();
  }
  g.restore();
  fin(()=>{
    g.moveTo(.63,.52);g.bezierCurveTo(.43,.41,.39,.81,.6,.67);
    g.quadraticCurveTo(.64,.62,.63,.52);
  },'#ff8c1d');
  oval(.838,.432,.077,.098,'#fff6db');oval(.848,.429,.058,.078,'#27122c');
  oval(.864,.4,.02,.024,'white');
  g.lineWidth=.018;g.strokeStyle='#562131';g.beginPath();g.moveTo(.875,.57);
  g.quadraticCurveTo(.916,.632,.966,.58);g.stroke();
  g.restore();
}

// Keep the silhouette of the crane and its four-point sling legible
// at selector size. The moving fish sits on a separate preview plane.
function derrick(g,w,h){
  g.save();g.scale(w,h);g.lineCap='round';g.lineJoin='round';
  function stroke(color,width,...points){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.stroke();
  }
  const dark='#54223a',gold='#ffc552',oak='#c15a20',mint='#35ffdb';
  for(const [c,k] of [[dark,.14],[oak,.104],[gold,.042]]){
    stroke(c,k,.77,.79,.77,.36,.375,.185);
    stroke(c,k,.693,.81,.845,.81);
  }
  stroke(dark,.074,.375,.18,.376,.19);
  stroke(gold,.033,.375,.21,.375,.39,.145,.68,.60,.68,.375,.39);
  for(let j=0;j<5;j++){
    const x=.145+.09*j;
    stroke('#fff4bc',.014,x,.68,.27+j*.048,.79);
    stroke('#fff4bc',.014,.60-.09*j,.68,.455-j*.048,.79);
  }
  stroke(gold,.028,.145,.68,.27,.79,.46,.79,.60,.68);
  stroke(dark,.055,.14,.68,.605,.68);
  stroke(mint,.031,.14,.68,.605,.68);
  stroke(dark,.087,.77,.53,.84,.585);
  stroke(mint,.057,.77,.53,.84,.585);
  g.restore();
}
export default {
  id: 'carpet-cast', title: 'Carpet Cast', order: 260, color: 0x28dfce, room: true,
  icon(g, w, h) { sea(g,w,h);derrick(g,w,h);
    g.save();g.translate(w*.125,h*.36);fry(g,w*.49,h*.34);g.restore(); },
  preview: {
    back:sea,
    build(group,{r,depth}){
      const rig=new Mesh(new PlaneGeometry(2*r,2*r),new MeshBasicMaterial({map:canvasTex(256,256,derrick),alphaTest:.42}));
      const fish=new Mesh(new PlaneGeometry(.91*r,.65*r),new MeshBasicMaterial({map:canvasTex(192,144,fry),alphaTest:.42}));
      rig.position.z=depth*.18;group.add(rig,fish);
      return {update(dt,t){
        fish.position.set(r*(.061*Math.sin(t*2)-.265),r*(.055*Math.sin(2*t)-.068),depth*(.5+.21*Math.cos(t)));
        fish.rotation.z=.19*Math.cos(t*2);
      }};
    },
  },
  load: () => import('./game.js').then(({default:game})=>({
    create:ctx=>game.create({...ctx,planes}),
  })),
};

function* planes(world){
  const entities=world?.getSystem?.(SceneUnderstandingSystem)?.queries?.planeEntities?.entities;
  for(const entity of entities||[]){
    try {yield [entity.object3D,entity.getValue(XRPlane,'_plane')];} catch { /* expired plane */ }
  }
}
