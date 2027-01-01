import { CatmullRomCurve3 } from 'three';
import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { cushion } from './moss.js';
import { PETAL,STALK,BLADE,EARTH,MEAD,SPRIG,MOSS,BULB,HALL,DOOR,DECK,SNAIL,SHELL,SHINE,DRIFT,ROOT,CAP,
  STAMEN,PEBBLE,DRIP,MIST } from './hollow-light.js';

const {sin,cos,PI,abs,min,max,sqrt,exp,tanh}=Math;
const fract=x=>x-Math.floor(x);
// Raw numbers for the shader, not a colour.
function raw(g,x,y,z,a,b,c){g.pos.push(x,y,z);g.colors.push(a,b,c);g.parts.push(g.tag)}
const curve=(points,n)=>new CatmullRomCurve3(points).getPoints(n);
const along=(list,t)=>{const s=t*(list.length-1),k=min(list.length-2,Math.floor(s));return list[k]+(list[k+1]-list[k])*(s-k)};
function stalk(g,points,radii,sides,steps,tag=STALK,col=0xffffff){
  g.tag=tag;
  const path=curve(points,steps);
  g.cord(path,path.map((_,i)=>along(radii,i/steps)),col,sides);
  return path;
}

// ------------------------------------------------------------- one bluebell
// Six long petals grown together, each rolling back on itself at the tip.
// `size` is the radius, `long` how many of those the bell is deep. Near ones
// get more rows, far ones keep the same outline.
export function bell(g,p,axis,size,{code=.5,long=2.5,lod=0,turn=0,still=false,door=false,curl=1,flare=.40}={}){
  const a=axis.clone().normalize(),e=V(abs(a.y)>.9?1:0,abs(a.y)>.9?0:1,0).cross(a).normalize(),f=V().crossVectors(a,e);
  const cols=[5,3,2][lod],rows=[13,7,6][lod],body=.66,L=long*size;
  for(let i=0;i<6;i++){
    const at=turn+i*TAU/6,outer=i%2?1:.94;
    g.grid(cols,rows,(u,v)=>{
      const t=lod===2?[0,.16,.45,.68,.80,.91,1][Math.round(v*rows)]:v,s=2*u-1;
      const q=min(1,t/body),w=max(0,(t-body)/(1-body)),turnBack=w*3.9*curl,c=size*flare*(1-.30*w);
      let r=size*(.10+.84*(1-exp(-q*4.6))+.05*q**4)*outer,h=L*.80*q;
      r+=c*(1-cos(turnBack));h+=c*sin(turnBack);
      const half=w?size*.63*max(0,1-w**2.1)**.8+.002*size:min(r*.64,size*.63);
      const b=s*half/max(r,size*.3),R=r-(w?size*.10*s*s*w:0)+size*.030*(1-s*s)*(1-w);
      const x=R*sin(at+b),z=R*cos(at+b);
      // How far it hangs is the swing, in the fraction of the tag.
      g.tag=PETAL+(still?0:min(.48,max(0,h)));
      raw(g,p.x+a.x*h+e.x*x+f.x*z,p.y+a.y*h+e.y*x+f.y*z,p.z+a.z*h+e.z*x+f.z*z,i+u*.998,t,code);
    },false);
  }
  if(lod)return;
  for(let i=0;i<6;i++){
    const b=turn+(i+.5)*TAU/6,wide=door?2.05:1,out=(r,h)=>p.clone().addScaledVector(a,h*L).addScaledVector(e,wide*r*size*sin(b)).addScaledVector(f,wide*r*size*cos(b));
    // In the doorway only the upper ones are left, clear of every cap.
    if(door&&out(.35,.84).y<p.y+a.y*.84*L+.02)continue;
    g.tag=STAMEN+(still?0:min(.45,L*.7));
    const from=g.colors.length;
    g.cord([out(.06,.05),out(.24,.5),out(.34,.80)],size*.022,0xffe6c8,4);
    const q=out(.35,.84);g.bean(q.x,q.y,q.z,size*.060,size*.13,size*.060,0xfff0c0,5,3);
    for(let c=from;c<g.colors.length;c+=3)g.colors[c+2]=code;
  }
}
// A stem that bows under its bells. They hang from the outer part, big and
// open first, smaller and tighter towards the tip, which is still in bud.
export function spire(g,points,r,{bells=6,size=.2,from=.45,lod=0,lamp=0,seed=.5,sides=[11,8,5][lod],steps=[34,20,12][lod]}={}){
  const path=stalk(g,points,[r*1.25,r,r*.80,r*.55,r*.28],sides,steps),out=V(),last=V();
  for(let i=0;i<bells;i++){
    const t=from+(1-from)*(i/(bells-.35)),k=min(steps-1,Math.floor(t*steps)),p=path[k].clone().lerp(path[k+1],t*steps-k);
    out.subVectors(path[k+1],path[k]).normalize();
    const s=size*(1-.52*(i/bells)**1.3),side=(i%2?1:-1),hue=fract(seed*.7+i*.137)*.94+.03;
    const reach=V(out.z*side*.8+out.x*.35,.34,(-out.x*side)*.62+.30).normalize().multiplyScalar(s*1.15);
    const q=p.clone().add(reach);
    stalk(g,[p,p.clone().addScaledVector(reach,.55).add(V(0,s*.42,0)),q.clone().add(V(0,s*.08,0)),q.clone().add(V(reach.x*.04,-s*.06,0))],[r*.42,r*.30,s*.10,s*.13],lod>1?3:lod?4:6,lod>1?2:lod?4:8);
    last.set(reach.x*.55,-s*1.5,reach.z*.5+.12*s);
    bell(g,q,last,s,{code:(lamp&&i<bells-1?lamp+i:0)+hue,lod,turn:seed*9+i,long:2.45+.2*sin(i*3)});
  }
  // Tight green buds at the very tip.
  const tip=path[steps];
  for(let i=0;i<(lod>1?1:3);i++){
    const b=path[steps-Math.round(i*steps*.04)],a=i*2.2+seed*6;
    g.tag=STALK;g.bean(b.x+size*.22*sin(a),b.y-size*.18,b.z+size*.2*cos(a),size*.13,size*.25,size*.13,0xffffff,lod?5:7,lod?3:5);
  }
  return tip;
}
// A long channelled leaf along a path. Raw: across, root to tip, which one.
export function strap(g,points,width,seed,lod=0){
  const steps=[22,12,7][lod],cols=[6,4,2][lod],path=curve(points,steps),d=V(),side=V(),up=V();
  g.tag=BLADE;
  g.grid(cols,steps,(u,t,i,j)=>{
    if(!i){
      d.subVectors(path[min(j+1,steps)],path[max(0,j-1)]).normalize();
      side.crossVectors(d,V(.25*sin(seed*20),.3,1)).normalize();up.crossVectors(side,d).normalize();
    }
    const s=2*u-1,w=width*sin(PI*min(1,.16+.84*t)**1.15)**.62*(1-.10*t),p=path[j];
    const fold=-.42*w*s*s+.05*w*sin(t*17+seed*30)*abs(s)**3;
    raw(g,p.x+side.x*w*s-up.x*fold,p.y+side.y*w*s-up.y*fold,p.z+side.z*w*s-up.z*fold,u,t,fract(seed));
  },false);
}

// ----------------------------------------------------------- the lie of the land
export const TURF=-.100;
// A level shelf under the trees, then the ground falls into the hollow and
// climbs again towards the moon. The snail needs its shelf perfectly flat.
export function land(X,z){
  const d=max(0,-z),wide=abs(X);
  const fall=ease((d-1.62)/2.5),rise=ease((d-4.6)/9);
  const roll=.16*sin(X*.75+d*.5)+.09*sin(X*1.7-d*1.1)+.05*sin(X*3.1+d*2.3);
  return TURF-1.02*fall+1.92*rise+roll*ease((d-1.5)/1.8)*(1+1.2*rise)
    +.30*ease((wide-1.15)/1.5)*ease(d/1.2)+(.55+.9*rise)*ease((wide-1.6-d*.34)/3.2)*ease((d-.8)/2);
}
export function meadow(g,home,x){
  g.tag=MEAD;
  g.grid(54,40,(u,v)=>{
    const d=14.2*v**1.9,X=(2*u-1)*(2.7+d*1.05),z=-d;
    const nearHome=Math.hypot(X-x,z+(home?.46:.95));
    raw(g,X,land(X,z),z-.001,1,.42+.58*ease((nearHome-.20)/.40),0);
  },false);
}
// One small bluebell. Its colours are final, its tag says how much it sways.
const shades=[[0x2a25c4,0x5a62ff],[0x3a1fb8,0x7f68ff],[0x2436d8,0x5f8cff],[0x4a22b0,0x9a7cff]];
function sprig(g,x,y,z,h,a,lod,seed){
  const shade=shades[Math.floor(fract(seed*7.7)*4)],bow=h*(.20+.16*fract(seed*3.1)),dx=sin(a),dz=cos(a);
  const at=t=>V(x+dx*bow*(.12*t+.88*t**3),y+h*(t-.20*t**5),z+dz*bow*(.12*t+.88*t**3));
  const r=h*.011,n=[5,3,1][lod],thick=lod===2?r*1.7:r;
  const sway=t=>g.tag=SPRIG+.48*t;
  const stem=lod===0?0x35784a:0x2b6550;
  g.grid(3,n,(u,t)=>{const p=at(t);sway(t);g.vertex(p.x+thick*sin(u*TAU)*(1-.5*t),p.y,p.z+thick*cos(u*TAU)*(1-.5*t),stem)});
  const bells=lod===0?5+Math.floor(fract(seed*5)*3):lod===1?4:3;
  for(let i=0;i<bells;i++){
    const t=.46+.54*(i+.4)/bells,p=at(t),side=i%2?1:-1,s=h*(lod===2?.085:.060)*(1-.45*i/bells);
    const ox=dx*.75+dz*side*.7,oz=dz*.75-dx*side*.7,X=p.x+ox*s*1.15,Z=p.z+oz*s*1.15,Y=p.y+s*.25;
    const rows=lod===0?[[0,.12],[-.55,.62],[-1.55,.68],[-2.0,1.20]]:lod===1?[[0,.18],[-.8,.70],[-2.0,1.12]]:[[.1,.25],[-1.9,1.05]];
    g.grid(lod<2?4:3,rows.length-1,(u,v,c,j)=>{
      const [k,w]=rows[j],b=u*TAU+i;sway(t);
      g.vertex(X+s*(w*sin(b)+ox*.30*-k),Y+s*k,Z+s*(w*cos(b)+oz*.30*-k),j<1?0x2b2a86:j<rows.length-1?shade[0]:shade[1],.72+.34*v);
    });
  }
  if(lod>1)return;
  const leaves=lod?2:3;
  for(let i=0;i<leaves;i++){
    const b=a+i*TAU/leaves+seed*5,len=h*(.62+.25*fract(seed*9+i*.3)),w=h*.030,c=sin(b),s=cos(b);
    g.grid(lod?1:2,lod?2:3,(u,t)=>{
      const k=2*u-1,q=w*k*(1-t)**.5*1.1;sway(t*.55);
      g.vertex(x+c*len*.62*t*t+s*q,y+len*(.95*t-.42*t**3),z+s*len*.62*t*t-c*q,0x2c8a50,.40+.75*t);
    },false);
  }
}
// Fine grass between them, a fan of single blades.
function tuft(g,x,y,z,h,seed){
  for(let i=0;i<6;i++){
    const a=seed*9+i*2.4,len=h*(.6+.5*fract(seed*7+i*.37)),w=h*.022,c=sin(a),s=cos(a),base=g.parts.length,tint=.30+.25*fract(seed*5+i*.6);
    for(const [t,k] of [[0,-1],[0,1],[.55,-.8],[.55,.8],[1,0]]){
      g.tag=SPRIG+.40*t;
      g.vertex(x+c*(len*.55*t*t+.01*i*h)+s*w*k,y+len*(t-.30*t*t),z+s*(len*.55*t*t+.01*i*h)-c*w*k,0x3aa05c,tint+.55*t);
    }
    g.index.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
  }
}
// Thousands of flowers from the sill to the skyline. `free` leaves room for
// the path, the home, the snail and a clear line to the moon's reflection.
export function carpet(g,home,x,rand){
  const blocked=(X,z)=>{
    if(z>-1.72){
      if(abs(X-x+.09)<(home?.47:.50)&&z>(home?-.95:-1.50))return true;
      if(home){const q=Math.hypot((X+.34)/.60,(z+1.13)/.37);if(q<1.30&&q>.66)return true}
    }
    return false;
  };
  const list=[];
  const scatter=(count,d0,d1,power,h0,h1,lod)=>{
    for(let i=0;i<count;i++){
      const d=d0+(d1-d0)*((i+rand())/count)**power,X=(rand()*2-1)*(1.25+d*.98),z=-d;
      // They grow in drifts with mossy glades between.
      const drift=sin(X*1.9+z*1.3)+sin(X*.8-z*2.1+2)+.8*sin(X*4.1+z*3.3);
      if(blocked(X,z)||drift<-1.5+rand()*.8&&d<5)continue;
      list.push([X,z,(h0+(h1-h0)*rand())*(1+.15*drift*.4),lod]);
    }
  };
  scatter(120,.05,.85,1.0,.13,.28,0);
  scatter(170,.60,1.9,1.0,.19,.34,1);
  scatter(105,1.6,3.0,1.0,.24,.42,1);
  scatter(105,2.6,5.6,1.1,.36,.58,1);
  scatter(620,5.0,13.9,1.25,.52,.95,2);
  for(let i=0;i<420;i++){
    const d=.05+2.3*(i/420)**1.1,X=(rand()*2-1)*(1.15+d*.9);
    // Grass may grow right up to the leaf, but not through it.
    const close=Math.hypot(X-x,home?d-.462:d-1.0)<(home?.45:.30);
    if(abs(X-x+.11)<.33&&d<1.05||close||home&&d>.6&&blocked(X,-d))continue;
    tuft(g,X,land(X,-d)-.01,-d,.06+.12*rand()**1.5*(1+d*.4),rand());
  }
  // The slopes to either side, for anyone leaning in from an angle.
  for(let i=0;i<150;i++){
    const d=.5+4.5*(i/150),X=(i%2?1:-1)*(1.35+d*.9+rand()*2.6);
    list.push([X,-d,.42+.3*rand(),2]);
  }
  list.sort((a,b)=>b[1]-a[1]);
  for(const [X,z,h,lod] of list){
    const y=land(X,z);
    // Nothing that stands wholly in the mist is worth drawing.
    if(y+h<MIST-.02&&z<-2.6)continue;
    sprig(g,X,y-.015,z,h,rand()*TAU,lod,rand());
  }
}

// ------------------------------------------------- the giants of the hollow
// Real size, real distance. The tallest stand five metres over the valley.
export function giants(g,home,x,rand){
  const put=(X,z,h,reach,size,bells,lod,lamp=0)=>{
    const y=land(X,z)-.1,s=sign(reach),k=rand();
    spire(g,[V(X,y,z),V(X+reach*.03,y+h*.42,z+.02*h),V(X+reach*.20,y+h*.82,z+.05*h),V(X+reach*.60,y+h*1.0,z+.08*h),V(X+reach,y+h*.86,z+.10*h)],
      size*.20,{bells,size,lod,lamp,seed:k,from:.40});
    for(let i=0;i<(lod>1?2:3);i++){
      const a=s*(i%2?-1:1)*(.55+.5*i),len=h*(.50+.24*rand());
      strap(g,[V(X,y,z),V(X+a*len*.16,y+len*.55,z+.06),V(X+a*len*.46,y+len*.88,z+.16),V(X+a*len*.86,y+len*.70,z+.25)],size*.42,rand(),max(1,lod));
    }
  };
  const sign=Math.sign;
  // Young plants stand between the flowers of the turf and the giants.
  const young=home?[[-.93,-.34,.50,.17,.040,0],[-1.12,-.62,.72,.24,.052,2],[1.02,-.32,.46,-.12,.038,0],[1.14,-.72,.80,-.24,.056,3]]:
    [[-.86,-.30,.52,.18,.042,0],[-1.02,-.70,.78,.26,.056,2],[-.46,-.78,.50,-.16,.040,0],[.98,-.42,.56,-.14,.044,0]];
  for(const [X,z,h,reach,size,lamp] of young)put(X,z,h,reach,size,6,1,lamp);
  const near=home?[[-1.52,-2.05,1.62,.78,.135,6,0,1],[1.55,-2.35,2.05,-.80,.155,6,1,7],[-2.9,-3.9,2.9,1.35,.24,7,1,4]]:
    [[-1.48,-1.95,1.50,.62,.125,6,0,1],[1.95,-2.9,2.5,-1.05,.19,6,1,5],[-3.0,-4.1,3.1,1.25,.25,7,1,8]];
  for(const a of near)put(...a);
  const far=home?[[2.9,-5.0,3.6,-1.5,.31,7,1,3],[-.9,-6.0,2.3,.9,.20,6,2,6],[1.0,-7.0,3.0,-1.1,.26,6,2,9],[-5.2,-6.6,4.6,2.0,.40,7,2,2]]:
    [[3.2,-5.2,3.8,-1.6,.32,7,1,2],[.9,-6.3,2.6,-.9,.22,6,2,6],[-5.0,-6.9,4.5,1.9,.40,7,2,4],[-1.2,-8.2,2.4,.8,.21,6,2,9]];
  for(const a of far)put(...a);
  for(let i=0;i<12;i++){
    const s=i%2?1:-1,z=-8.4-i*.42,X=s*(1.6+.42*i+rand()*1.3);
    put(X,z,3.0+rand()*2.6,-s*(1.2+rand()),.27+.14*rand(),6,2,i%3?0:2+i%8);
  }
}

// ------------------------------------------------------------ the two homes
// The way out: a great bell has bowed right down to the path. Its mouth is
// the door, and the stalk runs back up to a plant taller than the window.
export function fallenBell(g,x){
  const p=V(x+.075,.235,-1.235),mouth=V(x,.098,-.72),axis=mouth.clone().sub(p),size=.168;
  bell(g,p,axis,size,{code:1.42,long:axis.length()/size/.80,turn:PI/6+.1,still:true,door:true,curl:.86,flare:.44});
  stalk(g,[p.clone().addScaledVector(axis,.03),p.clone().add(V(.03,.09,-.10)),V(x+.28,.62,-1.50),V(x+.62,1.05,-1.72),V(x+.86,.70,-1.86),V(x+.92,.15,-1.86),V(x+.90,-.35,-1.80)],
    [.030,.024,.026,.032,.038,.046,.055],9,34);
  // Its sisters still hang above the path.
  for(const [t,q,s,a,code] of [[0,V(x+.30,.98,-1.30),.125,V(-.25,-1,.30),4.3],[1,V(x+.02,1.16,-1.42),.105,V(-.4,-1,.25),6.7],[2,V(x+.60,.80,-1.38),.095,V(.25,-1,.35),2.15],[3,V(x-.24,1.22,-1.50),.080,V(-.5,-1,.2),0.55]]){
    const root=[V(x+.50,.98,-1.66),V(x+.40,1.12,-1.66),V(x+.78,.92,-1.78),V(x+.22,1.25,-1.62)][t];
    stalk(g,[root,root.clone().lerp(q,.55).add(V(0,.10,0)),q.clone().add(V(0,.018,0)),q.clone().add(V(0,-.012,0))],[.016,.011,.011,.015],6,10);
    bell(g,q,a,s,{code,turn:t*1.3,long:2.5});
  }
  stalk(g,[V(x+.62,1.05,-1.72),V(x+.40,1.17,-1.66),V(x+.16,1.27,-1.61),V(x-.08,1.24,-1.56),V(x-.22,1.10,-1.52)],[.026,.022,.016,.011,.006],7,18);
  for(const [points,w,s] of [
    [[V(x+.90,-.15,-1.78),V(x+.72,.45,-1.62),V(x+.44,.66,-1.36),V(x+.28,.42,-1.02),V(x+.33,.10,-.86)],.070,.21],
    [[V(x+.92,-.15,-1.78),V(x+1.02,.62,-1.66),V(x+1.20,.98,-1.46),V(x+1.38,.66,-1.20)],.080,.57],
    [[V(x+.86,-.15,-1.85),V(x+.42,.38,-1.95),V(x-.04,.60,-1.92),V(x-.40,.40,-1.80)],.066,.83]])strap(g,points,w,s);
}
// The way home: a bluebell's own bulb, half out of the ground, its papery
// coats lit from inside. All the great bells overhead grow from its neck.
const shape=[[-.52,.02],[-.505,.085],[-.46,.17],[-.38,.262],[-.27,.335],[-.14,.370],[-.012,.376],[.10,.366],[.20,.338],[.30,.288],[.40,.222],[.50,.158],[.60,.108],[.70,.078],[.80,.066]];
const girth=y=>{
  let i=0;while(i<shape.length-2&&shape[i+1][0]<y)i++;
  const [a,r0]=shape[i],[b,r1]=shape[i+1],t=min(1,max(0,(y-a)/(b-a)));
  const s0=i?(r1-shape[i-1][1])/(b-shape[i-1][0]):(r1-r0)/(b-a),s1=i<shape.length-2?(shape[i+2][1]-r0)/(shape[i+2][0]-a):(r1-r0)/(b-a),w=b-a;
  return (2*t**3-3*t*t+1)*r0+(t**3-2*t*t+t)*w*s0+(3*t*t-2*t**3)*r1+(t**3-t*t)*w*s1;
};
const ZC=-.462,TOP=.196;
// Half the width of the opening between the two coats.
const gap=y=>y<-.012||y>=TOP?0:.094*max(0,1-(max(0,y)/TOP)**2.3)**.70;
const arch=Array.from({length:15},(_,i)=>{const t=i/14;return -.012+(TOP+.012)*(1-(1-t)**1.6)});
export function bulbHome(g,x){
  g.tag=BULB;
  const rows=[-.52,-.505,-.46,-.38,-.27,-.14,-.05,-.013,...arch,.235,.28,.34,.40,.46,.52,.58,.64,.70,.76,.80];
  const skin=(a,y,out=0)=>{
    const R=girth(y)*(1+.012*cos(a*17)*(1-ease((y-.4)/.3))+.022*sin(a*3+1.3)*(y<.5?1:0))+out;
    return V(x+.015*ease((y-.45)/.4)+R*sin(a),y,ZC+R*cos(a));
  };
  g.grid(64,rows.length-1,(u,v,i,j)=>{
    const y=rows[j],cut=Math.asin(min(.9,gap(y)*1.10/girth(y))),a=cut+u*(TAU-2*cut),p=skin(a,y);
    raw(g,p.x,p.y,p.z,u*.999,(y+.52)/1.32,1.35);
  },false);
  // Two loose coats stand off the bulb and fold round the door like a shawl.
  for(const side of [-1,1])g.grid(16,18,(u,t)=>{
    const y=-.05+.66*t-.06*u*t,g0=y<TOP?max(.030,gap(y)*1.16):.030*max(0,1-(y-TOP)*16),a0=Math.asin(min(.9,g0/girth(y)));
    const a=side*(a0+u*(1.25-.55*t)),lift=.006+.030*(1-u)**3*(1-t)+.012*sin(t*9+side)*u+.022*u*u*(1-t*.5);
    const p=skin(a,y,lift*(1-t**6));
    raw(g,p.x,p.y,p.z,.5+side*a*.16,(y+.52)/1.32,1.72);
  },false);
  // The rolled lip of the door and the lamplit hall behind it.
  const ring=[V(x-gap(-.012),-.012,0),...arch.slice(1).map(y=>V(x-gap(y),y,0)),...arch.slice(1,-1).reverse().map(y=>V(x+gap(y),y,0)),V(x+gap(-.012),-.012,0)];
  for(const p of ring)p.z=-.086-.045*ease((p.y-.05)/.16);
  g.tag=BULB;
  const from=g.colors.length,bead=ring.map(p=>V(x+(p.x-x)*1.07,p.y<.0?p.y:p.y*1.03,p.z));
  g.cord(bead,bead.map((_,i)=>.0125+.002*sin(i*1.7)),0xffffff,8);
  for(let c=from;c<g.colors.length;c+=3){g.colors[c]=.1;g.colors[c+1]=.34;g.colors[c+2]=1.72}
  g.tag=HALL;
  const k=[1.08,1.04,1.24,1.30,1.22,.52,0],d=[0,.03,.06,.13,.19,.205,.206];
  g.grid(ring.length,6,(u,v,i,j)=>{
    const p=ring[i],q=k[j],z=j<2?p.z-d[j]:-.086-d[j];
    raw(g,x+(p.x-x)*q,max(-.012,.08+(p.y-.08)*q),z,d[j],0,0);
  });
  // Five great leaves and the flowering stem leave through the neck.
  const n=V(x+.01,.70,ZC);
  for(const [points,w,s] of [
    [[n,V(x+.10,1.0,ZC),V(x+.34,1.26,ZC+.06),V(x+.66,1.08,ZC+.14),V(x+.80,.72,ZC+.18)],.078,.13],
    [[n,V(x-.06,.98,ZC-.04),V(x-.24,1.22,ZC-.02),V(x-.52,1.14,ZC+.06),V(x-.68,.84,ZC+.12)],.070,.47],
    [[n,V(x+.04,1.02,ZC-.06),V(x+.14,1.40,ZC-.12),V(x+.38,1.62,ZC-.14)],.074,.69],
    [[n,V(x-.02,1.05,ZC-.08),V(x-.10,1.42,ZC-.16),V(x-.34,1.60,ZC-.2)],.068,.88]])strap(g,points,w,s);
  spire(g,[V(x,.66,ZC),V(x-.02,.98,ZC-.10),V(x-.20,1.27,ZC-.26),V(x-.58,1.38,ZC-.40),V(x-1.00,1.20,ZC-.44)],.030,{bells:6,size:.108,lamp:3,seed:.31,from:.50});
  // Roots pour out of the base, down to the floor of the burrow.
  const rand=random(77);
  for(let i=0;i<30;i++){
    const a=i*2.4,r=.04+.08*rand(),out=.10+.26*rand(),y=-.50,low=-.62-.55*rand();
    const A=V(x+r*sin(a),y,ZC+r*cos(a)),Z=min(-.03,ZC+(r+out)*cos(a));
    stalk(g,[A,V(x+(r+out*.5)*sin(a),y-.06,(A.z+Z)/2),V(x+(r+out)*sin(a+.3),(y+low)/2-.02,Z),V(x+(r+out*.9)*sin(a+.5)+.04*sin(i*3),low,Z)],[.0085,.0065,.0045,.0018],4,9,ROOT,i%3?0xe6bfa0:0xb98a78);
  }
}
export function bulbDoor(g){
  // One more coat, hung on its left edge at the local origin.
  const half=.090;
  g.tag=DOOR;
  for(const back of [0,1])g.grid(14,16,(u,t)=>{
    const y=-.004+(TOP-.006)*t,w=max(.0015,gap(y)*.955),s=2*u-1;
    raw(g,half+w*s,y,back?-.004:.016*(1-s*s)*(1-t**3)-.0005+.0012*cos(s*22),.5+.10*s,.30+.20*t,1.35);
  },false);
  g.tag=CAP;g.bean(half+.050,.072,.014,.0065,.0065,.0060,0xffc060,8,5);
}

// --------------------------------------------------------------- the burrow
// The glass cuts through the turf. Below it lies a warm hollow among roots,
// with the bulbs of the flowers above hanging from its roof.
export function burrow(g,l,home,x,rand){
  const floor=l.floor-l.y,wide=2.75;
  const roof=X=>-.245-.035*sin(X*5+home)-.022*sin(X*11+1)+.03*cos(X*2.2);
  const back=X=>1.22*sqrt(max(0,1-(X/wide)**2));
  const ground=(X,z)=>max(floor+.01,floor+.035+.030*sin(X*6+z*4)+.20*ease((-z-.35)/.8)+.24*ease((abs(X)-.72)/.7)*ease(-z/.4));
  // The cut through the soil, and the roof, back and floor in one skin.
  g.tag=EARTH;
  g.grid(84,3,(u,v)=>{const X=(2*u-1)*wide,top=TURF,low=roof(X);raw(g,X,top+(low-top)*v,-.0015,X,-.2*v,0)},false);
  g.grid(64,16,(u,v)=>{
    const X=(2*u-1)*wide,D=back(X),a=v*PI,up=roof(X),bump=.05*sin(X*7+v*9)+.035*sin(X*13-v*15);
    const z=-D*sin(a)**.62*(1+bump*.8)-.0015,low=ground(X,z),mid=(up+low)/2;
    const y=v<.5?up+(mid-up)*(1-cos(a))+bump*.5*sin(a):mid+(low-mid)*-cos(a)*1;
    raw(g,X,v===1?ground(X,-.002):y,v===1?-.0015:z,X,-.2-2.4*v,0);
  },false);
  // Moss and grass spill over the edge of the cut.
  for(let i=0;i<34;i++){
    const X=-1.5+3*i/33+(rand()-.5)*.05;
    g.tag=MOSS;
    const from=g.colors.length;
    cushion(g,X,TURF-.012,-.032-.02*rand(),.065+.03*rand(),.030+.024*rand(),.030,rand()*TAU,10);
    for(let c=from;c<g.colors.length;c+=3)g.colors[c]=min(1,g.colors[c]);
  }
  // Every bulb hangs under something that flowers up above.
  const bulbs=home?[[-.78,-.43,-.24,.085,3],[-.46,-.47,-.52,.060,6],[-.98,-.45,-.60,.070,0],[-.22,-.40,-.28,.046,0],[.94,-.43,-.22,.070,9],[-.64,-.53,-.82,.075,8]]:
    [[.62,-.49,-.30,.105,1],[.28,-.44,-.24,.062,4],[-.80,-.45,-.26,.082,3],[-.10,-.44,-.50,.056,0],[.92,-.46,-.50,.075,7],[-.50,-.52,-.78,.070,9],[.36,-.56,-.85,.080,6]];
  for(const [X,y,z,r,k] of bulbs)smallBulb(g,X,y,z,r,k,rand);
  for(let i=0;i<34;i++){
    // Loose roots feel their way down through the dark.
    const X=(rand()*2-1)*1.25,z=-.05-rand()*.95,len=.14+.50*rand(),s=rand()*9,r=.004+.008*rand();
    if(home&&abs(X-x)<.34&&z>-.9)continue;
    const y=roof(X)+.03;
    stalk(g,[V(X,y,z),V(X+.020*sin(s),y-len*.35,z),V(X+.040*sin(s+1),y-len*.7,z+.01),V(X+.050*sin(s+2),y-len,z)],[r*1.5,r,r*.6,r*.15],4,8,ROOT,i%3?0x8a5a48:0xb08a78);
  }
  for(let i=0;i<30;i++){
    const X=(rand()*2-1)*1.4,z=-.05-rand()**1.3*.95,r=.018+.055*rand()**2;
    g.tag=PEBBLE;g.bean(X,ground(X,z)+r*.25,z-r*.3,r*1.25,r*.8,r,[0x5a5872,0x6d5f6c,0x48506a][i%3],9,5,.09);
  }
  // Clumps of tiny glowing caps, the burrow's own lamps.
  for(const [X,z,n] of home?[[-.62,-.20,9],[-.20,-.60,8],[.84,-.24,8],[-1.02,-.42,7]]:[[.20,-.18,8],[.80,-.32,9],[-.84,-.22,8],[-.16,-.62,9],[-.42,-.30,6]]){
    for(let i=0;i<n;i++){
      const a=i*2.4,X2=X+.045*sqrt(i)*sin(a)*1.3,z2=min(-.04,z+.040*sqrt(i)*cos(a)),y=ground(X2,z2),k=(1-.085*i)*(.8+.4*rand()),h=.170*k,r=.036*k;
      const lean=.3*(X2-X);
      g.tag=ROOT;g.cord([V(X2,y-.01,z2),V(X2+lean*.4,y+h*.6,z2),V(X2+lean,y+h,z2)],[r*.28,r*.20,r*.18],0xbfe6dc,4);
      g.tag=CAP;g.lathe(X2+lean,y+h,z2,[[-.25*r,r*.9],[-.35*r,r*1.1],[.30*r,r*.92],[.80*r,r*.5],[.95*r,0]],i%4?0x35d8c8:0x8fd8ff,9);
    }
  }
  for(let i=0;i<5;i++){
    const X=-.9+.42*i,z=-.10-.07*i%2;
    g.tag=DRIP+i*.09;g.bean(X,roof(X)-.02,z,.0045,.008,.0045,0xffffff,6,4);
  }
}
function smallBulb(g,x,y,z,r,lamp,rand){
  const turn=rand()*TAU;
  g.tag=BULB;
  g.grid(16,10,(u,v)=>{
    const t=1-v,k=t<.62?sin(PI/2*min(1,t/.42+.10))**.75:max(.12,1-((t-.62)/.38)**.8*.88),a=u*TAU+turn;
    const R=r*k*(1+.02*cos(a*9));
    raw(g,x+R*sin(a),y-r*1.05+t*r*2.5,z+R*cos(a),u*.999,.16+.62*t,lamp+.2+.6*fract(turn));
  });
  for(let i=0;i<7;i++){
    const a=i*.9,len=r*(1.1+1.6*rand());
    stalk(g,[V(x+r*.2*sin(a),y-r,z+r*.2*cos(a)),V(x+r*.55*sin(a),y-r-len*.4,z+r*.5*cos(a)),V(x+r*.6*sin(a+.5),y-r-len,z+r*.5*cos(a+.5))],[r*.055,r*.04,r*.012],4,6,ROOT,0xe0b8a0);
  }
}
// ------------------------------------------------------- life above the turf
// The snail faces +Z around the origin with its sole on the ground.
export function snailRide(g){
  g.tag=SNAIL;
  const spine=curve([V(0,.004,-.215),V(0,.012,-.14),V(0,.024,-.04),V(0,.028,.06),V(0,.046,.125),V(0,.088,.158),V(0,.112,.182)],30);
  const wide=[.003,.026,.046,.050,.042,.029,.020],high=[.004,.014,.026,.030,.030,.026,.018];
  g.grid(18,30,(u,v,i,j)=>{
    const a=u*TAU,p=spine[j],w=along(wide,v),h=along(high,v),low=cos(a)<0&&v<.62;
    const up=ease((v-.6)/.3);
    raw(g,w*sin(a)*(low?1.25:1),max(.001,p.y+(low?-min(p.y-.001,h):h)*abs(cos(a))*(low||cos(a)>0?1:-1)*(1-up*.3)),p.z+up*h*.55*-cos(a),p.y+h*cos(a),u,v);
  });
  const tip=spine[30];g.bean(tip.x,tip.y+.001,tip.z+.004,.0195,.0165,.017,0x806070,12,7,0);
  for(const s of [-1,1]){
    g.tag=SNAIL;
    g.cord([V(s*.010,.122,.180),V(s*.020,.150,.196),V(s*.029,.178,.204)],[.0052,.0036,.0034],0x705565,6);
    g.cord([V(s*.011,.108,.194),V(s*.017,.103,.214)],[.0036,.0026],0x705565,5);
    g.tag=SHINE+.3;g.bean(s*.030,.183,.205,.0062,.0064,.0062,0x140c18,9,6,0);
  }
  // One tube coiled flat, each turn resting on the last.
  const turns=3.1,at=(t,a,k=1)=>{
    const s=t*turns*TAU,f=exp(-.135*s),R=.060*f,r=.052*f*k*(1+.030*sin(s*13));
    // From the mouth on the snail's back it winds behind, over and forward.
    const rr=R+r*cos(a),th=.35-PI/2-s;
    return V(r*1.12*sin(a),.132+rr*sin(th),-.030+rr*cos(th));
  };
  g.tag=SHELL;
  g.grid(16,110,(u,v)=>{const p=at(v,u*TAU);raw(g,p.x,p.y,p.z,v*turns,u,v)});
}
export function fireflies(g,rand){
  for(let i=0;i<84;i++){
    const d=.35+3.6*rand()**1.4,X=(rand()*2-1)*(1.0+d*.55),z=-d,y=max(land(X,z),MIST)+.05+rand()**1.6*.95,r=(.0030+.0032*rand())*(1+.30*d);
    g.tag=DRIFT+fract(i*.618)*.97-.485;g.bean(X,y,z,r,r,r,i%4?0xffd65a:0x9dfff0,5,3);
  }
}

// ---------------------------------------------------------------- the path
// A broad leaf lies across the turf. Its walking line is exactly flat. Room
// and recess halves share every point where they meet at the glass.
export function deck(g,x,start,end,sill){
  const top=[[-1.03,.014],[-1.0,.020],[-.965,.013],[-.93,0],[-.62,0],[-.3,0],[0,0],[.3,0],[.62,0],[.93,0],[.965,.013],[1.0,.020],[1.03,.014]];
  const section=[...top,[1.0,-.010],[.86,-.030],[.45,-.040],[0,-.052],[-.45,-.040],[-.86,-.030],[-1.0,-.010]];
  const steps=max(6,Math.round((end-start)/.03)),nose=.004;
  const point=(z,[t,h])=>{
    const front=ease((z-.2*sill)/(.8*sill)),tail=ease((-z-.45)/.3);
    const span=(.249-.020*tail)*(1+.020*sin(z*9+t)*(1-front)),round=1-sqrt(max(0,1-min(1,max(0,(abs(t)*span-.150)/.112))**2));
    return V(x-.114+.02*tail+t*span,h>0?h*(1-front)*(1+.2*sin(z*23+t*4)):h*(1-.35*front),z-front*(nose+sill*.58*round));
  };
  g.tag=DECK;
  g.grid(section.length,steps,(u,v,i)=>{const p=point(end+(start-end)*v,section[i]);raw(g,p.x,p.y,p.z,0,0,0)});
  if(end===sill)g.grid(top.length-1,4,(u,v,i,j)=>{
    const p=point(end,top[i]),low=point(end,section[section.length-1-Math.round(i*6/(top.length-1))]).y,a=PI*j/4;
    raw(g,p.x,p.y+(low-p.y)*(1-cos(a))/2,p.z+nose*sin(a),0,0,0);
  },false);
}

// ----------------------------------------------------------- the room's edge
// The wood has started to grow out over the real floor.
export function foothold(g,l,w,home){
  const floor=l.floor-l.y,rand=random(home?911:347),depth=min(.185,l.sill*.86);
  const tall=X=>.060+.085*abs(X/w)**2+.028*sin(X*8+home*2)+.016*sin(X*19);
  g.tag=MOSS;
  g.grid(80,8,(u,v)=>{
    const X=(2*u-1)*w*.99,a=v*PI/2,bump=.74+.26*sin(X*11+home)*sin(X*4.3);
    raw(g,X,floor+.003+tall(X)*cos(a)**.8,.002+depth*.62*bump*sin(a),.35+.65*cos(a),0,0);
  },false);
  for(let i=0;i<24;i++){
    const X=(i/11.5-1)*w*.93+(rand()-.5)*.06,r=min(.05,depth*.30)*(.6+.7*rand());
    g.tag=i%4===2?PEBBLE:MOSS;
    if(i%4===2)g.bean(X,floor+r*.45,r+.035,r*1.3,r*.85,r,0x6a6680,10,6,.08);
    else{const from=g.colors.length;cushion(g,X,floor+.002,r*1.2+.02*rand(),r*1.5,r*1.3,r,rand()*TAU,11);for(let c=from;c<g.colors.length;c+=3)g.colors[c]=min(1,g.colors[c])}
  }
  // Real bluebells, life size, along the foot of the glass.
  for(let i=0;i<13;i++){
    const X=(i/6-1)*w*.88+(rand()-.5)*.09;
    sprig(g,X,floor+.02,min(depth*.55,.05+.04*rand()),.17+.15*rand()+.10*abs(X/w),(X<0?1:-1)*(1.1+.8*rand()),0,rand());
  }
  for(let i=0;i<g.pos.length;i+=3){
    g.pos[i+1]=max(floor,g.pos[i+1]);
    g.pos[i+2]=.001+(depth-.001)*tanh(max(0,g.pos[i+2])/.15);
  }
}
// Two old roots twist right round the opening. Ivy-small leaves follow them.
export function rim(g,edge,floor,rand){
  const path=edge.map(p=>V(p.x,max(p.y,floor+.014),.002)),n=path.length;
  const normal=path.map((p,i)=>{const d=path[(i+1)%(n-1)].clone().sub(path[(i-1+n-1)%(n-1)]);return V(d.y,-d.x,0).normalize()});
  for(const k of [0,1]){
    g.tag=ROOT;
    const line=path.map((p,i)=>{const a=i*.62+k*PI;return p.clone().addScaledVector(normal[i],.010*sin(a)).add(V(0,0,.006+.006*cos(a)))});
    line[n-1].copy(line[0]);
    g.cord(line,line.map((_,i)=>.0125+.003*sin((i%(n-1))*.9+k*2)),k?0x6a4238:0x87594a,7);
  }
  for(let i=0;i<n-1;i++){
    const p=path[i],out=normal[i];
    if(rand()<.45&&p.y>-.1){
      g.tag=MOSS;const from=g.colors.length;cushion(g,p.x-out.x*.004,p.y-out.y*.004,.014,.024+.012*rand(),.016+.008*rand(),.010,rand()*TAU,8);
      for(let c=from;c<g.colors.length;c+=3)g.colors[c]=min(1,g.colors[c]);
    }
    // Young flowers hang in from the top of the window.
    if(p.y>.95&&i%3===0)stalkling(g,p,rand);
  }
}
function stalkling(g,p,rand){
  const s=.013+.007*rand(),h=.05+.09*rand(),x=(rand()-.5)*.04,q=V(p.x+x,p.y-h,.016);
  stalk(g,[V(p.x,p.y-.006,.008),V(p.x+x*.2,p.y-h*.5,.016),q],[.0024,.0018,.0016],4,6);
  bell(g,q,V(x*2,-1,.25),s,{code:.1+.8*rand(),lod:1,turn:rand()*6,still:true});
}
