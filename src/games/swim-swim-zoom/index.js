import {Group,Mesh,MeshBasicMaterial,SphereGeometry,Color,Float32BufferAttribute} from '@iwsdk/core';
import {sky} from '../preview-kit.js';

// Only the thumbnail belongs in the catalog. No imports from the ride.
function icon(g, w, h){
  sky(g,w,h,'#38ebff','#042579');
  g.save();g.scale(w/512,h/512);
  const disk=(x,y,a,b,c,rot=0)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,rot,0,Math.PI*2);g.fill();
  };
  for(const x of [76,141,248,281,370]){
    g.fillStyle='#e2fffa29';g.beginPath();g.moveTo(x,0);g.lineTo(x+18,0);
    g.lineTo(x+147,420);g.lineTo(x+78,420);g.fill();
  }
  for(const x of [74,148,360,466])disk(x,446,100,85+x%67,'#0756a0');
  disk(156,540,396,145,'#ffbb67');disk(396,553,353,145,'#ffe899');
  function coral(x,y,scale,col){
    g.save();g.translate(x,y);g.scale(scale,Math.abs(scale));g.lineCap='round';g.strokeStyle=col;
    for(const [a,b,c,d] of [[0,0,-8,-105],[-4,-34,33,-91],[-5,-58,-42,-99],[-7,-80,9,-134],[27,-51,55,-74]]){
      g.lineWidth=16;g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(c,b,c,d);g.stroke();
    }
    g.restore();
  }
  coral(82,415,1.16,'#ff7160');coral(398,422,-.92,'#e83978');coral(141,446,.56,'#ff9643');
  for(const x of [78,370,427])for(let i=-1;i<=1;i++)disk(x+i*13,425,10,33,'#07cdbe',i*.66);
  for(const [x,y] of [[334,103],[401,134],[312,151]]){
    disk(x+21,y,6,12,'#ff8c16');disk(x,y,18,11,'#ffda32');disk(x-9,y-2,3,3,'#132049');
  }
  for(const [x,y,r] of [[116,225,9],[137,182,16],[156,122,10],[401,273,10],[386,240,6]]){
    g.strokeStyle='#c7faff';g.lineWidth=2;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();
    disk(x-r*.35,y-r*.52,r*.24,r*.14,'white',-.65);
  }
  g.restore();
}

// A pocket-sized breaching whale, shaded at construction so the selector
// needs no lights. Positive Z is the front of the bubble.
function build(parent,{r}){
  const whale=new Group(),tail=new Group();parent.add(whale);whale.add(tail);
  const mat=new MeshBasicMaterial({vertexColors:true});
  function oval(x,y,z,a,b,c,color,angle=0,group=whale){
    const geo=new SphereGeometry(1,20,14),p=geo.attributes.position,colors=[];
    const base=new Color(color);
    for(let i=0;i<p.count;i++){
      const k=.8+.42*p.getY(i)-.2*p.getX(i);
      colors.push(k*base.r,k*base.g,k*base.b);
    }
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    const m=new Mesh(geo,mat);group.add(m);m.position.set(x,y,z);m.rotation.z=angle;m.scale.set(a,b,c);
  }
  const blue=0x448cff;
  oval(-.105,0,0,.48,.351,.33,blue);
  oval(-.14,-.113,.018,.43,.249,.32,0xd9fffc);
  oval(.26,-.032,0,.325,.172,.16,blue,.23);
  oval(.15,.123,0,.17,.082,.068,blue,.73,tail);
  oval(-.034,.15,0,.082,.164,.078,blue,.52,tail);
  tail.position.set(.489,.024,0);
  oval(.103,-.196,.252,.181,.078,.085,0x326bde,-.65);
  oval(-.318,.056,.297,.057,.074,.04,0x081939);
  oval(-.338,.086,.328,.018,.019,.012,0xffffff);
  oval(-.212,-.015,.322,.057,.026,.012,0xff7da7);
  return {update(_,t){
    whale.position.set(r*.052*Math.sin(t*1.4),r*(-.02+.068*Math.sin(t*2)),r*.36);
    whale.scale.setScalar(.84*r);whale.rotation.z=.092*Math.cos(t*2);
    tail.rotation.z=.36*Math.sin(t*3);
  }};
}

export default {
  id: 'swim-swim-zoom', board: 'boombox-run', order: 1,
  title: 'Swim, Swim, Zoom!', color: 0x36ceff, room: true, hideWallOutline: true,
  icon,preview:{back:icon,build},
  load: () => import('./game.js'),
};
