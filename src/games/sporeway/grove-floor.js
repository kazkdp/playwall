// Relief on the room side of Lantern Grove's stencil. The continuous
// dark earth behind the rocks meets the recessed bed at the glass.
import { Clay,TAU } from './craft.js';
import { ease,V } from './layout.js';
import { cushion } from './moss.js';
import { BARK,BLADE,ROOF } from './acorn-village.js';

export const MOSS=10,STONE=16;
const {sin,cos,abs,PI}=Math;

// The leaves share a single folded, heart-shaped profile at different
// scales. Let them overlap slightly at the base of the three leaflets.
function trefoil(g,p,r,angle,slope,tag){
  g.tag=tag;
  for(let i=0;i<3;i++){
    const a=angle+i*TAU/3;
    g.grid(6,7,(s,t)=>{
      const k=2*s-1;
      const length=r*t*(1-.18*Math.exp(-k*k*18));
      const span=r*.53*k*sin(t*PI)**.58;
      const x=length*cos(a)+span*sin(a),z=length*sin(a)-span*cos(a);
      const fold=r*(.16*sin(t*PI)+.13*abs(k)*sin(t*PI)+.064*i*t);
      const vein=1-.36*Math.exp(-(((t-.62+.22*abs(k))/.105)**2));
      const tint=.58+.51*t+.27*(k===0)+.12*abs(k);
      g.vertex(p.x+x,p.y+fold-slope*z,p.z+.86*z,
        [0x82bd38,0x56a031,0x99cb38][i],tint*(2-vein));
    },false);
  }
}

export function forebank(l,w,bed,rand,field=false){
  const g=new Clay(),floor=l.floor-l.y;
  const depth=Math.min(.192,.79*l.sill);
  const rim=x=>Math.max(floor+.092,bed(x,0)+.02);
  const height=(x,v)=>floor+v*(rim(x)-floor);
  const contour=x=>.74+.109*sin(14*x)+.061*cos(28*x+2);
  g.tag=STONE;
  g.grid(field?38:54,field?3:5,(u,t)=>{
    const x=(2*u-1)*w;
    g.vertex(x,height(x,t),.003+.018*contour(x)*sin(t*Math.PI),0xffffff,.19+.15*t);
  },false);

  // Rock and turf share an irregular outline. Store the distance below
  // the moss hem in green and occlusion in red for the stone shader.
  function crag(x,r,lo,hi,front,cover){
    const phase=rand()*TAU,tilt=rand()*.28-.14;
    const base=height(x,lo),h=height(x,hi)-base;
    const fluff=Math.min(.061,h*.21)*cover;
    const n=field?10:14;
    function point(a,t,extra){
      const s=sin(a),c=cos(a);
      const q=1+.092*cos(3*a+phase)+.06*sin(5*a+.31*phase);
      const profile=1-.23*ease(1-t*3.4)-.113*ease(4*t-3);
      const u=Math.sign(s)*abs(s)**.75,v=Math.sign(c)*abs(c)**.6;
      const px=x+(r*profile*q+extra)*u+tilt*r*(.5-t);
      const y=base+h*(t+tilt*u+.055*cos(a*3+phase)+.036*s*sin(t*6))
        +.55*(height(px,hi)-height(x,hi))*t;
      const z=.022+(front*profile*q+extra)*v;
      return V(px,y,z);
    }
    const toe=a=>.79+.093*sin(4*a+phase)-(field?.54:.34)*ease((cos(3*a+phase)-.33)/.67);
    g.tag=STONE;
    g.grid(n,cover?5:6,(u,v,i,j)=>{
      const t=[0,.08,.28,.76,.94,1,1][j],a=u*TAU;
      const pt=j===6?V(x,base+h,.019):point(a,t,0);
      const gap=cover?(toe(a)-t)*h:1;
      const k=(.61+.27*sin(2*a+phase)**2+.15*v)*(.27+.73*ease(t*3.1));
      g.vertex(pt.x,pt.y,pt.z,0xffffff,k);
      g.colors[g.colors.length-2]=gap;
    });
    if(!cover)return;
    g.tag=MOSS;
    g.grid(n,5,(u,v,i,j)=>{
      const a=u*TAU,low=toe(a),t=low+(1-low)*[0,.04,.57,1,1,1][j];
      const p=point(a,t,fluff*[-.23,.57,.74,.51,0,0][j]);
      const shrink=[0,0,0,0,.19,1][j];
      p.lerp(V(x,base+h,.016),shrink);
      p.y+=fluff*([.08,-.13,.18,.27,.99,1][j]+.11*sin(6*a-phase));
      g.vertex(p.x,p.y,p.z,0xffffff,[.17,.46,.79,1,1.14,1][j]);
    });
  }
  // Stagger the joints. The last course breaks up into smaller stones
  // against the floor, with more ground exposed between groups.
  const courses=field?[[0,.596],[1,.491],[2,.358]]:[[0,.47],[1,.355],[2,.408],[3,.214]];
  for(const [row,span] of courses){
    let left=-w-.13*rand();
    while(left<w){
      const width=span*(.68+.57*rand()),x=left+width*.5;
      const lo=[.42,.167,-.17,-.24][row],hi=[1,.72,.41,.16][row];
      if(field){
        // Tip the bedding across the bank and interrupt it with broad
        // shoulders and low, half-buried stones at the foot.
        const slope=.143*sin(x*5.2)+.072*cos(x*9.8);
        crag(x,width*.646,[.31,.026,-.21][row]+slope,
          [1,.653,.319][row]+slope*(row?.93:.39),(.094+.023*row)*contour(x),
          row===0||rand()>.41?.73+rand()*.48:0);
      }else crag(x,width*.608,lo,hi+(rand()-.5)*.166,(.059+row*.025)*contour(x),
        (row===0||rand()>.38)?.64+.49*rand():0);
      left+=width;
    }
  }
  // Sweeping roots bridge the courses. Twig forks turn into fissures.
  function root(x,side){
    const at=(dx,t,z)=>V(x+side*dx,height(x+side*dx,t),z);
    const path=[at(-.128,1,.016),at(-.036,.87,.084),at(-.063,.64,.107),at(.037,.494,.119),
      at(.079,.32,.121),at(.22,.218,.148),at(.271,.06,.112)];
    g.tag=BARK;
    g.cord(path,[.072,.064,.049,.042,.034,.018,.003],0x88532a,8);
    g.cord([path[2],at(-.21,.52,.121),at(-.242,.34,.113),at(-.38,.26,.077)],
      [.035,.024,.019,.002],0x874620,6);
    g.cord([path[4],at(.05,.195,.145),at(-.059,.085,.08)],[.022,.014,.002],0x77402a,5);
    // A fan of amber bracket fungi growing from the bark.
    for(let j=0;j<3;j++){
      const p=path[j+1],r=.064-.012*j;
      g.tag=ROOF;
      g.lathe(p.x+side*.024,p.y,p.z+.032,[[-.032,0,0,0xe28b44],[-.006,r,.72*r,0xffc069],
        [.005,r,.72*r,0xefa239],[.016,r*.64,.52*r],[.019,0]],0x9d4017,9,.11);
    }
  }
  if(field){
    // Skirts connect to the same soil rim as the stones. Deep scallops
    // expose patches of granite and occasionally trail down to the roots.
    for(let j=0;j<5;j++){
      const x=w*(j*.4-.8),r=w*(.186+.077*rand()),phase=rand()*TAU;
      g.tag=MOSS;
      g.grid(13,5,(u,t,i,k)=>{
        const a=x+(2*u-1)*r,h=rim(a);
        const drop=(.056+.176*(.5+.5*cos(10*u+phase))**3+.024*sin(18*u+phase))*sin(Math.PI*u);
        const y=h+.034*sin(Math.PI*u)+.017*sin(8*u+phase);
        g.vertex(a,y-[.04,0,.012,.68*drop,drop,drop*.89][k],
          [.002,.061,.109,.117,.108,.053][k]*(.87+.16*sin(u*9)),
          0xffffff,[.66,1.07,.96,.85,.49,.19][k]);
      },false);
    }
  }else{
    root(-w*.55,1);
    root(w*.61,-1);
    for(let j=0;j<17;j++){
      const x=w*(j/8-1),y=rim(x);
      g.tag=MOSS;
      cushion(g,x,y,.029,w*.119,.041+.046*rand(),.072,rand()*TAU,8);
      if(j%4===1){
        const tip=V(x+.035,y+.097,.107);
        g.tag=BLADE;
        g.cord([V(x,y-.05,.042),V(x+.008,y+.058,.076),tip],[.006,.004,.003],0x749332,5);
        trefoil(g,tip,.079,j,.53,BLADE);
      }
    }
  }
  // Soften the toe into the physical floor. Short furniture surveys
  // compress only depth. No stone ever projects into the loose timber.
  for(let i=0;i<g.pos.length;i+=3){
    const x=g.pos[i],y=g.pos[i+1]=Math.max(floor,Math.min(g.pos[i+1],-.205));
    // Round the outer stones back into the jamb. Squashing the rear
    // faces onto Z=0 would put them on top of the recessed earth.
    const edge=ease((w-abs(x))/.181);
    if(abs(x)>w-.142)g.pos[i]=Math.sign(x)*(w-.142+.143*Math.tanh((abs(x)-w+.142)/.143));
    g.pos[i+2]=.001+depth*(.21+.79*edge)*(.475+.47*Math.tanh((g.pos[i+2]-.065)*13));
    const contact=.24+.76*ease((y-floor)/.135);
    g.colors[i]*=contact;
    if(g.parts[i/3]!==STONE){
      g.colors[i+1]*=contact;
      g.colors[i+2]*=contact;
    }
  }
  return g;
}
