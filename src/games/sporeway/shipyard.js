import { TAU,paint } from './craft.js';
import { V,ease } from './layout.js';
import { hoop } from './garden.js';
import { widthAt,center,height } from './berths.js';

const {sin,cos,PI,abs,min,max}=Math;

// One cross section for both sockets. Keep a row at every bend in plan
// and elevation, including the two possible ends of the sideways ramp.
export function slice(g,l,wall,{top,rim,belly,depth,edge=()=>0}){
  const length=wall?wall.depth:l.roomLength;
  const rows=[];
  if(wall){
    for(let i=0;i<=10;i++)rows.push(wall.r*(1-cos(i*PI/20)));
    for(let i=10;i>=0;i--)rows.push(length-rows[i]);
  }else{
    for(let i=0;i<=16;i++)rows.push(i*.025);
    rows.push(.13,.34);rows.sort((a,b)=>a-b);
  }
  function at(t,d,h=0){
    const r=wall?.r,b=wall?max(0,r-min(d,length-d)):0;
    const w=wall?wall.width/2-r+Math.sqrt(max(0,r*r-b*b)):widthAt(l.dock,d);
    return V((wall?0:center(l,d)-l.x)+w*t,(wall?0:height(l,d)-l.y)+h,length/2-d);
  }
  // The fraction of the tag carries distance across the living surface.
  const across=[-1,-.94,-.80,-.5,-.12,0,.12,.5,.8,.94,1];
  for(const under of [false,true]){
    g.grid(across.length-1,rows.length-1,(u,v,i,j)=>{
      const t=across[under?across.length-1-i:i],d=rows[j];
      const p=at(t,d,under?-depth*(1-.46*t*t):0);
      g.tag=(under?22:20)+.25*t;
      g.vertex(p.x,p.y,p.z,(under?belly:top)(t,d),.96+.04*cos(37*d+t*3));
    },false);
  }
  // Roll the entire perimeter under, including both cut ends.
  const path=[...across.map(t=>[t,0]),...rows.slice(1).map(d=>[1,d]),
    ...across.slice(0,-1).reverse().map(t=>[t,length]),...rows.slice(1,-1).reverse().map(d=>[-1,d])];
  g.tag=21;
  g.grid(path.length,4,(u,v,i,j)=>{
    const [t,d]=path[i],p=at(t,d,-depth*(1-.46*t*t)*v);
    if(abs(t)===1)p.x+=t*sin(v*PI)*edge(d,t);
    g.vertex(p.x,p.y,p.z,rim[j],.89+.11*sin(67*d+t));
  });
  return {at,length};
}

// Elliptic decks. The two notches always straddle the gangway, even
// when the lane is mirrored. Profiles run from deck centre to keel.
export function bowl(g,rx,rz,rows,n=48){
  g.grid(n,rows.length-1,(u,v,i,j)=>{
    const a=TAU*u,[k,h,col]=rows[j],z=k*rz*cos(a);
    const gate=ease((abs(z+.09)-.064)/.041);
    g.vertex(rx*k*sin(a),h>0?h*gate:h,z,col,.9+.1*cos(a*6));
  });
}

export function* fittings(g){
  // A bank of mist at the bow. Its entire vertical excursion fits above
  // the keel, even where all the wisps bunch together.
  g.tag=10;
  for(let i=0;i<7;i++)g.bean(sin(i*8)*.08,.052+.024*sin(i*13),-.17+i*.063,.112,.080,.102,0xe2f8fa,7,4,0);
  yield;
  g.tag=11;
  g.lathe(.049,.003,-.084,[[0,.039],[.002,.039],[.002,0]],0x351b33,14);
  g.cord(Array.from({length:17},(_,i)=>V(.049+.04*cos(i*PI/8),.005,-.084+.04*sin(i*PI/8))),.004,0xf8ac38,5);
  g.tag=12;
  g.grid(6,10,(u,v)=>{
    const w=2*u-1;
    g.vertex(v,.004*w*w,-.09+w*(.038+.016*sin(v*PI)),abs(w)<.1?0xfbe576:0x96cb50,.84+.16*cos(27*v-abs(w)*3));
  },false);
}

// Turn a garden door towards the room. Keep its own contours and
// handle, reserving the front 1.5 cm for the lock and window.
export function panel(g,make,col,x=.090){
  make(g);
  const door=g.parts[0];
  for(let i=0;i<g.parts.length;i++){
    const j=i*3;
    g.pos[j]-=x;g.pos[j+2]*=-.68;
    g.parts[i]=g.parts[i]===door?25:2;
  }
  g.numbers(0,(_,i)=>g.parts[i]===25?col(g.pos[i*3],g.pos[i*3+1]):[.96,.40,.05]);
}
export function frame(g,col,lip,r=.013){
  for(const [k,z,w,c] of [[1.06,0,r,col],[.98,-.009,.004,lip],[1.14,-.003,.003,col]]){
    const path=hoop(0,k);
    for(const p of path)p.z=z;
    g.tag=k<1?2:0;g.cord(path,w,c,8);
  }
}
export function windowPane(g,y,r,rim){
  g.tag=2;g.bean(0,y,-.013,r,r,.006,0xffc150,12,6);
  // Face the pane towards -Z.
  const line=Array.from({length:25},(_,i)=>V(r*cos(i*PI/12),y+r*sin(i*PI/12),-.018));
  g.tag=0;g.cord(line,.0038,rim,7);
  g.cord([V(0,y-r,-.019),V(0,y+r,-.019)],.0016,rim,5);
  g.cord([V(-r,y,-.019),V(r,y,-.019)],.0016,rim,5);
}
export function keyhole(g,z=.014){
  g.tag=0;g.bean(0,.083,-z,.018,.024,.004,0x542735,12,5);
  g.tag=2;g.bean(0,.089,-z-.004,.006,.006,.002,0xffdc65,10,5);
  g.lathe(0,.079,-z-.004,[[-.009,.006,.002],[.007,.002,.002]],0xffd652,8);
}

// One opaque program per port, including its little bank of MSAA mist.
// Part 2 follows arrivals, 3 moves in the breeze, 6 burns continuously.
// On door vertices the hundreds digit selects the opening wave.
export function finish(u,{surface='',light='',motion=''}){
  const uniforms={...u,call:{value:0},wave:{value:9},fog:{value:0},gang:{value:V()}};
  const mat=paint(uniforms,`
    uniform vec3 gang;
    uniform float call,fog;
    varying float coverage;
  `,`
    float kind=floor(part+.5);
    if(kind>=100.)kind-=100.;
    if(part==11.)p.x*=gang.x;
    if(part==12.){p.y+=gang.z*p.x+.002;p.x=-gang.x*(.048+p.x*gang.y);}
    if(kind==10.){
      if(fog<.01)p=vec3(0.);
      else p.y+=.022*sin(clock*2.+position.z*13.);
    }
    ${motion}
  `,`
    float k=floor(id+.5),across=(id-k)*4.;
    if(k>=100.){
      k-=100.;
      if(wave<1.){
        float d=length(local.xy-vec2(0.,.077))-wave*.19;
        if(d<.004*sin(local.x*146.+local.y*74.))discard;
        c+=vec3(1.,.53,.13)*max(0.,1.-abs(d)*52.);
      }
    }
    ${surface}
  `,{alphaToCoverage:true},'varying float coverage;uniform float wave;',`
    vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
    float key=abs(dot(n,sun)),face=clamp(abs(dot(normalize(normalMatrix*n),normalize(viewDir))),0.,1.);
    float rim=(1.-face)*(1.-face);
    vec3 sky=mix(vec3(.49,.43,.46),vec3(.58,.72,.96),.5+.5*n.y);
    vec3 lux=(sky+key*vec3(.62,.51,.37))*mix(vec3(1.),vec3(.39,.53,.81),night);
    pigment=color*lux+.048*rim;
    if(kind==2.)pigment=color*(.55+.9*call+.30*rim);
    if(kind==6.)pigment=color*(1.14+.42*night+.44*face);
    if(part>=100.)pigment+=color*call*.22;
    coverage=1.;
    if(kind==10.){
      pigment=vec3(.73,.9,.99);coverage=fog*face*.63;
    }
    ${light}
  `);
  mat.fragmentShader=mat.fragmentShader.replace('vec4(c,1.)','vec4(c,coverage)');
  return mat;
}
