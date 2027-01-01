import { V,clamp,ease } from './layout.js';
import { Clay,TAU,random,spline } from './craft.js';
import { WIDE,crest } from './wheels.js';
import { BARK,CAP,CUT,DEW,GREEN,HULL,LAMP,PETAL,SEED,barkSkin,blend,limb,tuft } from './joinery.js';
import { blade,button,moss } from './parts.js';

// More things for wheels.js to turn that are not flowers: starfish, moths,
// pine cones, honeycomb and slices of geode. Each fills a clay with its body.
// daisies.js lays the same path over all of them.
const bump=(x,w)=>Math.exp(-x*x/w/w);
// Keep a surface under the path wherever the path runs over it.
function under(f,x,z,y,clear=.006){
  const t=Math.hypot(x,z)/f.reach;
  for(const a of ways(f)){
    const along=x*Math.sin(a)+z*Math.cos(a),off=Math.abs(x*Math.cos(a)-z*Math.sin(a));
    if(along>-.02)y+=(Math.min(y,crest(f.look,Math.min(1,t))-clear)-y)*(1-ease((off-WIDE*.97)/.016));
  }
  return y;
}
const ways=f=>[-f.bend*f.side,Math.PI+f.bend*f.side];
// How far a point is from the middle of the path, across it.
const clearOf=(f,x,z)=>Math.min(...ways(f).map(a=>x*Math.sin(a)+z*Math.cos(a)>0?Math.abs(x*Math.cos(a)-z*Math.sin(a)):9));

const seas=[[0xd9481f,0xff9a4a,0xfff0c4],[0x6a3bb0,0xb98aee,0xffe3f4],[0xc42a62,0xff8a9c,0xfff3d6]];
export function starfish(g,f,rand){
  const R=f.reach*.97,[deep,light,pale]=seas[f.i%3],turn=f.bend*f.side;
  const arm=a=>{const k=Math.abs(Math.cos((a+turn)*2.5));return R*(.36+.64*k**1.7)*(1+.02*Math.sin(a*3+f.i))};
  const high=(a,t)=>{const k=Math.abs(Math.cos((a+turn)*2.5));return -.004+.016*(1-t**2.2)*(.55+.45*k)+.006*bump(Math.sin((a+turn)*2.5),.16)*(1-t)*t*3};
  // Plump arms with a ridge down each, over a pale belly.
  g.tag=HULL;g.grid(140,16,(u,v)=>{const a=u*TAU,t=Math.sin(v*Math.PI/2),r=arm(a)*t,x=r*Math.sin(a),z=r*Math.cos(a);g.vertex(x,under(f,x,z,high(a,t)),z,blend(light,deep,t*1.15-.15),.98-.18*t*t)});
  g.grid(140,6,(u,v)=>{const a=u*TAU,r=arm(a)*(1-v),x=r*Math.sin(a),z=r*Math.cos(a);g.vertex(x,under(f,x,z,high(a,1))-.014*Math.sin(Math.min(1,v*2)*Math.PI/2),z,pale,.55+.2*(1-v))});
  // Rows of knobs: big ones along the ridges, small ones all over.
  for(let k=0;k<5;k++)for(let i=1;i<15;i++){const a=(k*TAU/5)-turn,r=R*(.07+.90*i/15),x=r*Math.sin(a),z=r*Math.cos(a),s=.0058-.0030*i/15;if(clearOf(f,x,z)<WIDE+s)continue;g.tag=SEED;g.bean(x,high(a,r/arm(a))+.001,z,s,s*.72,s,pale,9,6,.05)}
  for(let i=0;i<230;i++){const a=i*2.39996,t=.15+.80*Math.sqrt((i+.5)/230),r=arm(a)*t,x=r*Math.sin(a),z=r*Math.cos(a),s=.0016+.0014*rand();if(clearOf(f,x,z)<WIDE+s+.001)continue;g.tag=SEED;g.bean(x,high(a,t)+.0004,z,s,s*.7,s,i%3?light:pale,6,4,0)}
  // Little round suckers fringe the edge.
  for(let i=0;i<110;i++){const a=i/110*TAU,r=arm(a)*.985,x=r*Math.sin(a),z=r*Math.cos(a);if(clearOf(f,x,z)<WIDE+.004)continue;g.tag=CAP;g.bean(x,high(a,1)-.005,z,.0028,.0024,.0028,pale,6,4,0)}
}
const wings=[[0x0a2f8c,0x1f9be8,0x9ff0ff,0x0a1030],[0xb83a08,0xff9a1f,0xffe08a,0x24100c],[0x6a1a86,0xe85fc0,0xffd0f0,0x1e0a2c]];
export function moth(g,f){
  const R=f.reach,[deep,mid,light,dark]=wings[f.i%3],axis=ways(f)[0];
  // Four wings either side of the path, which runs along its back.
  for(const side of [-1,1])for(const [turn,len,wide,lift,hind] of [[.98,1.02,.62,.016,0],[2.05,.86,.60,.006,1]]){
    const base=axis+side*turn;
    g.tag=PETAL;
    g.grid(44,40,(u,v)=>{
      const q=u*2-1,t=v,edge=1-(hind?.050:.035)*Math.cos(q*15)*ease((t-.6)/.3)+(hind?.10*bump(q-.35,.20):0);
      const spread=q*wide*(.35+.65*ease(t*1.5)),r=(.010+(R*len-.010)*t*(1-.20*Math.abs(q)**3))*edge,a=base+spread;
      const x=r*Math.sin(a),z=r*Math.cos(a);
      const vein=bump(Math.sin(q*9.4),.10)*ease(t*4),rim=ease((t-.80)/.06)+ease((Math.abs(q)-.90)/.05),eye=Math.hypot((t-.60)*1.5,(q-.10)*.72);
      let c=blend(blend(light,mid,t*2.4),deep,(t-.45)/.5);
      // Soft edges, so the pattern stays smooth between the points.
      const ink=(col,k)=>{c=blend(c,col,k)},disc=(r,col)=>ink(col,ease((r-eye)/.05+.5));
      ink(dark,vein*1.2*(1-ease((.26-eye)/.06)));
      disc(.215,light);disc(.165,dark);disc(.110,mid);disc(.045,0xffffff);
      ink(dark,Math.min(1,rim));ink(0xfff8e6,ease((.040-Math.abs(t-.90))/.022)*ease((Math.abs(Math.sin(q*12))-.62)/.25));
      const y=-.002+lift*Math.sin(Math.min(1,t*1.1)*Math.PI*.6)+.010*t*t*(hind?-.6:1)-.004*Math.abs(q)*t+.0022*vein;
      g.vertex(x,under(f,x,z,y),z,c,.78+.22*t);
    },false);
  }
  // A furry collar beside the button, and two feathered feelers.
  g.tag=SEED;for(let i=0;i<90;i++){const a=i*2.4,r=.018+.016*((i*.618)%1),x=r*Math.sin(a),z=r*Math.cos(a);g.cord([V(x*.7,.009,z*.7),V(x,.0135+.0015*Math.sin(i),z),V(x*1.25,.0125,z*1.25)],[.0016,.0012,.0004],i%3?light:mid,4)}
  for(const d of [-1,1]){
    const a=axis+d*.62,p=spline([V(.02*Math.sin(a),.008,.02*Math.cos(a)),V(.055*Math.sin(a),.030,.055*Math.cos(a)),V(.085*Math.sin(a+d*.18),.040,.085*Math.cos(a+d*.18)),V(.100*Math.sin(a+d*.40),.036,.100*Math.cos(a+d*.40))],7);
    g.tag=SEED;g.cord(p,p.map((_,i)=>.0016-.0008*i/p.length),dark,6);g.bean(p.at(-1).x,p.at(-1).y,p.at(-1).z,.0034,.0034,.0034,mid,9,6,0);
    for(let i=5;i<20;i++)for(const k of [-1,1]){const e=p[i],l=.011*Math.sin(i/21*Math.PI);g.cord([e,V(e.x+k*l*Math.cos(a),e.y+.003,e.z-k*l*Math.sin(a))],[.0008,.0003],light,3)}
  }
}
export function cone(g,f,rand){
  const R=f.reach*.97;
  // Woody scales in the two spirals of a real cone, seen from above.
  g.tag=BARK;g.grid(60,8,(u,v)=>{const a=u*TAU,r=R*.90*(1-v);g.vertex(r*Math.sin(a),-.022-.014*Math.sin(v*Math.PI/2),r*Math.cos(a),0x5a3820,.5+.3*(1-v))});
  const n=84;
  for(let i=n-1;i>=0;i--){
    const a=i*2.39996+f.i,t=Math.sqrt((i+3)/(n+3)),r1=R*(.16+.84*t),len=R*(.20+.20*t),wide=.011+.024*t*Math.min(1,R/.2),tone=rand();
    const s=Math.sin(a),c=Math.cos(a),y0=.010-.030*t*t;
    g.tag=CUT;
    for(const face of [0,1])g.grid(8,8,(u,v)=>{
      const q=u*2-1,w=wide*(.42+.58*Math.sin(Math.PI*Math.min(1,.12+.66*v)))*(v>.82?Math.sqrt(Math.max(.05,1-((v-.82)/.19)**2)):1)*q,r=r1-len+len*v;
      const x=r*s+w*c,z=r*c-w*s,thick=.0065*ease((v-.45)/.4)*(1-.5*q*q);
      const y=y0-.012*(1-v)+.008*v*v-(face?thick+.0035:-.0032*bump(q,.30)*v);
      const tip=ease((v-.70)/.22);
      g.vertex(x,under(f,x,z,y,.0065+(face?.004:0)),z,face?0x8a5228:blend(blend(0xa8652f,0xd08a48,tone),0xffe6b4,tip),(face?.6:.74+.40*v)*(1-.10*Math.abs(q)));
    },false);
    // A bead of resin on a few of the tips.
    if(i%9===4){const x=r1*.97*s,z=r1*.97*c;if(clearOf(f,x,z)>WIDE+.006){g.tag=LAMP;g.bean(x,y0+.010,z,.0040,.0034,.0040,0xffb02e,10,7,0)}}
  }
}
export function comb(g,f,rand){
  const R=f.reach*.97,k=.0205,wax=0xf4b93c,pale=0xffe49a,corner=i=>i/6*TAU+Math.PI/6;
  for(let q=-9;q<=9;q++)for(let p=-9;p<=9;p++){
    const X=k*Math.sqrt(3)*(p+q/2),Z=k*1.5*q,r=Math.hypot(X,Z);if(r>R-k*.55)continue;
    const near=clearOf(f,X,Z),edge=r>R-k*2.1,deepness=.018+.004*rand(),top=x=>-.0005-.010*(x/R)**2+.0016*(rand()-.5);
    const h=top(r),pose=(rad,y,i,col,s)=>{const a=corner(i),x=X+rad*Math.sin(a),z=Z+rad*Math.cos(a);g.vertex(x,under(f,x,z,y,.007),z,col,s)};
    // Six walls with a rounded lip, then whatever is inside.
    const kind=near<WIDE-.004?3:edge?rand()<.45?0:3:Math.floor(rand()*3.4);
    g.tag=CAP;g.grid(6,7,(u,v,i,j)=>{const [rad,y,col,s]=[[.985,-deepness,0xb9731c,.7],[1.0,-.003,wax,.9],[.965,.0006,pale,1],[.900,.0010,pale,1],[.845,-.0004,pale,.96],[.820,-.0040,wax,.80],[.80,-.0100,0xc87e1e,.62],[.78,-deepness+.002,0x8a4c12,.5]][j];pose(k*rad,h+y,i,col,s)});
    if(kind<2){
      // Honey, lit from within, with a skin that climbs the wall a little.
      g.tag=LAMP;g.grid(6,3,(u,v,i,j)=>pose(k*[.82,.72,.4,0][j],h-.0050-[0,.0016,.0024,.0026][j],i,[0xe08a10,0xf09a18,0xffb22a,0xffc040][j],1));
      if(kind===1){g.tag=DEW;g.bean(X+.004,h-.0062,Z-.005,.0034,.0009,.0022,0xfff6d8,8,4,0)}
    }else if(kind===2){
      // Capped with wax, slightly domed and dimpled.
      g.tag=CAP;g.grid(18,4,(u,v)=>{const a=u*TAU,r=k*.80*(1-v),x=X+r*Math.sin(a),z=Z+r*Math.cos(a);g.vertex(x,under(f,x,z,h-.0030+.0042*Math.sin(v*Math.PI/2)+.0006*Math.sin(a*5+v*7),.007),z,v>.6?0xffe2a0:0xf0b856,.86+.14*v)});
    }else{g.tag=BARK;g.grid(6,1,(u,v,i)=>pose(k*.80*(1-v),h-deepness+.003,i,0x6e3a10,.6))}
  }
}
const stones=[[0x2b1a6e,0x7a4fd6,0xd9c6ff,0xf4ecff],[0x0b4a5e,0x1fa6b0,0xbdf4ea,0xf0fffb],[0x7a1740,0xe0527e,0xffcfd8,0xfff4f2]];
export function geode(g,f,rand){
  const R=f.reach*.96,[dark,mid,light,white]=stones[f.i%3],edge=a=>1+.035*Math.sin(a*3+f.i)+.018*Math.sin(a*7+1)+.010*Math.sin(a*13);
  // A rough crust, then agate: rings that follow the wander of the edge.
  const skin=barkSkin(0x4f4a48,0x8f8880,f.i*2+1,.10);
  g.tag=BARK;g.grid(84,7,(u,v,_,j)=>{const a=u*TAU,[k,c,s]=skin(a,j*2),r=R*edge(a)*[.985,1.01,1.0,.97,.90,.74,.45,0][j]*(j&&j<6?k*1.04:1),x=r*Math.sin(a),z=r*Math.cos(a);g.vertex(x,under(f,x,z,[.0006,-.003,-.012,-.022,-.030,-.036,-.038,-.038][j]),z,c,s)});
  // Wide and narrow rings by turns, clear in places and milky in others.
  const rings=[[0,0x8f8880],[.03,white],[.055,light],[.07,mid],[.15,dark],[.19,mid],[.20,white],[.215,mid],[.30,light],[.34,white],[.36,dark],[.375,light],[.39,dark],[.50,mid],[.56,light],[.575,white],[.60,mid],[.74,dark],[.80,light],[.83,white],[.86,mid],[1,dark]];
  const hue=d=>{let i=1;while(i<rings.length-1&&rings[i][0]<d)i++;const [p,c]=rings[i-1],[q,e]=rings[i];return blend(c,e,ease((d-p)/(q-p)))};
  g.tag=CAP;g.grid(110,96,(u,v)=>{
    const a=u*TAU,t=1-v,r=R*t*(1+(edge(a)-1)*t**.7),x=r*Math.sin(a),z=r*Math.cos(a);
    const d=clamp(v+(.020*Math.sin(a*4+v*9+f.i)+.012*Math.sin(a*9-v*17))*Math.sin(v*Math.PI),0,1);
    g.vertex(x,under(f,x,z,.0012-.0015*v),z,hue(d),.95+.05*Math.sin(a*40+v*6));
  });
  // Crystals crowd the crust on either side of the path, all faces flat.
  const gem=(x,y,z,h,w,lean,dir)=>{
    const top=V(x+h*Math.sin(lean)*Math.sin(dir),y+h*Math.cos(lean),z+h*Math.sin(lean)*Math.cos(dir)),low=V(x,y-.004,z),axis=top.clone().sub(low).normalize(),p=V(1,0,0).cross(axis).normalize(),q=axis.clone().cross(p),neck=low.clone().lerp(top,.74);
    const at=(c,r,i)=>{const a=i/6*TAU;return c.clone().addScaledVector(p,r*Math.sin(a)).addScaledVector(q,r*Math.cos(a))};
    for(let i=0;i<6;i++){
      const s=.74+.30*((i*5)%6)/5,a=at(low,w*.82,i),b=at(low,w*.82,i+1),c=at(neck,w,i),d=at(neck,w,i+1);
      g.tag=i%3?CAP:LAMP;
      g.grid(1,1,(u,v)=>{const e=v?u?d:c:u?b:a;g.vertex(e.x,e.y,e.z,v?light:mid,s)},false);
      g.grid(1,1,(u,v)=>{const e=v?top:u?d:c;g.vertex(e.x,e.y,e.z,v?white:light,s*1.06)},false);
    }
  };
  for(const s of [1,-1])for(let i=0;i<19;i++){
    const a=ways(f)[0]+s*(Math.PI/2+(rand()-.5)*1.7)+f.bend*f.side*.5,t=.70+.24*rand(),x=R*t*Math.sin(a),z=R*t*Math.cos(a),w=.0045+.0060*rand();
    if(clearOf(f,x,z)<WIDE+.016)continue;
    gem(x,0,z,w*(3.2+2.6*rand()),w,.15+.50*rand(),a+(rand()-.5));
  }
}
export const bodies={starfish,moth,cone,comb,geode};
// What each of them stands on.
export function pillar(f,floor){
  const g=new Clay(),rand=random(907+f.i*41),{x,z}=f.c,top=f.c.y-.016,h=top-floor,p=[],look=f.look;
  const sway=look==='geode'?.006:.026;
  for(let k=0;k<=30;k++){const t=k/30,b=Math.sin(t*Math.PI)*sway;p.push(V(x+b*Math.sin(f.i*2.2+t*2),floor+h*t,z+b*Math.cos(f.i*2.2+t)))}
  const at=(a,r,y)=>V(x+r*Math.sin(a),y,z+r*Math.cos(a));
  if(look==='starfish'){
    // Branching coral, every tip pale and beaded.
    const [deep,light]=seas[(f.i+1)%3],skin=(a,i)=>{const k=Math.abs(Math.sin(a*6+i*.7)*Math.sin(i*1.1+a*2));return [.94+.10*k,blend(deep,light,.25+.5*k),.70+.32*k]};
    g.tag=HULL;limb(g,p,p.map((_,i)=>.017+.015*(1-ease(i/7))+.012*ease((i-24)/6)),22,skin);
    for(let i=0;i<9;i++){
      const o=p[4+i*2],a=i*2.4+f.i,l=.07+.045*rand(),q=spline([o,V(o.x+l*.55*Math.sin(a),o.y+l*.35,o.z+l*.55*Math.cos(a)),V(o.x+l*.85*Math.sin(a+.2),o.y+l*1.05,o.z+l*.85*Math.cos(a+.2))],7);
      limb(g,q,q.map((_,j)=>.0112-.0050*j/q.length),12,skin);const e=q.at(-1);g.bean(e.x,e.y,e.z,.0076,.0076,.0076,0xfff0dc,11,7,.05);
      const b=q[7],r=spline([b,V(b.x+.025*Math.sin(a+1.2),b.y+.018,b.z+.025*Math.cos(a+1.2)),V(b.x+.032*Math.sin(a+1.3),b.y+.046,b.z+.032*Math.cos(a+1.3))],6);limb(g,r,r.map((_,j)=>.0076-.0026*j/r.length),10,skin);g.bean(r.at(-1).x,r.at(-1).y,r.at(-1).z,.0058,.0058,.0058,0xfff0dc,10,6,.05);
    }
    // Ribbons of weed, pebbles and two shells at its foot.
    for(let i=0;i<9;i++){const a=i*.7+f.i,o=at(a,.05+.03*rand(),floor),l=.16+.12*rand();g.tag=GREEN;g.grid(4,18,(u,v)=>{const q=(u*2-1)*.011*Math.sin(Math.PI*(.06+.9*v)),b=.030*Math.sin(v*6+i)*v;g.vertex(o.x+b*Math.sin(a)+q*Math.cos(a),o.y+l*v,o.z+b*Math.cos(a)-q*Math.sin(a),i%2?0x2f9a6a:0x7fbf4a,.6+.4*v)},false)}
    for(let i=0;i<12;i++){const a=i*2.4,o=at(a,.045+.06*rand(),floor+.005);g.tag=HULL;g.bean(o.x,o.y,o.z,.014*(.6+rand()*.6),.009,.012,[0xd8cdbb,0xb9ada0,0xf0dcc0][i%3],10,6,.12)}
    for(const [a,r] of [[1.1,.085],[3.9,.095]]){const o=at(a+f.i,r,floor+.004);g.tag=HULL;g.grid(30,10,(u,v)=>{const b=(u-.5)*2.5,w=.030*v*(1+.03*Math.cos(u*TAU*8));g.vertex(o.x+w*Math.sin(b),o.y+.014*Math.sin(v*2.6)+.0016*Math.cos(u*TAU*8)*v,o.z+w*Math.cos(b),blend(0xffe9d6,light,v*.9),.72+.28*Math.abs(Math.cos(u*Math.PI*8)))},false)}
    return g;
  }
  if(look==='geode'){
    // A spire of dark rock in steps, with crystals growing in its cracks.
    const [dark,mid,light]=stones[f.i%3],rock=(a,i)=>{const k=Math.abs(Math.sin(Math.round(a*7/TAU*2)/2*2.3+Math.floor(i/5)*1.7+f.i));return [.80+.26*k,blend(0x3d3a42,0x86808a,k),.60+.42*k]};
    g.tag=BARK;limb(g,p,p.map((_,i)=>.030+.030*(1-ease(i/9))+.012*ease((i-25)/5)),14,rock);
    for(let i=0;i<15;i++){const o=p[2+Math.floor(i*1.6)],a=i*2.4+f.i,r=.030,w=.007+.006*rand(),l=.030+.030*rand(),e=V(o.x+(r+l)*Math.sin(a),o.y+l*.75,o.z+(r+l)*Math.cos(a)),s=V(o.x+r*.5*Math.sin(a),o.y,o.z+r*.5*Math.cos(a));g.tag=i%3?CAP:LAMP;g.cord([s,s.clone().lerp(e,.72),e],[w,w*.95,.0004],i%2?light:mid,5)}
    for(let i=0;i<9;i++){const a=i*2.4+f.i,o=at(a,.055+.045*rand(),floor+.006);g.tag=BARK;g.bean(o.x,o.y,o.z,.022,.016,.020,i%2?0x5d5862:0x7d7882,7,5,.2);if(i%3===0){g.tag=CAP;g.cord([o,V(o.x+.012*Math.sin(a),o.y+.045,o.z+.012*Math.cos(a))],[.0085,.0004],i%2?light:dark,5)}}
    moss(g,10,i=>at(i*2.4,.06+.03*rand(),floor+.006),rand,.9);return g;
  }
  // A young trunk for the rest, dressed after its kind.
  const skin=look==='comb'?barkSkin(0x5a3a1c,0xb07a3a,f.i*3,.12):look==='cone'?barkSkin(0x4a2c1c,0xa0663c,f.i*3+1,.16):barkSkin(0x54602a,0x8fae48,f.i*3+2,.08);
  g.tag=look==='moth'?GREEN:BARK;limb(g,p,p.map((_,i)=>.0155+.017*(1-ease(i/7))+.010*ease((i-25)/5)),20,skin);
  if(look==='cone'){
    // Sprays of needles.
    for(let i=0;i<7;i++){
      const o=p[5+i*3],a=i*2.4+f.i,l=.085+.03*rand(),q=spline([o,V(o.x+l*.6*Math.sin(a),o.y+.022,o.z+l*.6*Math.cos(a)),V(o.x+l*Math.sin(a),o.y+.050,o.z+l*Math.cos(a))],7);
      g.tag=BARK;g.cord(q,q.map((_,j)=>.0050-.0028*j/q.length),0x7a5334,7);
      g.tag=GREEN;for(let j=0;j<46;j++){const e=q[2+Math.floor(j/46*(q.length-3))],b=j*2.4,n=.030+.010*rand();g.cord([e,V(e.x+n*(.55*Math.sin(a)+.75*Math.sin(b)*Math.cos(a)),e.y+n*.75*Math.cos(b)+.006,e.z+n*(.55*Math.cos(a)-.75*Math.sin(b)*Math.sin(a)))],[.0013,.0003],[0x3f7a34,0x5f9a40,0x2f6a3a][j%3],3)}
    }
    for(const a of [1,3.4]){const o=at(a+f.i,.095,floor+.018);g.tag=CUT;for(let j=0;j<40;j++){const b=j*2.4,t=j/40,r=.022*Math.sin(Math.PI*(.12+.8*t)),s=V(o.x+r*.4*Math.sin(b),o.y-.016+.040*t,o.z+r*.4*Math.cos(b));g.leaf(s.x,s.y,s.z,b,r*.9+.004,.0065,.005,j%2?0xa86c3c:0xc98d56)}}
  }else if(look==='comb'){
    // Wax runs down from above, and honey hangs at the ends.
    for(let i=0;i<11;i++){const a=i/11*TAU,l=.03+.085*rand(),s=.0175+.006*rand(),q=[];for(let j=0;j<=9;j++){const t=j/9,c=p[30-Math.min(28,Math.floor(t*l/h*30))];q.push(V(c.x+(s+.008*(1-t))*Math.sin(a),top+.004-l*t,c.z+(s+.008*(1-t))*Math.cos(a)))}g.tag=CAP;g.cord(q,q.map((_,j)=>.0062-.0026*j/9+(j>7?.0016:0)),i%2?0xf4b93c:0xffd673,8);const e=q.at(-1);g.tag=LAMP;g.bean(e.x,e.y-.004,e.z,.0050,.0068,.0050,0xffb02e,10,7,0)}
    for(let i=0;i<7;i++)blade(g,p[4+i*3],i*2.4+f.i,.060+.02*rand(),.019,i%2?0x7fae37:0x5f9630);
  }else for(let i=0;i<9;i++){
    // Broad leaves, and buds still shut.
    blade(g,p[3+i*3]??p.at(-2),i*2.4+f.i,.085+.03*rand(),.025,[0x5e9430,0x7fae37,0x4f8a3a][i%3],{rise:.7,fall:.85});
    if(i%3===1){const o=p[6+i*2],a=i*2.4+1,e=V(o.x+.05*Math.sin(a),o.y+.055,o.z+.05*Math.cos(a));g.tag=GREEN;g.cord(spline([o,V(o.x+.035*Math.sin(a),o.y+.018,o.z+.035*Math.cos(a)),e],6),.0032,0x7fae37,7);g.tag=PETAL;g.bean(e.x,e.y+.010,e.z,.0095,.0150,.0095,wings[f.i%3][1],12,8,.06)}
  }
  button(g,at(2.2+f.i,.075,floor),.95,2);
  tuft(g,x,floor,z,rand,.95);return g;
}
