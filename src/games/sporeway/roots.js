import { Clay,TAU,paint,random } from './craft.js';
import { V,ease } from './layout.js';

const {sin,cos,PI}=Math;
const BARK=3,MOSS=4,HOLLOW=5;
const oak=0xe3c4a3;

// Build the same arch into the trunk and its dark return. The open
// seam of each trunk ring follows the doorway up to the crown.
function hollow(g,x,z,side,home){
  const r=home?.096:.124,shoulder=home?.101:.084,rise=home?.104:.135;
  const rings=[[-.37,0],[-.06,0],[0,r],[shoulder,r]];
  for(let i=1;i<=10;i++){
    const a=PI*i/20;
    rings.push([shoulder+rise*sin(a),i===10?0:r*cos(a)]);
  }
  for(const y of [.25,.3,.36,.43,.55,.72,.93,1.25,1.66,2.3])rings.push([y,0]);
  g.tag=BARK;
  g.grid(44,rings.length-1,(u,v,i,j)=>{
    const [y,gap]=rings[j];
    const lean=ease((y-.32)/(home?.83:.53));
    const radius=.258+.102*(1-ease((y+.12)/.46))-(home?.064:.143)*lean;
    const cut=Math.asin(gap/radius),a=cut+(TAU-2*cut)*u;
    const ridge=(.015*sin(7*a+y*3)+.009*sin(12*a-y*6))*ease(Math.abs(sin(a))*2);
    const dx=(radius+ridge)*sin(a);
    // Keep a broad flat seat for the carved surround and window frames.
    const dz=Math.min(0,(radius+ridge)*cos(a)-radius+.065);
    const inset=lean*(home?.17:.38);
    g.vertex(x+dx+side*lean*(home?.155:.46),y,z+dz-inset,oak,
      (.81+.19*cos(a*7+y*3))*(home?1:.76));
  },false);

  const arch=[V(x+r,-.008,z)];
  for(let i=3;i<14;i++)arch.push(V(x+rings[i][1],rings[i][0],z));
  for(let i=12;i>=3;i--)arch.push(V(x-rings[i][1],rings[i][0],z));
  arch.push(V(x-r,-.008,z));
  g.tag=HOLLOW;
  // Close the last sector below the centre of the fan as well. Looking
  // down through the arch otherwise reveals the far wall of the tree.
  g.grid(arch.length,3,(u,v,i,j)=>{
    const p=arch[i],back=j===3;
    g.vertex(back?x:p.x,back?.065:p.y,z-[0,.06,.19,.21][j],0x49242a,[.46,.21,.066,.018][j]);
  });
  // A solid floor reaches beyond the last plank, even on a short lane.
  g.grid(1,1,(u,v)=>g.vertex(x+(2*u-1)*r,-.003,z-.22*v,0x503120,.37-.35*v),false);
  g.tag=0;
  g.cord(arch,.012,home?0xe29a43:0x64331f,9);
  const archRoot=arch.map((p,i)=>V(x+(p.x-x)*1.26,p.y*1.15,z+.005+.007*sin(i*.65)));
  g.tag=BARK;
  g.cord(archRoot,archRoot.map((_,i)=>.029+.004*sin(i*2.7)),oak,10);
}

function tuft(g,x,y,z,r,rand){
  g.tag=MOSS;
  g.bean(x,y,z,r*1.12,r*.41,r*.87,0x699137,11,6,.18);
  g.tag=0;
  for(let j=0;j<5;j++){
    const a=rand()*TAU;
    g.leaf(x,y+r*.3,z,a,.68*r,.21*r,r*(.4+.54*rand()),j%2?0xb6cf46:0x528630);
  }
  if(rand()<.38){
    const tip=V(x+.27*r,y+1.39*r,z+.18*r);
    g.cord([V(x,y,z),V(x+.04*r,y+.9*r,z),tip],.0017,0xbb9e39,4);
    g.bean(tip.x,tip.y,tip.z,.004,.007,.004,0xffc844,6,4);
  }
}

// A fluted buttress under the landing. Its moss rolls over the edge in
// three dimensions and its two front roots meet the timber stringers.
function footing(g,x,side,home,rand){
  const cx=x-side*.097,depth=home?.36:.61;
  g.tag=BARK;
  const rings=[[-1.82,.53],[-.91,.64],[-.54,.86],[-.34,1],[-.17,1.04],[-.093,.98],[-.066,.78],[-.066,0]];
  g.grid(36,rings.length-1,(u,v,i,j)=>{
    const a=u*TAU,[y,r]=rings[j],rib=r*(1+.068*sin(a*5+y*3)+.054*sin(a*8));
    g.vertex(cx+.398*side*rib*sin(a)-side*.07*y,y,
      Math.min(-.024,-depth-.069+depth*rib*cos(a)),oak,.19+.58*v);
  });
  for(const sign of [-1,1]){
    const X=x-side*.116+sign*.14;
    g.cord([V(X,-.082,-.092),V(X+sign*.025,-.19,-.112),
      V(X+sign*.083,-.36,-.2),V(cx,-.67,-depth)],[.06,.082,.091,.105],oak,10);
  }
  for(let i=0;i<19;i++){
    const a=TAU*(i+.67*rand())/19;
    const X=cx+side*.355*sin(a),Z=-depth-.107+(depth-.036)*cos(a);
    const r=.042+rand()*.068;
    // Keep leaves and flower stems below the deck wherever it overhangs.
    const under=Math.abs(X-x+side*.116)<.25+r;
    tuft(g,X,under?-.018-1.42*r:-.098-.058*rand(),Z,r,rand);
  }
}

function grove(g,x,z,side,home,rand,lamp,windowpane){
  for(const sign of [-1,1]){
    const dx=sign*side;
    g.tag=BARK;
    g.cord([V(x+.045*dx,.42,z-.164),V(x+.176*dx,.222,z-.072),
      V(x+.238*dx,.02,z-.025),V(x+.32*dx,-.102,z+.002)],
      [.106,.069,.056,.038],oak,12);
    tuft(g,x+.211*dx,.048,z+.007,.057,rand);
    if(home){
      const X=x+dx*.112,Y=.32+sign*.009;
      g.tag=0;
      g.cord([V(X,Y,z-.07),V(X,Y,z+.007)],.057,0x67341a,17);
      windowpane(g,X,Y,z+.009,.054);
      // A small wooden sill ties the outer frame back into the bark.
      g.cord([V(X-.062,Y-.054,z+.022),V(X+.062,Y-.054,z+.022)],.009,0xab5c27,8);
    }
  }
  if(home){
    // Shelf fungi form a shallow, scalloped awning over the windows.
    for(let i=-3;i<=3;i++){
      const y=.414-.005*i*i;
      g.tag=0;
      const front=z-.041-.006*i*i;
      g.bean(x+.06*i,y-.012,front,.082,.019,.128,0xf3b566,13,5,.07);
      g.bean(x+.06*i,y,front,.086,.032,.131,i%2?0xbc4821:0xd66027,13,6,.08);
      tuft(g,x+.06*i,y+.026,front+.04,.05,rand);
    }
    const X=x-side*.223;
    g.tag=0;
    g.cord([V(X,.22,z-.063),V(X,.22,z+.095),V(X,.179,z+.095)],.005,0x754128,6);
    lamp(g,X,.119,z+.095,1.14);
  }else{
    // A root curves over the shady upstream entrance. Keep the arch
    // open all the way to the threshold where the queue appears.
    g.tag=BARK;
    g.cord([V(x+side*.34,.59,z-.24),V(x+side*.14,.402,z-.078),
      V(x-side*.065,.344,z-.025),V(x-side*.254,.245,z-.065),
      V(x-side*.41,-.097,z-.19)],[.148,.116,.084,.071,.113],oak,16);
    // Grow a continuous patch along the old root, tapering into the bark
    // at both ends. A few leaves sprout where the moss is thickest.
    const bed=[],width=[];
    for(let i=0;i<=18;i++){
      const t=i/18;
      const p=V(x+side*(.21-.54*t),.409-.23*t*t+.009*sin(t*19),z-.059+.052*sin(PI*t));
      bed.push(p);
      width.push(.008+(.033+.024*rand())*sin(PI*t));
      if(i===4||i===8||i===13)tuft(g,p.x,p.y+.022,p.z,.051,rand);
    }
    g.tag=MOSS;
    g.cord(bed,width,0x58772b,9);
  }
}

// The same local material coordinates stay anchored when the landing
// changes height. Use the bark on the curved sides as well as the face.
export function rootBank(parent,x,home,u,test,art,lamp,windowpane){
  const g=new Clay(),side=Math.sign(x),z=home?-.184:-.706;
  const rand=random(home?701:921);
  hollow(g,x,z,side,home);
  grove(g,x,z,side,home,rand,lamp,windowpane);
  footing(g,x,side,home,rand);
  const material=paint({...u,bark:art.bark,moss:art.moss},'','',`
    float tag=floor(id+.5);
    float sun=.5+.5*sin(local.x*15.+sin(local.y*21.+local.z*17.)+local.y*8.+clock*.19);
    if(tag==${BARK}.){
      vec3 p=local*vec3(1.42,1.1,1.42);
      vec3 front=texture2D(bark,p.xy+.47).rgb;
      vec3 sideWood=texture2D(bark,p.zy+.18).rgb;
      vec3 grain=mix(front,sideWood,smoothstep(.32,.82,abs(n.x)));
      c*=grain*vec3(1.2,1.55,2.03)*(.65+.48*sun);
      c+=vec3(.028,.012,.005)*rim;
    }
    if(tag==${MOSS}.){
      vec2 p=vec2(local.x-local.z*.68,local.y*3.5+local.z*1.4);
      vec2 uvMoss=vec2(.12,.29)+vec2(.76,.16)*abs(fract(p)*2.-1.);
      vec3 tuft=texture2D(moss,uvMoss).rgb;
      c=(c*.26+tuft*.84)*(.38+.45*sun+.65*max(0.,n.y));
    }
    if(tag==${HOLLOW}.)c=pigment;
    if(tag==2.)c=pigment*(.87+welcome*1.36+village*.25+.04*sin(clock*3.));
    if(tag==${MOSS}.)c*=mix(vec3(1.),vec3(.47,.64,.86),night);
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,'uniform sampler2D bark,moss; uniform float village,veil;');
  const mesh=g.mesh(parent,material);
  mesh.name=home?'Lantern tree':'Root hollow';
  return mesh;
}
