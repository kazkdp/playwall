// Lantern Grove. All measurements are in metres relative to the original
// sill height. +X is the lane side, +Z points into the room on each bank.
import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';

const {sin,cos,PI,abs}=Math;
export const STEM=1,GILLS=2,CAP=3,FLECK=4,ARCH=5,LIGHT=6,REMOTE=7;
const reds=[0x8a2022,0xd73519,0xf35622,0xff9343];
const ochre=[0x9b3f23,0xe37315,0xffa321,0xffd059];
const rose=[0x702542,0xa42a45,0xd94e53,0xff9465];

// Revolve one profile. Ripples run continuously through the fluted
// underside, downturned lip, skin and small raised, ivory scales.
function canopy(g,x,y,z,r,h,palette,seed,near){
  const rand=random(seed),phase=rand()*TAU;
  const home=seed===73;
  const tilt=home?.028:near?.091:(rand()-.5)*.34;
  function point(a,t,v){
    const split=home?.052*t**7*Math.max(0,cos(9*a+.24))**14:0;
    const w=r*t*(1+.041*sin(3*a+phase)+.015*cos(7*a-1)+.011*cos(11*a+phase)-split);
    const roll=r*t*(tilt*sin(a)-.064*cos(a)+t*(.031*cos(4*a+phase)+.022*sin(6*a)));
    return V(x+w*sin(a)+.12*r*v,y+h*v+roll,z+.91*w*cos(a)-.052*r*v);
  }
  const n=near?80:z< -6?12:22;
  g.tag=near?GILLS:REMOTE;
  g.grid(near?160:n,near?5:2,(u,v,i)=>{
    const d=sin(PI*v),ridge=home?i%2:near?.5-.5*cos(i*PI/2):0;
    const a=u*TAU+.04*d;
    const p=point(a,.16+.84*v,-.25*(1-v)**2-.034*d-(home?.115:.074)*d*ridge);
    g.vertex(p.x,p.y,p.z,home?0xc98751:near?0xffc27d:0xffaf75,(.42+.6*v)*(home?.31+.92*ridge*d+.37*v*v:.55+.5*ridge*d+.32*v*v));
  });
  // The skin has half as many spokes. Seat the odd gill tips on
  // the straight edge between two consecutive skin vertices.
  if(near){
    const start=g.pos.length-6*n;
    for(let i=0;i<n;i++)for(let k=0;k<3;k++)
      g.pos[start+6*i+3+k]=.5*(g.pos[start+6*i+k]+g.pos[start+6*((i+1)%n)+k]);
  }
  const [edge,mid,tip,crown]=palette;
  const profile=near?[[1,0,0xffdc93],[1.014,.02,0xffcb71],[1.02,.063,edge],[1.011,.126,edge],
    [.976,.19,mid],[.919,.29,mid],[.83,.46,mid],[.727,.627,tip],[.592,.788,tip],
    [.433,.895,tip],[.281,.963,crown],[.135,.992,crown],[0,1,crown]]:
    [[1,0,0xffd687],[1.02,.11,edge],[.89,.39,mid],[.62,.76,tip],[.29,.955,crown],[0,1,crown]];
  g.tag=near?CAP:REMOTE;
  g.grid(n,profile.length-1,(u,v,i,j)=>{
    const [t,height,col]=profile[j],p=point(u*TAU,t,height);
    g.vertex(p.x,p.y,p.z,col,.89+.12*v+.071*sin(11*u*TAU+phase)*t);
  });
  if(!near&&z< -3.6)return;
  g.tag=near?FLECK:REMOTE;
  for(const [radius,count] of (near?[[.94,17],[.824,12],[.661,11],[.45,6],[.21,3]]:[[.79,9],[.51,6]])){
    for(let i=0;i<count;i++){
      const az=TAU*(i+.6*rand())/count+radius*7;
      const at=radius+.056*(rand()-.5),size=(.025+rand()*.054)*(radius>.9?.55:1);
      g.grid(home?7:near?9:6,home?2:near?3:1,(u,v)=>{
        const a=TAU*u,k=size*v*(1+.16*sin(a*3+az));
        const q=at+.7*k*cos(a),theta=az+k*sin(a)/at;
        let j=1;
        while(q<profile[j][0])j++;
        const [t0,h0]=profile[j-1],[t1,h1]=profile[j];
        const p=point(theta,q,h0+(h1-h0)*(q-t0)/(t1-t0));
        p.y+=r*((near?.013:.033)*(1-v*v)-.002*v);
        g.vertex(p.x,p.y,p.z,0xffe7b0,1.1-.39*v**4);
      });
    }
  }
}

// The arrival stem is an open shell. The exact vertices on the inner
// edge of the cut continue into the tunnel. The last footstep is at -.18.
export function wallPoint(x,y,a,extra=0){
  const t=ease((y-.25)/.523),root=1-ease((y+.095)/.58);
  const r=.246+.14*root+.045*ease((y-.58)/.21);
  const rib=(.005*cos(13*a-5*y)+.003*sin(24*a+y*7))*ease(abs(sin(a))/.65);
  return V(x+.062*t+(r+rib+extra)*sin(a),y,-.442-.406*t+(r+rib+extra)*cos(a));
}
export function hollowStem(g,x){
  const rows=[[-.56,0],[-.29,0],[-.13,0],[-.067,0],[-.048,.103],[0,.103],[.078,.103]];
  for(let i=1;i<=14;i++){
    const a=i*PI/28;
    rows.push([.078+.122*sin(a),.103*cos(a)]);
  }
  for(const y of [.238,.295,.365,.43,.499,.56,.62,.687,.72,.795])rows.push([y,0]);
  function surface(y,u,gap){
    const r=.246+.14*(1-ease((y+.095)/.58))+.045*ease((y-.58)/.21);
    const cut=Math.asin(gap/r),a=cut+u*(TAU-2*cut);
    return wallPoint(x,y,a);
  }
  g.tag=STEM;
  g.grid(48,rows.length-1,(u,v,i,j)=>{
    const [y,gap]=rows[j],p=surface(y,u,gap);
    const heat=1-ease((Math.hypot(p.x-x,p.y-.083,p.z+.097)-.1)/.145);
    const k=(.86+.087*cos(15*TAU*u-y*2))*(.54+.46*ease((y+.251)/.36))*(1-.36*ease((y-.44)/.29));
    g.vertex(p.x,p.y,p.z,heat>.43?0xffb457:0xffe3af,k+.35*heat);
  },false);
  // Horseshoe cross-section, each ring slightly smaller and deeper.
  const arch=rows.slice(4,21);
  const points=arch.map(([y,w])=>surface(y,0,w));
  for(let i=arch.length-2;i>=0;i--)points.push(surface(arch[i][0],1,arch[i][1]));
  const tunnel=[[1,0,0xffb053],[1.021,-.047,0xffcc72],[.98,-.038,0xfda144],
    [.915,-.042,0x8b3e23],[.842,-.054,0x492032],[.82,-.091,0x7f3523],
    [.798,-.13,0xc45b24],[.77,-.188,0xfaa036],[.72,-.245,0xffcc66],[.33,-.3,0xffdf88],[0,-.31,0xfff4c8]];
  g.tag=ARCH;
  g.grid(points.length-1,tunnel.length-1,(u,v,i,j)=>{
    const a=points[i],[k,z,c]=tunnel[j];
    g.vertex(x+(a.x-x)*k,.056+(a.y-.056)*k,j===0?a.z:z,c);
  },false);
  // Extend the jambs below the step so views along the floor stay sealed.
  g.grid(1,tunnel.length-1,(u,v,i,j)=>{
    const [k,z,col]=tunnel[j];
    g.vertex(x+(u-.5)*.206*k,.056-.104*k,j?z:points[0].z,col,.58);
  },false);
}
export function sanctuary(g,x){
  hollowStem(g,x);
  canopy(g,x+.062,.841,-.862,.758,.431,[0xa64e23,0xd87033,0xe68840,0xffb458],73,true);
}

// The path on the other bank runs past the giant rather than through it.
export function sentinel(g,x){
  const z=-1.07;
  g.tag=STEM;
  g.lathe(x,0,z,[[-1.36,.558],[-.74,.46],[-.21,.396],[-.08,.342],[.14,.265],[.39,.176],[.6,.171],[.704,.233],[.823,.295]],
    0xffdba1,56,.035);
  canopy(g,x,.811,z,.863,.54,reds,122,true);
}

// A few warm pinholes in the middle distance. Lay the rim and glass
// directly on the curved stem, including the pitch of the stem itself.
function windowLight(g,surface,y,a,r){
  const pane=[[1,.003,0x6a2e21],[.86,.018,0x833f27],[.72,.014,0xfdb633],[0,.018,0xffffa1]];
  g.tag=LIGHT;
  g.grid(14,pane.length-1,(u,v,i,j)=>{
    const [k,d,col]=pane[j],p=surface(y+r*k*1.25*sin(u*TAU),a+r*k*cos(u*TAU),d);
    g.vertex(p.x,p.y,p.z,col);
  });
}

export function towers(g){
  const rand=random(911);
  // Keep a band of open sky between the front two silhouettes.
  function tower(x,z,h,w,seed,lit){
    const r=w*(.165+rand()*.097),bend=w*(rand()-.5)*.52;
    const radius=y=>r*(.66+.64*(1-ease((y+.24)/(h*.75)))+.37*ease((y-.68*h)/(.32*h)));
    const axis=y=>x+bend*ease((y+.32)/(h+.32));
    function surface(y,arc,d=0){
      const t=arc/radius(y),rho=radius(y)+d;
      return V(axis(y)+rho*sin(t),y,z+rho*cos(t));
    }
    const n=z< -6?8:16;
    g.tag=REMOTE;
    g.grid(n,z< -6?5:8,(u,v)=>{
      const y=-1.52+(h+1.52)*v,p=surface(y,u*TAU*radius(y));
      g.vertex(p.x,p.y,p.z,0xffddb0,(.41+.49*ease((y+.36)/.71))*(1-.36*v**5));
    });
    if(lit)windowLight(g,surface,h*.41,-Math.atan2(x,-z)*radius(h*.41),Math.min(.084,r*.34));
    canopy(g,axis(h),h,z,w,w*(.38+rand()*.43),[reds,ochre,rose][seed%3],seed,false);
  }
  const d=-1;
  tower(-d*.88,-2.28,.77,.674,1,true);
  tower(-d*1.98,-3.34,1.45,1.08,3,false);
  tower(d*.29,-4.07,1.78,1.12,2,true);
  tower(-d*.64,-4.91,.77,.59,3,false);
  // Farther tiers arch around both sides so leaning past the lip shows
  // the grove in parallax even from a grazing view.
  for(let row=0;row<3;row++){
    const count=7+row*2,depth=4.66+row*3.54;
    for(let j=0;j<count;j++){
      const a=((j+rand()*.52)/count-.5)*PI;
      const z=-depth*cos(a)-2.5,x=depth*sin(a);
      const w=(.81+rand()*.63)*(1+.28*row);
      const h=(.94+rand()*2.58)*(.98+.62*row);
      tower(x,z,h,w,j+row*5,row===0&&j%3===1);
    }
  }
}
