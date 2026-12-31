import { walk } from './acorn-village.js';
import { promenade,passage } from './homeward.js';
import { Clay,TAU,paint,random } from './craft.js';
import { V,ease } from './layout.js';
import { mushroomHome,groundMaterial } from './mushroom-home.js';
import { mossVolume } from './moss.js';
import { dapple } from './glen-light.js';
import { BARK,MOSS,HOLLOW,BLADE,CLOVER,oak,forestFloor } from './forest.js';

const {sin,cos,PI}=Math;

// A tall mortise cut into a fixed trunk. The short sliding surround
// behind the cut can visit every dock height in the glen.
function trunk(g,x,z,side,floor){
  const bottom=-.206,top=.246,r=.133;
  const rings=[];
  for(let i=0;i<=6;i++)rings.push([floor+(bottom-.038-floor)*i/6,0]);
  const sill=rings.length;
  rings.push([bottom,r],[top-.125,r]);
  for(let i=1;i<=8;i++){
    const a=PI*i/16;
    rings.push([top-.125+.125*sin(a),i===8?0:r*cos(a)]);
  }
  const crown=rings.length-1;
  for(const y of [.048,.127,.232,.361,.54,.74,1,1.32,1.92])rings.push([top+y,0]);
  g.tag=BARK;
  g.grid(38,rings.length-1,(u,v,i,j)=>{
    const [y,gap]=rings[j];
    const lean=ease((y-top)/.8);
    const foot=1-ease((y-floor)/(.14-floor));
    const radius=.257+.246*foot+.039*(1-ease((y+.17)/.61))-.059*lean;
    const cut=Math.asin(gap/radius),a=cut+(TAU-2*cut)*u;
    const k=ease((Math.min(a,TAU-a)-cut)*1.47);
    const ridge=(.022*sin(8*a+y*3)+.016*sin(13*a-y*5))*k;
    const dx=(radius+ridge)*sin(a);
    const dz=Math.min(0,(radius+ridge)*cos(a)-radius+.063);
    const inset=lean*.11;
    g.vertex(x+dx+side*lean*.183,y,z+.012+dz-inset,oak,
      (.76+.19*cos(a*8+y*3))*(.57+.43*ease((y-floor)*2.4)));
  },false);
  // Wood cheeks and a rolled brow make a deep shadow around the lift.
  const arch=[];
  for(let i=sill;i<=crown;i++)arch.push(V(x+rings[i][1],rings[i][0],z+.012));
  for(let i=crown-1;i>=sill;i--)arch.push(V(x-rings[i][1],rings[i][0],z+.012));
  g.cord(arch,.019,oak,9);
  for(const dir of [-1,1]){
    const d=side*dir;
    const s=x+d*(r+.06);
    g.cord([V(x+d*.123,top+.212,z-.118),V(s,top-.084,z-.081),
      V(s+d*.035,bottom-.03,z-.04),V(s+d*.15,floor,z-.12)],
      [.113,.07,.088,.144],oak,11);
  }
}

function entrance(g,x,z){
  const r=.096,shoulder=.101,rise=.104;
  const arch=[V(x+r,-.008,z)];
  for(let i=0;i<=20;i++){
    const a=PI*i/20;
    arch.push(V(x+r*cos(a),shoulder+rise*sin(a),z));
  }
  arch.push(V(x-r,-.008,z));
  // Fill the part of the slot above and below the current opening.
  // The surround slides just inside the bark, hidden at either end.
  g.tag=BARK;
  g.grid(arch.length-1,1,(u,v,i)=>{
    const p=arch[i];
    const X=i===0?.19:i===arch.length-1?-.19:(p.x-x)*.19/r;
    const y=i===0||i===arch.length-1?p.y:.51;
    g.vertex(v?x+X:p.x,v?y:p.y,z,0xbb8855,.68);
  },false);
  g.grid(1,1,(u,v)=>g.vertex(x+(u*2-1)*.19,-.315+v*.307,z,oak,.5),false);
  g.tag=HOLLOW;
  // Close the last sector below the centre of the fan as well. Looking
  // down through the arch otherwise reveals the far wall of the tree.
  g.grid(arch.length,3,(u,v,i,j)=>{
    const p=arch[i],back=j===3;
    g.vertex(back?x:p.x,back?.065:p.y,z-[0,.06,.19,.21][j],0x693722,[.52,.29,.092,.032][j]);
  });
  // A solid floor reaches beyond the last plank, even on a short lane.
  g.grid(1,1,(u,v)=>g.vertex(x+(2*u-1)*r,-.003,z-.22*v,0x503120,.37-.35*v),false);
  g.tag=0;
  g.cord(arch,.012,0xe29a43,9);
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

// Lanterns and windows live on the tree. They do not follow the lift.
function groveDetails(g,x,z,side,rand,lamp,windowpane){
  for(const sign of [-1,1]){
    const X=x+sign*side*.109,Y=.332+sign*.008;
    g.tag=0;
    g.cord([V(X,Y,z-.067),V(X,Y,z+.018)],.063,0x583328,16);
    windowpane(g,X,Y,z+.021,.051);
    g.cord([V(X-.062,Y-.054,z+.039),V(X+.062,Y-.054,z+.039)],.009,0x724226,8);
  }
  // A moss covered branch shades both casements.
  const points=[];
  for(let j=-6;j<=6;j++)points.push(V(x+.043*j,.453-.0021*j*j,z+.004-.0018*j*j));
  g.tag=BARK;
  g.cord(points,points.map((p,j)=>.044+.012*sin(j*1.45)),oak,10);
  for(let i=0;i<points.length;i+=2){
    const p=points[i];
    tuft(g,p.x,p.y+.035,p.z,.055+.011*rand(),rand);
  }
  const X=x-side*.223;
  g.tag=0;
  g.cord([V(X,.226,z-.063),V(X,.226,z+.097),V(X,.178,z+.097)],.006,0x754128,6);
  lamp(g,X,.117,z+.097,1.14);
  // Bracket fungi hug the outer bark in small uneven groups.
  for(let i=0;i<4;i++){
    const r=[.053,.032,.041,.018][i];
    const X=x-side*(.214+sin(i*2.7)*.042),Y=.264-.058*i;
    g.tag=0;
    g.bean(X,Y-.004,z+.008,r*1.25,r*.2,r,0xe3bf74,11,4,.14);
    g.bean(X,Y+.003,z+.008,r*1.26,r*.28,r,0xb75d24,11,4,.14);
  }
}
export function lookout(inside,x,lamp){
  const side=Math.sign(x);
  const path=promenade(0,Math.abs(x));
  for(const point of path)point.x*=side;
  const start=inside.parts.length;
  walk(inside,path,.116,.029,{braces:true,far:true});
  inside.parts.fill(0,start);
  passage(inside,path,0,0x758931);
  const tip=path.at(-1);
  inside.tag=BARK;
  inside.cord([V(x,.023,-.493),path[8].clone().add(V(0,-.113,0)),
    tip.clone().add(V(0,-.045,0))],[.072,.042,.025],oak,8);
  inside.tag=0;
  inside.cord([tip,tip.clone().add(V(0,-.078,0))],.004,0x97512b,5);
  lamp(inside,tip.x,tip.y-.102,tip.z,.69);
}

// Shaded paint and contact light in local coordinates, shared across
// the threshold. Stencilling applies only behind the opening.
function patina(u,art,test,x,side,planted=false){
  return paint({...u,bark:art.bark,moss:art.moss},'uniform float wind; uniform vec3 nod;',`
    if(part>=${CLOVER}.)p+=nod*((part-${CLOVER}.)*2.5);
    if(part==${BLADE}.){
      float a=clock*1.2+p.x*2.3+p.z;
      p.x+=(.003+.009*wind)*sin(a);
      p.y+=.003*cos(a*.72);
    }
  `,`
    float tag=floor(id+.5);
    float shade=.5+.5*sin(local.x*9.+sin(local.y*14.+local.z*9.)+local.y*7.+clock*.16);
    float sun=max(0.,dot(n,normalize(vec3(${-side}.,1.4,.6))));
    vec3 dusk=mix(vec3(1.),vec3(.47,.64,.86),night);
    if(tag==${BARK}.){
      vec3 p=local*vec3(1.03,.94,1.03);
      p.x+=.024*sin(p.y*7.+p.z*5.);
      vec3 front=texture2D(bark,p.xy+.47).rgb;
      vec3 flank=texture2D(bark,p.zy+.18).rgb;
      vec3 grain=mix(front,flank,smoothstep(.32,.82,abs(n.x)));
      float value=dot(grain,vec3(.48,.42,.1));
      vec3 chestnut=mix(vec3(.043,.023,.019),vec3(.46,.242,.093),min(1.,value*1.84));
      chestnut+=grain*vec3(.044,.058,.03);
      c=chestnut*pigment.r*(.47+.54*sun+.34*shade)*dusk;
      c+=vec3(.017,.026,.023)*(1.-sun)+vec3(.055,.035,.003)*rim;
      ${planted?`
      vec3 frontMoss=texture2D(moss,p.xy*1.58).rgb;
      vec3 sideMoss=texture2D(moss,p.zy*1.58).rgb;
      vec3 growth=mix(frontMoss,sideMoss,smoothstep(.32,.82,abs(n.x)));
      float cover=smoothstep(.11,.86,pigment.b+growth.g*.23);
      c=mix(c,growth*vec3(.45,.63,.74)*(.62+.45*sun)*dusk,cover);
      `:''}
    }
    if(tag==${MOSS}.){
      vec3 p=local*1.58;
      vec3 turf=texture2D(moss,p.xz).rgb;
      vec3 slope=texture2D(moss,vec2(p.x+.46*p.z,p.y-.43*p.z)).rgb;
      vec3 bed=mix(slope,turf,smoothstep(.18,.82,abs(n.y)));
      float porch=1.-smoothstep(.09,.43,abs(local.x-(${(x-side*.116).toFixed(6)})));
      float shelter=porch*(1.-smoothstep(-.21,.08,local.y))*(1.-smoothstep(.06,.88,abs(local.z)));
      vec3 bounce=mix(vec3(.57,.84,1.18),vec3(1.22,1.04,.76),sun);
      c=bed*pigment*bounce*(.48+.58*sun+.37*shade)*(1.-.46*shelter)*dusk;
      c+=vec3(.004,.025,.019)*(1.-sun);
    }
    if(tag>=${BLADE}.)c=mix(c,pigment*(.89+.38*shade)*dusk,.54);
    if(tag==${HOLLOW}.)c=pigment;
    if(tag!=2. && tag!=${HOLLOW}.){
      float patchLight=sunlight(local.xz,clock,wind);
      c*=.91+.33*patchLight;
      c+=vec3(.074,.054,.009)*patchLight*max(0.,n.y)*(1.-night);
    }
    ${planted?`
      // The two windows and lamp spill amber light onto nearby bark.
      vec3 lightPos=local-vec3(${x.toFixed(5)},.332,-.164);
      lightPos.x=abs(lightPos.x)-.109;
      float panes=max(0.,1.-length(lightPos)*6.9);
      vec3 torch=local-vec3(${(x-side*.223).toFixed(5)},.151,-.087);
      float lamp=max(0.,1.-length(torch)*4.6);
      c+=vec3(.66,.198,.021)*(panes*panes+lamp*lamp)*(.33+.61*welcome);
    `:''}
    if(tag==2.){
      float window=step(.27,local.y);
      float gate=local.x<${x.toFixed(5)}?1.:10.;
      float lit=mix(1.,max(weather.w,smoothstep(gate-.86,gate,weather.z)),window);
      vec2 uv=vec2(abs(local.x-(${x.toFixed(5)}))-.109,local.y-.332);
      uv.x+=.016*v.x;
      float drape=smoothstep(.017,.033,abs(uv.x)+.36*uv.y);
      float room=1.-window*(.55*drape+.33*smoothstep(.013,.025,-uv.y));
      c=mix(vec3(.044,.033,.017),pigment*room*(1.02+welcome*1.36+village*.25+.04*sin(clock*3.)),lit);
    }
    if(tag==${MOSS}. || tag==${BARK}.){
      float roll=.5+.5*sin(6.*local.x+4.*local.z+.34*clock);
      float fog=smoothstep(.09,.66,-local.z)*(1.-smoothstep(-.64,-.03,local.y));
      c=mix(c,vec3(.72,.79,.56),fog*(.18+.21*roll)*weather.y);
    }
    c*=mix(vec3(1.),vec3(1.08,.91,.72),harvest);
    c=mix(c,vec3(.58,.69,.71),veil);
  `,test,'uniform sampler2D bark,moss; uniform float village,veil,wind;'+dapple);
}

export function rootBank(grove,verge,recess,dock,l,x,home,u,test,art,lamp,windowpane,plant){
  const side=Math.sign(x),z=-.184;
  const rand=random(home?701:921);
  const inside=new Clay(),outside=new Clay(),lift=new Clay();
  if(home){
    trunk(inside,x,z,side,l.floor-l.y);
    groveDetails(inside,x,z,side,rand,lamp,windowpane);
    lookout(inside,x,lamp);
  }
  const hill=forestFloor(inside,outside,l,x,home,rand,plant);
  if(!home)u={...u,growth:{value:mossVolume()}};
  const planted=inside.mesh(grove,home?patina(u,art,test,x,side,true):groundMaterial(u,l,test));
  planted.name='Planted bank';
  outside.mesh(verge,home?patina(u,art,{},x,side):groundMaterial(u,l,{})).name='Room moss';
  if(!home)return {planted,hill,...mushroomHome(recess,dock,l,u,test)};
  entrance(lift,x,z);
  for(const dir of [-1,1]){
    const X=x-side*.116+dir*.14,Z=-.129;
    lift.tag=0;
    lift.cord([V(X,-.061,Z),V(X,-.327,Z)],[.039,.034],0x73472d,9);
    for(const y of [-.13,-.142])lift.cord([V(X,y,Z),V(X,y+.009,Z)],.041,0xdeb67c,9);
  }
  const gate=lift.mesh(recess,patina(u,art,test,x,side));
  gate.name='Lantern tree';
  return {gate,planted,hill};
}
