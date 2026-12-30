import { Group,Mesh,MeshBasicMaterial,PlaneGeometry } from 'three';
import { canvasTex } from '../kit.js';

function grove(g,w,h){
  const sky=g.createRadialGradient(.6*w,.39*h,1,.56*w,.48*h,.63*w);
  sky.addColorStop(0,'#fff9bd');sky.addColorStop(.46,'#7db36c');sky.addColorStop(1,'#123e39');
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  for(let i=0;i<16;i++){
    g.fillStyle='rgba(23,63,48,.2)';g.fillRect((i*.618%1)*w,0,w*.044,h);
  }
  g.fillStyle='#593525';g.fillRect(0,h*.8,w,h*.18);
  for(let i=0;i<32;i++){
    g.fillStyle=i%2?'#a1bc45':'#598c3a';g.beginPath();g.arc(i*w/31,.83*h,w*(.037+.015*Math.sin(i*2)),0,7);g.fill();
  }
}
function scout(g,w,h){
  g.save();g.scale(w/100,h/100);
  function oval(x,y,a,b,c){
    const grad=g.createRadialGradient(x-a*.3,y-b*.52,0,x,y,Math.max(a,b));
    grad.addColorStop(0,c);grad.addColorStop(1,shade[c]??c);
    g.fillStyle=grad;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill();
  }
  const shade={'#ffedc8':'#d49656','#ff6640':'#b51216','#f9c46a':'#8c492c'};
  oval(32,64,14,15,'#f9c46a');oval(28,53,13,6,'#f9c46a');
  oval(43,81,7,6,'#ffedc8');oval(62,81,7,6,'#ffedc8');
  oval(54,63,17,19,'#ffedc8');oval(38,65,5,10,'#ffedc8');
  oval(53,44,19,17,'#ffedc8');oval(59,46,14,9,'#242137');
  for(const x of [53,65]){g.shadowColor='#ffb351';g.shadowBlur=w*.048;oval(x,46,2.6,4,'#fffad0')}
  g.shadowBlur=0;oval(51,28,34,14,'#ff6640');oval(51,24,29,18,'#ff6640');
  oval(51,35,28,4,'#ffedc8');
  for(const [x,y,r] of [[33,19,4],[48,12,3],[58,23,5],[71,19,2],[26,28,2],[44,27,2]]) oval(x,y,r,r*.79,'#fff4c7');
  g.restore();
}
export default {
  id: 'sporeway', title: 'Sporeway', order: 250, color: 0xff5731, room: true, hideWallOutline: true,
  icon(g, w, h){grove(g,w,h);scout(g,w,h)},
  preview:{
    back:grove,
    build(parent,{r,depth}){
      const stage=new Group();parent.add(stage);
      const mat=new MeshBasicMaterial({map:canvasTex(192,192,scout),transparent:true});
      const geo=new PlaneGeometry(r*.87,r*.87);
      const friends=[0,1].map(i=>{
        const m=new Mesh(geo,mat);stage.add(m);m.position.z=depth*(.39+i*.22);return m;
      });
      const mote=new Mesh(new PlaneGeometry(.32*r,.32*r),new MeshBasicMaterial({
        transparent:true,map:canvasTex(96,96,g=>{
          g.strokeStyle='#fff9d9';g.lineWidth=2;
          for(let i=0;i<19;i++){g.beginPath();g.moveTo(48,88);g.quadraticCurveTo(50,54,48,38);g.lineTo(48+35*Math.sin(i),33+25*Math.cos(i));g.stroke()}
        })}));
      stage.add(mote);
      return {update(dt,t){
        friends[0].position.set(-r*.39,-r*.18+.026*r*Math.sin(t*6),depth*.38);
        friends[1].position.set(r*(.28+.21*Math.sin(t*1.75)),r*(-.17+.095*Math.abs(Math.sin(t*7))),depth*.65);
        mote.position.set(.44*r*Math.cos(t),r*(.4+.1*Math.sin(t*2)),depth*.74);
        mote.rotation.z=.38*Math.sin(t*2);
      }};
    },
  },
  load: () => import('./game.js'),
};
