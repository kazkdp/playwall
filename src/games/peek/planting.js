import { landscapeKit } from './terrain.js';
import { floor } from './nooks.js';
import { PALM,HOLLOW,MOON,HILL,CLOUD,SNOW,WOOD,MESA,CORAL,KEEP } from './hunt.js';

const {sin,cos,PI,pow}=Math,tau=PI*2;
const cream=0xfff2c6,amber=0xffb629,ice=0xecffff;
const moss=[0x154e46,0x388551,0x80b842,0xcbe968];
const teal=[0x113863,0x127474,0x37b699,0x8fe8b2];
const meadow=[0x3a6a39,0x69962e,0xa5cb39,0xffed79];

// All the small shapes in a thicket share a root. Work in fractions of
// its footprint so the edge details and the hand target travel together.
export function planting(id,beds){
  const kit=landscapeKit(9181+id*311);
  const {rings,quad,random}=kit;
  let part=0,ox,oz,W,H,D;
  function root(x,z,w,h,d){
    ox=x;oz=z;W=w;H=h;D=d;
  }
  function tip(x,y,z,c,l=1){
    return kit.point(ox+x*W,floor+y*H,oz+z*D,c,l*(.65+.42*y+.08*z),part);
  }
  // Banded profiles, with soft key light across the rings and a cool base.
  function form(x,y,z,w,h,d,profile,lean=0,n=14,ripple=0){
    rings(n,profile.length,(j,i,a)=>{
      const [v,r,c,k=1]=profile[j],s=sin(a),b=cos(a);
      const radius=r*(1+ripple*cos(5*a+.7*v));
      return tip(x+v*lean+w*s*radius,y+v*h,z+d*b*radius,c,k*(.87+.26*b-.23*s));
    });
  }
  function bud(c,x,y,z,w,h,d,lean=0,n=10){
    form(x,y,z,w,h,d,[[-1,0,c,.45],[-.74,.67,c,.62],[-.28,.96,c,.83],[.27,.96,c,1.03],[.76,.66,c,1.18],[1,0,c,1.3]],lean,n);
  }
  // A folded blade with a central rib, scalloped margins and a drooping tip.
  function blade(x,y,z,dx,dy,dz,w,palette,curl=.09,cut=0){
    const a=Math.atan2(dx*W,dy*H),u=cos(a)*w,v=-sin(a)*w*W/H;
    let prev;
    for(let j=0;j<=10;j++){
      const t=j/10,b=sin(t*PI),r=pow(Math.max(0,b),.73)*(1+cut*(j%2?-1:.08));
      const cx=x+t*dx+b*dx*.18,cy=y+t*dy+curl*b,cz=z+t*dz;
      const row=[-1,-.12,0,.12,1].map((s,k)=>{
        const col=k===2?palette[3]:palette[j<2?0:j<7?1:2];
        return tip(cx+s*u*r,cy+s*v*r,cz+(.19-.31*Math.abs(s))*r*w,col,[.75,1.03,1.04,.8,1.12][k]);
      });
      if(prev)for(let i=0;i<4;i++)quad(prev[i],prev[i+1],row[i+1],row[i]);
      prev=row;
    }
  }
  function fan(colors,h=1,width=1,n=9){
    for(let i=0;i<n;i++){
      const s=2*i/(n-1)-1;
      blade(.16*s,.01,-.2+.18*(i%2),width*s*.84,h*(.98-.46*s*s-.15*(i%2)),.32+.15*cos(4*i),.29,colors,.064);
    }
    for(let i=-2;i<=2;i++)blade(.07*i,0,.26,.4*i,h*(.46-.063*i*i),.4,.205,colors,.067);
  }
  function flower(x,y,z,r,c,heart=amber,count=7){
    for(let j=0;j<count;j++){
      const a=tau*j/count,s=sin(a),b=cos(a);
      const u=r*.35;
      const left=tip(x+(.61*s-.36*b)*r,y+(.61*b+.36*s)*r*W/H,z+.12*r,c,.95);
      const right=tip(x+(.61*s+.36*b)*r,y+(.61*b-.36*s)*r*W/H,z+.12*r,c,1.2);
      const base=tip(x,y,z,c,.64),mid=tip(x+.63*s*r,y+.63*b*r*W/H,z+.3*r,c,1.41);
      const top=tip(x+s*r,y+b*r*W/H,z+u,c,1.18);
      quad(base,left,top,mid);quad(base,mid,top,right);
    }
    bud(heart,x,y,z+.31*r,.37*r,.37*r*W/H,.21*r,0,8);
  }
  function sprig(palette){
    for(let i=-2;i<3;i++)blade(.04*i,0,0,i*.37,.81-.09*i*i,.25,.21,palette,.13);
  }
  function mushroom(x,y,z,s){
    form(x,y,z,s*.61,s*.8,s*.56,[[0,0,cream],[0,1,0xc08650],[.38,.9,cream],[.8,.71,cream],[1,.83,0xca8157],[1,0,cream]],s*.08);
    const top=y+.72*s;
    form(x+.08*s,top,z,s,s*.3,s*.92,[[-.13,0,0xc77541],[-.04,.96,cream],[.05,1,cream],[.15,.99,0xc51b29],[.53,.85,0xe73330],[.86,.52,0xff6843],[1,0,0xff9b53]],-.08*s,22,.024);
    for(let j=0;j<13;j++){
      const a=j*2.4,b=j%2?.53:.84;
      bud(cream,x+s*(.04+b*sin(a)),top+s*(j%2?.25:.147),z+.92*s*b*cos(a),s*.128,s*.032,s*.105,0,7);
    }
  }
  function stone(x,y,z,w,h,d,c,lean=0){
    form(x,y,z,w,h,d,[[0,0,c],[.04,.82,c,.57],[.46,1,c],[.81,.89,c],[1,.5,c,1.49],[1,0,c]],lean,8,.1);
  }
  function crystal(x,z,w,h,c,lean){
    form(x,.02,z,w,h,.78*w,[[0,0,c],[.04,.96,c,.52],[.74,1,c],[.82,.92,c,1.5],[1,0,ice]],lean,5);
  }
  function pine(tall){
    const green=tall?0x18586b:0x297067;
    for(let j=0;j<4;j++){
      const w=1-.19*j;
      form(.033*j,.05+.194*j,0,w,.38,w*.85,[[0,0,green],[.06,1,green],[.29,.87,green],
        [.33,.9,0xa6c9ec],[.41,.92,ice],[.54,.8,ice],[1,0,ice]],.04,20,.084);
    }
  }
  function bloom(c){
    fan(meadow,.8);
    for(const [x,y,r] of [[-.34,.66,.41],[.22,.79,.47],[.58,.46,.28],[-.59,.3,.26],[.09,.43,.31]]){
      blade(x*.53,0,.03,x*.47,y,.39,.047,meadow,0);
      flower(x,y,.47,r,c,c===cream?amber:0x582536,c===cream?11:6);
    }
  }
  function cover(style){
    switch(style){
      case 'fern':
        fan(moss,.96);
        for(const sign of [-1,1])for(let i=0;i<6;i++){
          const x=sign*(.1+.052*i),y=.09+i*.105;
          blade(x,y,.45,sign*(.53-.053*i),.14,.14,.12,meadow,.043);
        }
        break;
      case 'cap':
        mushroom(0,0,-.09,.98);
        mushroom(-.58,0,.42,.39);mushroom(.68,0,.22,.29);
        break;
      case 'bramble':
      case 'rose':
        fan(moss,.91);
        for(let i=0;i<10;i++){
          const x=.6*sin(i*2.4),y=.52+.285*cos(1.71*i);
          if(style==='rose')flower(x,y,.39+.05*i,.24,0xff5f73,amber,8);
          else for(let j=0;j<3;j++){
            const u=x+.12*sin(j*2.1),v=y+.055*cos(j*2.1);
            bud(0x6340ae,u,v,.53+.11*j,.125,.058,.12);
            bud(0xd4c1ff,u-.036,v+.023,.63+.11*j,.024,.011,.018,0,5);
          }
        }
        break;
      case 'palm':
        for(let i=-3;i<=3;i++)blade(.06*i,0,-.2,.255*i,.97-.053*i*i,.47,.37,moss,.085,.29);
        for(let i=0;i<5;i++)blade(.038*i,.08*i,.41,i%2?.36:-.21,.23,.25,.118,[0xa22437,0xe73b2c,0xff9533,cream],0);
        break;
      case 'conch':
        // Fluted scallop nestled in a bank of smaller shells.
        for(let i=-6;i<=6;i++){
          const s=i/6;
          bud(i%2?0xff936e:0xffc995,.48*s,.45-.085*s*s,.14-.35*s*s,.15,.51-.155*s*s,.26,.48*s,9);
        }
        for(let i=-2;i<=2;i++)bud(cream,.32*i,.12,.42,.25,.16,.36,.06*i);
        break;
      case 'bells':
        fan(teal,.8);
        for(let i=0;i<6;i++){
          const x=.53*sin(i*2.4),y=.84-.069*i;
          blade(.22*x,0,0,x*.78,y,.21,.047,teal,.036);
          form(x,y-.16,.45,.291,.305,.34,[[0,0,0xffacdf],[0,1,cream],[.17,.72,0xf285fa],[.54,.87,0x994ada],[.93,.53,0x5946bb],[1,0,0x4435ae]],.06,15,.11);
          bud(amber,x,y-.17,.52,.09,.054,.1);
        }
        break;
      case 'reed': case 'kelp':
        fan(style==='reed'?teal:[0x122665,0x1768bc,0x45dbd9,ice]);
        for(let i=-2;i<=2;i++){
          const y=.72-.08*i*i+.041*sin(i*4);
          if(style==='reed')bud(0xffcf61,i*.29,y,.42,.107,.119,.09,.038);
          else flower(i*.34,y,.39,.205,0xff7aac);
        }
        break;
      case 'pad':
        fan(teal,.72);
        for(let j=0;j<3;j++)for(let i=-2;i<=2;i++){
          blade(.09*i,.086,.1+j*.22,.4*i,.89-.105*i*i-.19*j,.17,.32,[0xad3c91,0xff74bd,0xffd4df,cream],.036);
        }
        break;
      case 'anemone': case 'fan':
        for(let i=0;i<20;i++){
          const s=sin(2.4*i),h=.89-.27*s*s-.21*i/20;
          const x=.46*s,z=.57*cos(i*2.4);
          const c=style==='fan'?0xff525a:0xa84ec8;
          form(x,0,z,.176,h,.19,[[0,1,0x53237e],[.33,1,c],[.72,.64,c],[1,.79,0xff9894]],.39*s,7);
          bud(style==='fan'?0xffab76:0xffc9fb,x+.39*s,h,z,.144,.069,.16,0,7);
        }
        break;
      case 'grass':fan(meadow,1,1,17);break;
      case 'daisy': bloom(cream);break;
      case 'poppy': bloom(0xff5538);break;
      case 'fir':case 'pine':pine(style==='fir');break;
      case 'drift':
        bud(0xd3e8ff,-.07,.26,0,1,.41,.81,0,16);
        bud(ice,-.17,.53,-.15,.77,.46,.71,.09,16);
        bud(0xf4fdff,.42,.29,.32,.61,.38,.43);
        for(let i=0;i<3;i++)bud(0xc8344d,-.69+.17*i,.26+.068*sin(i*3.9),.59,.114,.053,.12);
        break;
      case 'cumulus':case 'cirrus':
        bud(0xffd5df,-.03,.33,-.07,1,.39,.75,.02,18);
        bud(0xffeaea,.09,.55,-.11,.63,.51,.72,-.04,18);
        bud(0xffe7da,-.53,.44,.18,.48,.34,.61);
        bud(0xfff4e3,.54,.31,.31,.54,.33,.53);
        for(let i=0;i<6;i++)bud(0xffdfdf,.262*i-.69,.15+.07*sin(.91*i),.65,.34,.157,.21);
        for(let i=-2;i<=2;i++){
          const x=i*.33,y=.53-.056*i*i,z=.676;
          const a=tip(x,y+.08,z,cream),b=tip(x+.075,y,z,amber),c=tip(x,y-.08,z,0xee8841);
          const d=tip(x-.075,y,z,amber),m=tip(x,y,z+.11,cream);
          quad(a,b,c,m);quad(a,m,c,d);
        }
        break;
      case 'meteor':
        stone(0,0,-.09,.94,.93,.78,0x74699b,-.14);
        stone(.45,0,.35,.52,.54,.44,0x9c99c5,.06);
        for(let i=0;i<4;i++)crystal(-.69+.21*i,.57,.19,.27+.24*sin(i),0x65deed,-.13);
        break;
      case 'quartz':
        for(let i=-2;i<=2;i++)crystal(i*.235,-.28,.366,.98-.088*i*i,0x8f79fb,.182*i);
        for(let i=-1;i<=1;i++)crystal(i*.37,.34,.298,.53-.16*i*i,0x5edadf,.21*i);
        break;
      case 'prickly':
        for(const [x,y,w,h,s] of [[-.11,.31,.57,.36,-.08],[-.59,.56,.34,.27,-.15],[.51,.41,.41,.28,.2],[.12,.73,.36,.24,.08]]){
          bud(0x369678,x,y,0,w,h,.46,s,15);
          for(let i=0;i<7;i++)bud(cream,x+.54*w*sin(i*2.4),y+.61*h*cos(i*2.4),.379,.024,.017,.024,0,5);
          flower(x+s,y+h*.91,.19,.152,0xff4768);
        }
        break;
      case 'strata':
        for(let i=0;i<6;i++){
          const c=[0x8d382e,0xcc5231,0xf98743,0xbb482d,0xdf652f,0xef8444][i],w=1-.076*i;
          form(.04*i+.05*sin(3*i),i*.163,-.01,w,.18,.93*w,[[0,0,c],[.07,.94,c,.66],[.83,1,c],[1,.95,0xffab63],[1,0,c]],.04*sin(2*i),9,.085);
        }
        break;
      case 'tower':
        for(let j=0;j<5;j++)for(let i=-1;i<=1;i++){
          if(j===4 && i===0)continue;
          form(.63*i+.04*(j%2),j*.2,0,.345,.198,.77,[[0,0,0x574359],[0,.87,0x574359],[.12,1,0x976b78],[.86,1,0xb18b94],[1,.88,0xffceac],[1,0,0xffceac]],0,8);
        }
        for(let j=0;j<12;j++)blade(-.6+.12*j,.84-.05*j,.75,j%2?.2:-.18,-.16,.066,.158,moss,0);
        break;
    }
  }
  // Irregular drifts continue behind the hand-sized clusters. Keep the
  // centre open for the look across the valley and the high-five.
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      const x=side*(.35+.042*j),z=-.43-.11*random(),s=.06+random()*.077;
      root(x,z,s,.066+.13*random(),s*.84);
      if(id===SNOW || id===CLOUD)bud(id===SNOW?0xbad4ff:0xfcd3e0,0,0,0,1.21,1,.91,-.23*side);
      else if(id===MOON)crystal(0,0,.63,.81,0x8177ce,.41*side);
      else if(id===MESA || id===KEEP)stone(0,0,0,.9,.62,.85,id===MESA?0xc95828:0x808166);
      else sprig(id===HOLLOW || id===CORAL?teal:id===HILL?meadow:moss);
    }
  }
  for(const [i,p] of beds.entries()){
    part=i+1;
    root(p.x,p.z,p.width,p.height,p.depth);
    cover(p.style);
  }
  part=0;
  // Continue the terrain across the lip and around both flanks. Low details
  // stay behind after the player sweeps a larger cluster aside.
  const shades=[0xffce84,0x195359,0x7870a8,0x94b733,0xffdede,0xcde6ff,0x548736,0xd66634,0x4965a3,0x478459];
  for(let j=0;j<22;j++){
    const x=(j-10.5)*.047+.029*(random()-.5),a=Math.abs(x),z=-.23-.075*cos(j*1.67);
    const size=.035+.054*random()+Math.max(0,a-.29)*.39;
    root(x,z-.06,size,.013+size*.24,size*.58);
    bud(shades[id],0,.08,0,1,1,.94,.13);
    if(a>.34){
      root(x,z-.154,size,.078+.22*random(),size*.58);
      if(id===MOON || id===MESA)stone(0,0,0,.94,.69,.85,shades[id]);
      else if(id===SNOW || id===CLOUD)bud(shades[id],0,0,0,1.46,.56,1,.09,15);
      else sprig(id===HOLLOW || id===CORAL?teal:id===HILL?meadow:moss);
    }
    if(random()<.35)continue;
    root(x,-.132-.05*random(),.013+.027*random(),.026+.055*random(),.017);
    if(id===MOON || id===MESA || id===PALM || id===SNOW || id===CLOUD || id===CORAL){
      bud(j%3 || id!==CORAL?shades[id]:0xffae96,0,.05,0,1,.35,.75);
    }else{
      sprig(id===HOLLOW?teal:id===HILL?meadow:moss);
      if(j%3===1)flower(0,.77,.41,.41,id===KEEP?0xff7589:cream);
    }
  }
  const g=kit.geometry();
  g.setAttribute('coverId',g.attributes.kind);
  g.deleteAttribute('kind');
  return g;
}
