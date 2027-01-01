import { TAU,random } from './craft.js';
import { V,ease } from './layout.js';
import { cushion } from './moss.js';
import { CORE,NOSE,TOP,along,arch,corner,curve,fract,girth as profile,ledge,mossBank,opening,reach,settle,stalk,twine } from './garden.js';
import { PETAL,STALK,BLADE,EARTH,MEAD,SPRIG,MOSS,BULB,HALL,DOOR,DECK,SNAIL,SHELL,SHINE,DRIFT,ROOT,CAP,
  STAMEN,PEBBLE,DRIP,MIST } from './hollow-light.js';

const {sin,cos,PI,abs,min,max,sqrt,exp}=Math;

// Moss is grey in the model and no brighter than full light.
const dim=a=>[min(1,a),a,a];

// ------------------------------------------------------------- one bluebell
// Six long petals grown together, each rolling back on itself at the tip.
// `size` is the radius, `long` how many of those the bell is deep. Near ones
// get more rows, far ones keep the same outline.
function bell(g,p,axis,size,{code=.5,long=2.5,lod=0,turn=0,still=false,door=false,curl=1,flare=.40}={}){
  const a=axis.clone().normalize(),e=V(abs(a.y)>.9?1:0,abs(a.y)>.9?0:1,0).cross(a).normalize(),f=V().crossVectors(a,e);
  const cols=door?10:[5,3,2][lod],rows=door?30:[13,7,6][lod],body=.66,L=long*size;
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
      g.raw(p.x+a.x*h+e.x*x+f.x*z,p.y+a.y*h+e.y*x+f.y*z,p.z+a.z*h+e.z*x+f.z*z,i+u*.998,t,code);
    },false);
  }
  if(lod)return;
  for(let i=0;i<6;i++){
    const b=turn+(i+.5)*TAU/6,wide=door?2.05:1,out=(r,h)=>p.clone().addScaledVector(a,h*L).addScaledVector(e,wide*r*size*sin(b)).addScaledVector(f,wide*r*size*cos(b));
    // In the doorway only the upper ones are left, clear of every cap.
    if(door&&out(.35,.84).y<p.y+a.y*.84*L+.02)continue;
    g.tag=STAMEN+(still?0:min(.45,L*.7));
    const from=g.colors.length;
    const line=[out(.06,.05),out(.24,.5),out(.34,.80)];
    g.cord(door?curve(line,12):line,size*(door?.015:.022),0xffe6c8,door?6:4);
    const q=out(.35,.84),fat=door?.040:.060;g.bean(q.x,q.y,q.z,size*fat,size*fat*2.1,size*fat,0xfff0c0,door?10:5,door?8:3);
    for(let c=from;c<g.colors.length;c+=3)g.colors[c+2]=code;
  }
}
// A stem that bows under its bells. They hang from the outer part, big and
// open first, smaller and tighter towards the tip, which is still in bud.
function spire(g,points,r,{bells=6,size=.2,from=.45,lod=0,lamp=0,seed=.5,sides=[11,8,5][lod],steps=[34,20,12][lod]}={}){
  const path=stalk(g,points,[r*1.25,r,r*.80,r*.55,r*.28],sides,steps,STALK),out=V(),last=V();
  for(let i=0;i<bells;i++){
    const t=from+(1-from)*(i/(bells-.35)),k=min(steps-1,Math.floor(t*steps)),p=path[k].clone().lerp(path[k+1],t*steps-k);
    out.subVectors(path[k+1],path[k]).normalize();
    const s=size*(1-.52*(i/bells)**1.3),side=(i%2?1:-1),hue=fract(seed*.7+i*.137)*.94+.03;
    const reach=V(out.z*side*.8+out.x*.35,.34,(-out.x*side)*.62+.30).normalize().multiplyScalar(s*1.15);
    const q=p.clone().add(reach);
    stalk(g,[p,p.clone().addScaledVector(reach,.55).add(V(0,s*.42,0)),q.clone().add(V(0,s*.08,0)),q.clone().add(V(reach.x*.04,-s*.06,0))],[r*.42,r*.30,s*.10,s*.13],lod>1?3:lod?4:6,lod>1?2:lod?4:8,STALK);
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
function strap(g,points,width,seed,lod=0){
  const steps=[22,12,7][lod],cols=[6,4,2][lod],path=curve(points,steps),d=V(),side=V(),up=V();
  g.tag=BLADE;
  g.grid(cols,steps,(u,t,i,j)=>{
    if(!i){
      d.subVectors(path[min(j+1,steps)],path[max(0,j-1)]).normalize();
      side.crossVectors(d,V(.25*sin(seed*20),.3,1)).normalize();up.crossVectors(side,d).normalize();
    }
    const s=2*u-1,w=width*sin(PI*min(1,.16+.84*t)**1.15)**.62*(1-.10*t),p=path[j];
    const fold=-.42*w*s*s+.05*w*sin(t*17+seed*30)*abs(s)**3;
    g.raw(p.x+side.x*w*s-up.x*fold,p.y+side.y*w*s-up.y*fold,p.z+side.z*w*s-up.z*fold,u,t,fract(seed));
  },false);
}

// ----------------------------------------------------------- the lie of the land
export const TURF=-.100;
// A level shelf under the trees, then the ground falls into the hollow and
// climbs again towards the moon. The snail needs its shelf perfectly flat.
function land(X,z){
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
    g.raw(X,land(X,z),z-.001,1,.42+.58*ease((nearHome-.20)/.40),0);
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
export function* carpet(g,home,x,rand){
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
  scatter(98,.05,.85,1.0,.13,.28,0);
  scatter(170,.60,1.9,1.0,.19,.34,1);
  scatter(105,1.6,3.0,1.0,.24,.42,1);
  scatter(55,2.6,4.0,1.0,.36,.54,1);
  scatter(50,3.9,5.6,1.0,.42,.60,2);
  scatter(520,5.0,13.9,1.25,.52,.95,2);
  for(let i=0;i<330;i++){
    if(i%110===109)yield;
    const d=.05+2.3*(i/330)**1.1,X=(rand()*2-1)*(1.15+d*.9);
    // Grass may grow right up to the leaf, but not through it.
    const close=Math.hypot(X-x,home?d-.462:d-1.0)<(home?.45:.30);
    if(abs(X-x+.11)<.33&&d<1.05||close||home&&d>.6&&blocked(X,-d))continue;
    tuft(g,X,land(X,-d)-.01,-d,.06+.12*rand()**1.5*(1+d*.4),rand());
  }
  // Short grass closes round the gangway.
  for(let i=0;i<46;i++){
    const d=.05+(home?.20:.95)*rand(),s=i%2?1:-1;
    tuft(g,x-.114+s*(.285+.11*rand()),TURF-.006,-d,.045+.045*rand(),rand());
  }
  // The slopes to either side, for anyone leaning in from an angle.
  for(let i=0;i<150;i++){
    const d=.5+4.5*(i/150),X=(i%2?1:-1)*(1.35+d*.9+rand()*2.6);
    list.push([X,-d,.34+.3*rand(),d<1.9?1:2]);
  }
  list.sort((a,b)=>b[1]-a[1]);
  for(const [i,[X,z,h,lod]] of list.entries()){
    if(i%70===69)yield;
    const y=land(X,z);
    // Nothing that stands wholly in the mist is worth drawing.
    if(y+h<MIST-.02&&z<-2.6)continue;
    sprig(g,X,y-.015,z,h,rand()*TAU,lod,rand());
  }
}

// ------------------------------------------------- the giants of the hollow
// Real size, real distance. The tallest stand five metres over the valley.
export function* giants(g,home,rand){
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
  yield;
  // The moon climbs on the left, at slopes of -.5 to -.06. Nothing tall may
  // stand there, only a few small bells far off cross its face.
  const near=home?[[-1.98,-1.95,1.62,.44,.135,6,0,1],[1.55,-2.35,2.05,-.80,.155,6,1,7],[-4.1,-3.9,2.9,1.0,.24,7,1,4]]:
    [[-1.92,-1.85,1.50,.40,.125,6,0,1],[1.95,-2.9,2.5,-1.05,.19,6,1,5],[-4.1,-4.0,3.1,.95,.25,7,1,8]];
  for(const a of near){put(...a);yield}
  const far=home?[[2.9,-5.0,3.6,-1.5,.31,7,1,3],[-.9,-6.0,2.3,.9,.20,6,2,6],[1.0,-7.0,3.0,-1.1,.26,6,2,9],[-6.9,-6.6,4.6,1.5,.40,7,2,2]]:
    [[3.2,-5.2,3.8,-1.6,.32,7,1,2],[.9,-6.3,2.6,-.9,.22,6,2,6],[-7.0,-6.9,4.5,1.5,.40,7,2,4],[-1.2,-8.2,2.4,.8,.21,6,2,9]];
  for(const a of far){put(...a);yield}
  for(let i=0;i<12;i++){
    const s=i%2?1:-1,z=-8.4-i*.42,X=s*(1.6+.42*i+rand()*1.3);
    const low=s<0&&X>-6?.52:1;
    put(X,z,(3.0+rand()*2.6)*low,-s*(1.2+rand())*low,(.27+.14*rand())*(low<1?.68:1),6,2,i%3?0:2+i%8);
    if(i%4===3)yield;
  }
}

// ------------------------------------------------------------ the two homes
// The way out: a great bell has bowed right down to the path. Its mouth is
// the door, and the stalk runs back up to a plant taller than the window.
export function fallenBell(g,x){
  const p=V(x+.075,.235,-1.235),mouth=V(x,.098,-.72),axis=mouth.clone().sub(p),size=.168;
  bell(g,p,axis,size,{code:1.42,long:axis.length()/size/.80,turn:PI/6+.1,still:true,door:true,curl:.86,flare:.44});
  stalk(g,[p.clone().addScaledVector(axis,.03),p.clone().add(V(.03,.09,-.10)),V(x+.28,.62,-1.50),V(x+.62,1.05,-1.72),V(x+.86,.70,-1.86),V(x+.92,.15,-1.86),V(x+.90,-.35,-1.80)],
    [.030,.024,.026,.032,.038,.046,.055],9,34,STALK);
  // Its sisters still hang above the path.
  for(const [t,q,s,a,code] of [[0,V(x+.30,.98,-1.30),.125,V(-.25,-1,.30),4.3],[1,V(x+.02,1.16,-1.42),.105,V(-.4,-1,.25),6.7],[2,V(x+.60,.80,-1.38),.095,V(.25,-1,.35),2.15],[3,V(x-.24,1.22,-1.50),.080,V(-.5,-1,.2),0.55]]){
    const root=[V(x+.50,.98,-1.66),V(x+.40,1.12,-1.66),V(x+.78,.92,-1.78),V(x+.22,1.25,-1.62)][t];
    stalk(g,[root,root.clone().lerp(q,.55).add(V(0,.10,0)),q.clone().add(V(0,.018,0)),q.clone().add(V(0,-.012,0))],[.016,.011,.011,.015],6,10,STALK);
    bell(g,q,a,s,{code,turn:t*1.3,long:2.5});
  }
  stalk(g,[V(x+.62,1.05,-1.72),V(x+.40,1.17,-1.66),V(x+.16,1.27,-1.61),V(x-.08,1.24,-1.56),V(x-.22,1.10,-1.52)],[.026,.022,.016,.011,.006],7,18,STALK);
  for(const [points,w,s] of [
    [[V(x+.90,-.15,-1.78),V(x+.72,.45,-1.62),V(x+.44,.66,-1.36),V(x+.28,.42,-1.02),V(x+.33,.10,-.86)],.070,.21],
    [[V(x+.92,-.15,-1.78),V(x+1.02,.62,-1.66),V(x+1.20,.98,-1.46),V(x+1.38,.66,-1.20)],.080,.57],
    [[V(x+.86,-.15,-1.85),V(x+.42,.38,-1.95),V(x-.04,.60,-1.92),V(x-.40,.40,-1.80)],.066,.83]])strap(g,points,w,s);
}
// The way home: a bluebell's own bulb, half out of the ground, its papery
// coats lit from inside. All the great bells overhead grow from its neck.
const shape=[[-.52,.02],[-.505,.085],[-.46,.17],[-.38,.262],[-.27,.335],[-.14,.370],[-.012,.376],[.10,.366],[.20,.338],[.30,.288],[.40,.222],[.50,.158],[.60,.108],[.70,.078],[.80,.066]];
const girth=profile(shape),gap=opening(2.3,.70);
export function bulbHome(g,x){
  g.tag=BULB;
  const rows=[-.52,-.505,-.46,-.38,-.27,-.14,-.05,-.013,...arch,.235,.28,.34,.40,.46,.52,.58,.64,.70,.76,.80,.83];
  const skin=(a,y,out=0)=>{
    const R=girth(y)*(1+.012*cos(a*17)*(1-ease((y-.4)/.3))+.022*sin(a*3+1.3)*(y<.5?1:0))+out;
    return V(x+.015*ease((y-.45)/.4)+R*sin(a),y,CORE+R*cos(a));
  };
  g.grid(72,rows.length-1,(u,v,i,j)=>{
    const y=rows[j],cut=Math.asin(min(.9,gap(y)*1.10/girth(y))),a=cut+u*(TAU-2*cut),p=skin(a,y);
    // At the neck the paper ends in ragged tips that stand off the leaves.
    const neck=ease((y-.70)/.13);
    p.x+=neck*.016*sin(a);p.z+=neck*.016*cos(a);p.y+=neck*(.050*abs(sin(a*4.5+.6))**1.5-.012);
    g.raw(p.x,p.y,p.z,u*.999,(y+.52)/1.32,1.35);
  },false);
  // Two loose coats stand off the bulb and part round the door like a shawl.
  // Their edges keep one even distance from the frame and cross above it.
  const part=y=>y<.262?.137*max(0,1-(max(0,y)/.262)**2.5)**.62:-.045*ease((y-.262)/.10);
  for(const side of [-1,1])g.grid(24,30,(u,t)=>{
    const y=-.045+.70*t-.06*u*t*t,a0=Math.asin(part(y)/girth(y));
    const a=side*(a0+u*(1.30-.62*t)),roll=(1-u)**6;
    const lift=(.011+(side>0?.005:0)*ease((y-.2)/.08)+.016*roll+.008*sin(t*7+side)*u+.022*u*u*(1-t*.5))*(1-t**6);
    const p=skin(a,y,lift);
    g.raw(p.x,p.y,p.z,.5+side*a*.16,(y+.52)/1.32,1.72);
  },false);
  frame(g,x);
  // Five great leaves and the flowering stem leave through the neck.
  const n=V(x+.01,.70,CORE);
  for(const [points,w,s] of [
    [[n,V(x+.10,1.0,CORE),V(x+.34,1.26,CORE+.06),V(x+.66,1.08,CORE+.14),V(x+.80,.72,CORE+.18)],.078,.13],
    [[n,V(x-.06,.98,CORE-.04),V(x-.24,1.22,CORE-.02),V(x-.52,1.14,CORE+.06),V(x-.68,.84,CORE+.12)],.070,.47],
    [[n,V(x+.04,1.02,CORE-.06),V(x+.14,1.40,CORE-.12),V(x+.38,1.62,CORE-.14)],.074,.69],
    [[n,V(x-.02,1.05,CORE-.08),V(x-.10,1.42,CORE-.16),V(x-.34,1.60,CORE-.2)],.068,.88]])strap(g,points,w,s);
  spire(g,[V(x,.66,CORE),V(x-.02,.98,CORE-.10),V(x-.20,1.27,CORE-.26),V(x-.58,1.38,CORE-.40),V(x-1.00,1.20,CORE-.44)],.030,{bells:6,size:.108,lamp:3,seed:.31,from:.50});
  // Roots pour out of the base, down to the floor of the burrow.
  const rand=random(77);
  for(let i=0;i<30;i++){
    const a=i*2.4,r=.04+.08*rand(),out=.10+.26*rand(),y=-.50,low=-.62-.55*rand();
    const A=V(x+r*sin(a),y,CORE+r*cos(a)),Z=min(-.03,CORE+(r+out)*cos(a));
    stalk(g,[A,V(x+(r+out*.5)*sin(a),y-.06,(A.z+Z)/2),V(x+(r+out)*sin(a+.3),(y+low)/2-.02,Z),V(x+(r+out*.9)*sin(a+.5)+.04*sin(i*3),low,Z)],[.0085,.0065,.0045,.0018],4,9,ROOT,i%3?0xe6bfa0:0xb98a78);
  }
}
// Round the door: a fat roll of bulb skin, a thinner one inside it, and a
// stem wound along the top whose little bells light up with each arrival.
const hoop=(x,k,z=0)=>Array.from({length:45},(_,i)=>{
  const a=PI*(i/44-.5)*1.0,y=max(-.012,TOP*k*cos(a)**.80),t=min(1,max(0,y)/(TOP*k));
  return V(x+.094*k*Math.sign(a)*max(0,1-t**2.3)**.70,y,-.086-.045*ease((y-.05)/.16)+z);
});
function frame(g,x){
  g.tag=BULB;
  for(const [k,z,r,paint] of [[1.13,.008,.0135,[.1,.30,1.72]],[1.005,.006,.0060,[.3,.52,1.35]]]){
    const from=g.colors.length,line=hoop(x,k,z);
    g.cord(line,line.map((_,i)=>r*(1+.10*sin(i*.7)+.06*sin(i*1.9))),0xffffff,9);
    g.numbers(from,()=>paint);
  }
  const wreath=hoop(x,1.30,.030).map((p,i)=>p.add(V(.004*sin(i*1.3),.004*cos(i*1.1),.005*sin(i*.9)))),side=V();
  g.tag=STALK;
  g.cord(wreath,wreath.map((_,i)=>.0026+.0010*sin(PI*i/44)),0x1c2c14,7);
  for(let i=0;i<11;i++){
    const k=4+Math.round(i*3.6),p=wreath[k],s=.0125*(1+.18*sin(i*2.3)),out=side.set((p.x-x)*.5,.02,.055).normalize().clone();
    const q=p.clone().addScaledVector(out,s*1.1).add(V(0,-s*.1,0));
    stalk(g,[p,p.clone().addScaledVector(out,s*.8).add(V(0,s*.5,0)),q],[.0012,.0011,.0016],4,5,STALK,0x1c2c14);
    bell(g,q,V(out.x*.5,-1,.35),s,{code:1+(i*5)%11+.1+.08*i,lod:1,turn:i,still:true,long:2.3});
    // A pair of tiny leaves behind each.
    g.tag=MOSS;
    const n=wreath[min(44,k+1)].clone().sub(p).normalize();
    for(const w of [-1,1]){
      const from=g.colors.length,tip=p.clone().addScaledVector(n,w*.020).add(V((p.x-x)*.10,.008,.004));
      g.grid(2,3,(u,t)=>{const m=p.clone().lerp(tip,t),e=(2*u-1)*.0052*sin(PI*min(1,t*.85+.12));g.raw(m.x-n.y*e,m.y+n.x*e,m.z+.004*sin(PI*t)-.5*abs(e),.6+.4*t,0,0)},false);
    }
  }
  // The hall behind it. Red is how far in, the rest places the picture.
  g.tag=HALL;
  const ring=hoop(x,1,0),k=[1.03,1.04,1.22,1.28,1.22,.52,0],d=[0,.03,.06,.13,.19,.205,.206];
  g.grid(ring.length,6,(u,v,i,j)=>{
    const p=ring[i],q=k[j],z=j<2?p.z-d[j]:-.086-d[j];
    g.raw(x+(p.x-x)*q,max(-.012,.08+(p.y-.08)*q),z,d[j],0,0);
  });
}
export function bulbDoor(g){
  // One petal, hung on its left edge at the local origin. Red: across,
  // green: how high, blue: 1 on the inside.
  const half=.090;
  g.tag=DOOR;
  for(const back of [0,1])g.grid(18,24,(u,t)=>{
    const y=-.004+(TOP+.0035)*(1-(1-t)**1.9),w=max(.0010,gap(max(0,y))*.965),s=2*u-1,e=abs(s)**6;
    g.raw(half+w*s,y,back?-.004:.019*(1-s*s)*(1-t**3)+.0035*e-.0005,s*w/.094,y/TOP,back);
  },false);
  // A curled stamen for a handle.
  g.tag=STALK;g.cord([V(half+.046,.060,.011),V(half+.050,.066,.020),V(half+.050,.078,.023),V(half+.046,.086,.014)],.0024,0x2c3c1c,6);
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
  g.grid(84,3,(u,v)=>{const X=(2*u-1)*wide,top=TURF,low=roof(X);g.raw(X,top+(low-top)*v,-.0015,X,-.2*v,0)},false);
  g.grid(64,16,(u,v)=>{
    const X=(2*u-1)*wide,D=back(X),a=v*PI,up=roof(X),bump=.05*sin(X*7+v*9)+.035*sin(X*13-v*15);
    const z=-D*sin(a)**.62*(1+bump*.8)-.0015,low=ground(X,z),mid=(up+low)/2;
    const y=v<.5?up+(mid-up)*(1-cos(a))+bump*.5*sin(a):mid+(low-mid)*-cos(a)*1;
    g.raw(X,v===1?floor:y,v===1?-.0015:z,X,-.2-2.4*v,0);
  },false);
  // Moss and grass spill over the edge of the cut.
  for(let i=0;i<34;i++){
    const X=-1.5+3*i/33+(rand()-.5)*.05;
    g.tag=MOSS;
    const from=g.colors.length;
    cushion(g,X,TURF-.012,-.032-.02*rand(),.065+.03*rand(),.030+.024*rand(),.030,rand()*TAU,10);
    g.numbers(from,dim);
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
  for(let i=0;i<22;i++){
    const X=(rand()*2-1)*1.4,z=-.05-rand()**1.3*.95,r=.016+.045*rand()**2;
    g.tag=PEBBLE;g.bean(X,ground(X,z)+r*.12,z-r*.3,r*1.35,r*.72,r,[0x5a5872,0x6d5f6c,0x48506a][i%3],10,5,.13);
  }
  // Clumps of tiny glowing caps, the burrow's own lamps.
  for(const [X,z,n] of home?[[-.62,-.20,9],[-.20,-.60,8],[.84,-.24,8],[-1.02,-.42,7]]:[[.20,-.18,8],[.80,-.32,9],[-.84,-.22,8],[-.16,-.62,9],[-.42,-.30,6]]){
    for(let i=0;i<n;i++){
      const a=i*2.4,X2=X+.045*sqrt(i)*sin(a)*1.3,z2=min(-.04,z+.040*sqrt(i)*cos(a)),y=ground(X2,z2),k=(1-.085*i)*(.8+.4*rand()),h=.170*k,r=.036*k;
      const lean=.3*(X2-X);
      g.tag=ROOT;g.cord([V(X2,y-.01,z2),V(X2+lean*.4,y+h*.6,z2),V(X2+lean,y+h,z2)],[r*.28,r*.20,r*.18],0xbfe6dc,4);
      // For the shader: round the cap, how high on it, which colour. Below 0
      // are the gills.
      const from=g.colors.length,rows=[[.02,.18],[-.34,1.08],[.12,1.08],[.62,.68],[.92,0]];
      g.tag=CAP;g.lathe(X2+lean,y+h,z2,rows.map(([k,w])=>[k*r,w*r]),0xffffff,10);
      const n=(g.colors.length-from)/3,per=n/rows.length,base=from/3;
      g.numbers(from,(_,c)=>{const j=Math.floor((c-base)/per);return [(c-base)%per/per,[-1,-.02,.30,.72,1][j],(i%4?0:1)+.5*fract(i*.37)]});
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
    g.raw(x+R*sin(a),y-r*1.05+t*r*2.5,z+R*cos(a),u*.999,.16+.62*t,lamp+.2+.6*fract(turn));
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
    g.raw(w*sin(a)*(low?1.25:1),max(.001,p.y+(low?-min(p.y-.001,h):h)*abs(cos(a))*(low||cos(a)>0?1:-1)*(1-up*.3)),p.z+up*h*.55*-cos(a),p.y+h*cos(a),u,v);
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
  g.grid(16,110,(u,v)=>{const p=at(v,u*TAU);g.raw(p.x,p.y,p.z,v*turns,u,v)});
}
export function fireflies(g,rand){
  for(let i=0;i<84;i++){
    const d=.35+3.6*rand()**1.4,X=(rand()*2-1)*(1.0+d*.55),z=-d,y=max(land(X,z),MIST)+.05+rand()**1.6*.95,r=(.0030+.0032*rand())*(1+.30*d);
    // A flat disc that the shader turns towards the eye: corner, corner, then
    // the colour and (times 20) the radius.
    const base=g.parts.length,kind=(i%4?0:1)+r*20;
    g.tag=DRIFT+fract(i*.618)*.97-.485;g.raw(X,y,z,0,0,kind);
    for(let k=0;k<9;k++){g.raw(X,y,z,sin(k*TAU/9),cos(k*TAU/9),kind);g.index.push(base,base+1+(k+1)%9,base+1+k)}
  }
}

// ---------------------------------------------------------------- the path
// A single bluebell petal, as thin as they come, laid down as the gangway.
// Its walking line is exactly flat. Room and recess halves share every point
// where they meet at the glass.
export function deck(g,x,start,end,sill){
  // A keel under the middle, paper thin at the sides.
  const belly=t=>-.0095-.0135*exp(-t*t*26)-.006*(1-t*t);
  const half=[[0,0],[.36,0],[.66,0],[.80,0],[.87,0],[.915,.002],[.945,.0085],[.975,.0155],[1.002,.0190],[1.024,.0175],[1.034,.0120],[1.030,.0070]];
  const under=[[1.006,.0060],[.975,.0015],[.93,-.0060],[.80,belly(.8)],[.50,belly(.5)],[.25,belly(.25)],[.10,belly(.10)],[0,belly(0)]];
  const flip=list=>list.map(([t,h])=>[-t,h]).reverse();
  const top=[...flip(half),...half.slice(1)],section=[...top,...under,...flip(under).slice(1)];
  const steps=max(8,Math.round((end-start)/.022)),low=top.length+1,high=section.length-2;
  const point=(z,[t,h])=>{
    const front=ease((z-.2*sill)/(.8*sill)),tail=ease((-z-.45)/.3);
    const wave=(.007*sin(z*13+t*2)+.003*sin(z*37+t))*(1-front);
    const span=.246-.020*tail+wave*ease((abs(t)-.5)/.4),round=corner(abs(t)*span,.150,.112);
    // The rolled edge lies down at the lip, where the bridge begins.
    const y=h>0?h*(1-.80*front)*(1+.22*sin(z*23+t*2)):h*(1-.25*front);
    return V(x-.114+.02*tail+t*span,y,z-front*(NOSE+sill*.58*round));
  };
  g.tag=DECK;
  // Red: 0 on top, 1 along the rolled edge, 2 underneath. Green: how far across.
  const side=(s,i)=>i<top.length?ease((abs(s[0])-.88)/.07):i<low||i>=high?1:2;
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*v,s=section[i],p=point(z,s);
    g.raw(p.x,p.y,min(end,max(start,p.z)),side(s,i),s[0],0);
  });
  // A soft nose closes the front.
  if(end===sill)g.grid(top.length-1,6,(u,v,i,j)=>{
    const t=top[i][0],p=point(end,top[i]),y=point(end,[t,abs(t)>.96?.001:belly(t)]).y,a=PI*j/6;
    g.raw(p.x,p.y+(y-p.y)*(1-cos(a))/2,p.z+NOSE*sin(a),j?1:side(top[i],i),t,0);
  },false);
}
// The turf swells up to carry the petal, so there is no gap to see under it.
export function causeway(g,home,x,rand){
  const X0=x-.114,far=home?.34:1.02;
  g.tag=MOSS;
  g.grid(30,home?12:26,(u,v)=>{
    const s=2*u-1,d=.003+far*v,lump=.010*sin(d*19+s*3)+.007*sin(d*41-s*8);
    const nose=sqrt(max(0,1-(1-min(1,d/.050))**2)),across=1-ease((abs(s)*.40-.205+lump)/.150);
    const y=TURF-.014+(.084-.007*sin(d*31)*abs(s))*across*(.12+.88*nose);
    g.raw(X0+s*.40,min(-.027,y),-d,.42+.52*across*nose,0,0);
  },false);
  // Cushions tuck themselves in along both edges.
  for(let i=0;i<(home?10:30);i++){
    const s=i%2?1:-1,d=.03+(far-.08)*(i/(home?10:30)),from=g.colors.length;
    cushion(g,X0+s*(.262+.030*rand()),TURF+.016+.014*rand(),-d,.030+.018*rand(),.022+.014*rand(),.030,rand()*TAU,9);
    g.numbers(from,dim);
  }
}

// ----------------------------------------------------------- the room's edge
// The wood has started to grow out over the real floor.
export function foothold(g,l,w,home,x){
  const floor=l.floor-l.y,rand=random(home?911:347),depth=reach(l);
  const tall=X=>.060+.085*abs(X/w)**2+.028*sin(X*8+home*2)+.016*sin(X*19);
  mossBank(g,w,floor,depth,home,rand,{tall,count:24,moss:MOSS,pebble:PEBBLE,stone:0x6a6680,paint:dim});
  // Real bluebells, life size, along the foot of the glass.
  for(let i=0;i<13;i++){
    const X=(i/6-1)*w*.88+(rand()-.5)*.09;
    sprig(g,X,floor+.02,min(depth*.55,.05+.04*rand()),.17+.15*rand()+.10*abs(X/w),(X<0?1:-1)*(1.1+.8*rand()),0,rand());
  }
  settle(g,floor,depth);
  // Two roots reach out of the turf and carry the front of the gangway.
  const from=g.pos.length;
  for(const s of [-1,1]){
    const X=x-.114+s*.105;
    stalk(g,[V(X+s*.075,-.170,.004),V(X+s*.050,-.128,.040),V(X+s*.012,-.072,.066),V(X-s*.014,-.026,.100),V(X-s*.045,-.0170,.135)],[.0125,.0115,.0090,.0070,.0030],8,18,ROOT,0x8a5d4c);
    stalk(g,[V(X+s*.046,-.123,.043),V(X+s*.072,-.080,.050),V(X+s*.084,-.034,.068),V(X+s*.074,-.0150,.098)],[.0070,.0055,.0042,.0018],6,12,ROOT,0x7a5044);
  }
  for(let i=from+2;i<g.pos.length;i+=3)g.pos[i]=max(.0005,g.pos[i]*min(1,l.sill/.21));
}
// Two old roots twist right round the opening. Ivy-small leaves follow them.
export function rim(g,edge,floor,rand){
  const {path,normal,strands}=twine(edge,floor),n=path.length;
  for(const [k,line] of strands.entries()){
    g.tag=ROOT;
    g.cord(line,line.map((_,i)=>.0125+.003*sin((i%(n-1))*.9+k*2)),k?0x6a4238:0x87594a,7);
  }
  for(let i=0;i<n-1;i++){
    const p=path[i],out=normal[i];
    if(rand()<.45&&p.y>-.1){
      g.tag=MOSS;const from=g.colors.length;cushion(g,p.x-out.x*.004,p.y-out.y*.004,.014,.024+.012*rand(),.016+.008*rand(),.010,rand()*TAU,8);
      g.numbers(from,dim);
    }
    // Young flowers hang in from the top of the window.
    if(p.y>.95&&i%3===0)stalkling(g,p,rand);
  }
}
function stalkling(g,p,rand){
  const s=.013+.007*rand(),h=.05+.09*rand(),x=(rand()-.5)*.04,q=V(p.x+x,p.y-h,.016);
  stalk(g,[V(p.x,p.y-.006,.008),V(p.x+x*.2,p.y-h*.5,.016),q],[.0024,.0018,.0016],4,6,STALK);
  bell(g,q,V(x*2,-1,.25),s,{code:.1+.8*rand(),lod:1,turn:rand()*6,still:true});
}
