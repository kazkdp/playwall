import { Mesh, LatheGeometry, Group, Shape, ShapeGeometry, Vector2, Color, Float32BufferAttribute } from 'three';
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
  preview:{
    back(g,w,h){
      sky(g,w,h,'#59baf5','#fff7cf');
      g.save();
      g.scale(w,h);
      g.fillStyle='#aaca61';
      g.fillRect(0,.36,1,.64);
      for(let i=0;i<13;i++){
        g.fillStyle=i%2?'#538441':'#7ba649';
        g.beginPath();
        g.arc(i/12,.35,.075+.02*Math.sin(7*i),0,2*Math.PI);
        g.fill();
      }
      const strip=(y,a,b,dy,color)=>{
        g.fillStyle=color;
        g.beginPath();
        g.moveTo(.5-a,y);g.lineTo(.5+a,y);
        g.lineTo(.5+b,y+dy);g.lineTo(.5-b,y+dy);
        g.fill();
      };
      strip(.37,.18,.62,.67,'#958976');
      strip(.38,.145,.54,.64,'#e8dec8');
      for(let i=0;i<9;i++){
        const t=i/9, a=.14+.37*t*t;
        strip(.46+.53*t*t,a,a+.01,.008+.026*t,'#b3a794');
      }
      for(const sign of [-1,1]){
        g.strokeStyle='#65727b';g.lineWidth=.018;
        g.beginPath();
        g.moveTo(.5+sign*.2,.37);g.lineTo(.5+sign*.2,.28);
        g.lineTo(.5+sign*.57,.62);g.stroke();
      }
      g.fillStyle='#bc844e';g.fillRect(0,.84,1,.16);
      g.fillStyle='#edbd89';g.fillRect(0,.84,1,.034);
      g.restore();
    },
    build(group,{r,depth}){
      const burst=new Shape(), row=new Group();
      for(let i=0;i<40;i++){
        const a=i*Math.PI/20,l=i%2?.27*r:.72*r;
        burst.lineTo(Math.cos(a)*l,Math.sin(a)*l*.53);
      }
      const splash=new Mesh(new ShapeGeometry(burst),toy(0xff0570,.21));
      splash.position.set(0,-.28*r,depth*.38);group.add(splash,row);
      // One lathe per paint bottle, with white paper and cap rings.
      const rings=[[0,-.23],[.102,-.23],[.117,-.21],[.117,-.15],
        [.117,-.15,1],[.117,.045,1],[.117,.045],[.117,.12],[.109,.15],
        [.054,.21],[.054,.269],[.063,.269,1],[.063,.323,1],[0,.323,1]];
      const profile=rings.map(([x,y])=>new Vector2(x*r,y*r));
      const cream=new Color(0xfffae9), mat=toy(0xffffff,.25);
      mat.vertexColors=true;
      for(let i=-1;i<2;i++){
        const geometry=new LatheGeometry(profile,16), rgb=[], dye=new Color(hues[1+i]);
        for(let j=0;j<=16;j++)for(const ring of rings)rgb.push(...(ring[2]?cream:dye).toArray());
        geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
        const b=new Mesh(geometry,mat);
        b.position.set(i*.29*r,0,0);b.rotation.z=-i*.27;row.add(b);
      }
      row.position.z=depth*.56;
      return {update(dt,t){
        const y=Math.abs(Math.sin(2*t));
        row.position.y=(y*.41-.085)*r;splash.scale.setScalar(1.18-.62*y);
      }};
    },
  },
  load: () => import('./game.js'),
};
