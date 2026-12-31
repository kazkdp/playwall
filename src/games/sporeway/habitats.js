import { TAU,random } from './craft.js';
import { V } from './layout.js';
import { BARK,BLADE,DEW } from './acorn-village.js';

// Bluebell Hollow. Large flowers use a tilted local frame so a child
// sees the stamens inside a bell and a taller player sees its ridges.
export const COROLLA=31,POLLEN=32,FIREFLY=33;
const {sin,cos,PI,abs}=Math;
const spring=0x5bb38a,stem=0x409873;
function leaf(g,p,a,w,h,len,near){
  g.tag=BLADE;
  g.grid(near?4:2,near?8:5,(u,t)=>{
    const side=(2*u-1)*w*sin(PI*t)**.71;
    const run=len*t**1.79,angle=a+.48*t;
    g.vertex(p.x+run*sin(a)+side*cos(angle),p.y+h*t+.49*len*sin(t*PI)-abs(side)*.6,
      p.z+run*cos(a)-side*sin(angle),u===.5?0x9ed76e:near?0x3aac8a:0x318e84,.33+.68*t);
  },false);
}
function flower(g,p,r,roll,tilt,hue,near){
  const axis=V(sin(roll)*cos(tilt),-cos(roll)*cos(tilt),sin(tilt));
  const right=V(cos(roll),sin(roll),0),front=V().crossVectors(axis,right);
  const at=(a,w,t)=>p.clone().addScaledVector(axis,r*t)
    .addScaledVector(right,r*w*cos(a)).addScaledVector(front,r*w*sin(a));
  // Six fused lobes curl back on themselves. Ease the seams inwards
  // towards the throat and lighten the margins and the raised veins.
  const rows=near?[[0,.08],[.082,.424],[.29,.609],[.74,.646],[1.18,.623],
    [1.39,.693],[1.54,.79],[1.57,.927],[1.51,1.045],[1.39,1.087]]:
    [[0,.09],[.28,.58],[1.03,.63],[1.46,.75],[1.51,1.02]];
  g.tag=COROLLA;
  g.grid(near?36:18,rows.length-1,(u,v,i,j)=>{
    const a=u*TAU+.12*v,lobe=.5+.5*cos(a*6-.41*v),flute=lobe**.6;
    const [t,w]=rows[j],tip=v**2.6;
    const d=at(a,w*(.92+.09*flute)+tip*(flute-.62)*.375,
      t+tip*(.34*flute-.14)+.038*v*cos(2*a));
    const tone=v<.21?0x39358e:v<.58?hue:v<.8?0x948afe:v<.98?0xb1ceff:0xe0faff;
    // The fractional tag is petal travel in metres. Keep the throat
    // anchored, and taper travel before the rolled edge turns back in.
    g.tag=COROLLA+(near?r*.23*v*v*(1.36-.69*v):0);
    g.vertex(d.x,d.y,d.z,tone,(.46+.59*flute+.18*lobe**10)*(.71+.49*v));
  });
  for(let j=0;j<(near?6:3);j++){
    const a=j*TAU/(near?6:3),t=1.49+.18*sin(a*2+.31),q=at(a,.29,t);
    g.tag=POLLEN;
    if(near)g.cord([at(a,.13,.3),at(a,.2,1.07),q],.021*r,0xffdaa3,4);
    g.bean(q.x,q.y,q.z,r*.061,r*.159,r*.067,0xffaf34,near?6:4,near?3:2);
  }
  if(!near)return;
  g.tag=BLADE;
  for(let j=0;j<6;j++){
    g.grid(2,3,(u,v)=>{
      const q=at(j*PI/3+(u-.5)*.76*sin(v*PI),.039+.61*sin(v*1.61),-.05+.48*v);
      g.vertex(q.x,q.y,q.z,u===.5?spring:stem);
    },false);
  }
  const q=at(1.39,.97,1.62);
  g.tag=DEW;g.bean(q.x,q.y,q.z,r*.044,r*.076,r*.046,0xaceaff,7,4);
}

// Each spray has a bent spine with individual branch attachments.
// The greenbuds stay at the top, older open flowers hang lower down.
function spray(g,p,h,r,bow,near,seed){
  const at=t=>V(p.x+bow*t*(1.46*t-.46),p.y+h*t+.078*h*sin(t*PI),p.z+.117*h*t*t);
  const path=[],radii=[];
  for(let i=0;i<=12;i++){path.push(at(i/12));radii.push(r*(.215-.156*i/12))}
  g.tag=BLADE;g.cord(path,radii,stem,near?9:5);
  for(let j=0;j<(near?4:3);j++){
    const size=r*(1-j*.13),s=(j%2?-1:1)*Math.sign(bow);
    const a=at(.76+.065*j),end=a.clone().add(V(s*size*(1.28+.18*cos(seed+j)),
      size*(.21+.07*j),size*(.73+.59*sin(seed+2.4*j))));
    const b=a.clone().lerp(end,.67);b.y+=.49*size;
    g.tag=BLADE;g.cord([a,b,end],[size*.094,size*.066,size*.047],spring,6);
    flower(g,end,size,.29*s+.19*sin(seed+j),.38+.21*cos(seed+2*j),j%2?0x6651da:0x465fea,near);
  }
  for(let j=0;j<3;j++){
    const a=at(.94+j*.03),b=a.clone().add(V(r*(j-1)*.63,r*(.27-j*.071),r*.24));
    g.tag=BLADE;g.cord([a,b],.032*r,spring,4);
    g.tag=COROLLA;g.bean(b.x,b.y,b.z,r*.127,r*.21,r*.138,j?0x7f7ee0:0x94c4f7,6,4);
  }
  for(let j=0;j<7;j++)leaf(g,p,seed+j*2.4,r*.51,r*(1.6+.76*cos(j)),r*1.74,near);
}

export function groveFlowers(g,home,x){
  if(home){
    spray(g,V(-1.07,-.3,-.859),1.82,.216,.479,true,2.5);
    spray(g,V(x+.64,-.3,-1.18),1.73,.176,-.28,true,5.7);
  }else{
    spray(g,V(x+.32,-.3,-1.09),1.91,.239,-.598,true,5.5);
    spray(g,V(-1.17,-.3,-1.04),1.68,.196,.49,true,3.1);
  }
  // A carpet of smaller bells carries the colour down to the landing.
  for(const side of [-1,1]){
    const sx=side<0?-.78:x+.34;
    spray(g,V(sx,-.29,-.266),.64,.075,side*.081,false,side*4.7);
    spray(g,V(side*1.86,-.36,-2.49),2.22,.22,-side*.53,false,side*2.5);
  }
}
export function highCanopy(g,home){
  const rand=random(home?379:421);
  for(const side of [-1,1]){
    // Curved trunks and trailing willow fronds make a dark frame for
    // the moon. Leave a wide view down the stream between them.
    for(let j=0;j<4;j++){
      const x=side*(1.23+j*.68),z=-2.52-rand()*3.9;
      g.tag=BARK;
      g.cord([V(x,-.66,z),V(x*.91,.66,z),V(x*1.07,1.5,z-.2),V(x*.77,2.32,z),V(x*.16,3.3,z-.29)],
        [.45,.236,.16,.133,.051],0x515275,8);
      for(let k=0;k<4;k++){
        const px=x*(.66+rand()*.45),py=2.26+rand()*.72;
        g.tag=BLADE;g.bean(px,py,z,.836,.51,.74,0x285771,8,4,.17);
        const d=rand()+.55;
        for(let i=0;i<8;i++)g.leaf(px+.077*sin(i),py-d*i/9,z+.31,i*2.4,.093,.06,-.301,0x47a68b);
      }
    }
  }
}
export function smallLights(g,home){
  const rand=random(home?89:19);
  // Each firefly is a warm core with an opaque, six-point glint.
  for(let j=0;j<68;j++){
    const x=rand()*3.1-1.55,y=rand()**2*1.29-.098,z=-.29-rand()*2.19;
    if(abs(x-.31)<.49&&y<.33&&z>-.99)continue;
    const r=.003+.006*rand();
    g.tag=FIREFLY+j/100;
    g.bean(x,y,z,r,r,r,j%4?0xffec7a:0x8bffff,4,2);
    g.grid(12,1,(u,t,i)=>{
      const d=t*r*(i%2?.34:2.4);
      g.vertex(x+d*cos(u*TAU),y+d*sin(u*TAU),z,j%4?0xffda62:0x74faff);
    });
  }
}
export function lowFlowers(g,l,w){
  const floor=l.floor-l.y,depth=Math.min(.19,l.sill*.92);
  const rand=random(685);
  for(const sign of [-1,1]){
    for(let j=0;j<3;j++){
      const x=sign*w*(.435+.174*j),y=floor+(-.27-floor)*(.58-.19*j);
      const first=g.pos.length;
      spray(g,V(x,y,.066),Math.min(-.244-y,.219+.083*rand()),.041,-sign*.067,false,j+2);
      for(let i=first;i<g.pos.length;i+=3){
        g.pos[i+1]=Math.max(floor,Math.min(-.191,g.pos[i+1]));
        g.pos[i+2]=depth*(.67+.319*Math.tanh((g.pos[i+2]-.048)*24));
      }
    }
  }
}
