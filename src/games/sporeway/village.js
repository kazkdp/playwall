import { BufferAttribute } from 'three';
import { Clay,paint,TAU } from './craft.js';
import { sculpt } from './mushrooms.js';
import { V } from './layout.js';

// Roof, eaves, wall and leaf. A platform grown out of the side of the
// doorstep keeps the walking lane and all the distant outings clear.
const colours=[
  [0xf25d8e,0xffb4a2,0x638779,0x218278],
  [0xd66c16,0xffcf4b,0x9e4e27,0xb27a2c],
  [0x6452be,0xd0aaff,0x9386b3,0x487e61],
  [0xffcd4a,0xfff7cf,0xa89451,0x879a35],
  [0xbd3427,0xffbf66,0xb46b43,0x638333],
  [0x4abdd9,0xc9fdff,0x5989ac,0x4996b6],
];
const bark=0x673e36,honey=0xffc251,light=0xffee9d;
export const stageFor=visits=>Math.min(10,visits+1);

// Tag = visit * 10 + motion. The latest addition wakes as the ripple
// passes. Other lamps and faces follow it. No transparent light shells.
export function villageLight(u,test){
  return paint(u,`attribute vec4 pivot;
    uniform float latest,opening,away;`,`
    float visit=floor(part*.1),kind=mod(part,10.);
    float age=opening-(visit==latest?.39:1.08);
    float awake=smoothstep(0.,.5,age);
    float flush=awake*(1.-smoothstep(.6,1.65,age));
    float wave=sin(clock*8.+pivot.x*9.);
    if(kind==2.){
      p.x+=.013*sin(clock*3.+p.x*6.)*awake*pivot.x;
      p.z+=.023*cos(clock*4.+p.x*8.)*awake*pivot.x;
    }
    if(kind==3.||kind==4.){
      if(kind==4.){
        float a=-awake*(2.1+.56*wave);
        p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xy-pivot.xy)+pivot.xy;
      }
      p.y+=awake*.002*wave;
      if(pivot.w>0.&&pivot.w==away)p=vec3(0.);
    }
    if(kind==5.)p.z+=.044*awake*sin(clock*3.)*pivot.x;
  `,'',test,'',`
    float key=max(0.,dot(norm,normalize(vec3(sunPath.x-.38,.85,.52))));
    pigment*=vec3(.58,.51,.55)+.22*norm.y+key*vec3(.58,.55,.43);
    pigment*=mix(vec3(1.),vec3(.61,.72,.94),night);
    if(kind==0.){
      float grain=sin(251.*local.y+sin(183.*local.x+67.*local.z));
      pigment*=.9+.1*grain;
      pigment+=vec3(.12,.054,.016)*max(0.,-norm.y);
    }
    pigment+=color*flush*.83;
    if(kind==1.)pigment=color*(.18+awake*(1.42+.14*wave+norm.y*.46)+flush)*vec3(1.,.81,.57);
  `);
}

// Bake a few real distant bodies into the one bank draw. Keep the right
// luggage, discard unused variants, give the waving arm its shoulder pivot.
function neighbour(g,pivots,r,x,y,z,visit,size,angle){
  const body=sculpt(r.rare?'red':r.type,false,r.rare),offset=g.parts.length;
  const c=Math.cos(angle),s=Math.sin(angle),k=size*.001;
  const shoulder=r.rare?27:r.type==='chanterelle'?35:r.type==='puff'?22.71:27;
  for(let i=0;i<body.parts.length;i++){
    const j=i*3,part=body.parts[i],bag=part===6||part>=12&&part<19;
    const load=r.pack===4?1.33:r.pack===1?.81:1;
    let a=body.pos[j],b=body.pos[j+1],d=body.pos[j+2];
    if(bag&&part!==12){a*=load;b=(b-21)*load+21;d-=4*(load-1)}
    g.tag=visit*10+(part===3?4:3);
    g.raw(x+(a*c+d*s)*k,y+b*k,z+(d*c-a*s)*k,body.colors[j],body.colors[j+1],body.colors[j+2]);
    pivots.push(x-12*k*c,y+shoulder*k,z+12*k*s,r.rare);
  }
  for(let i=0;i<body.index.length;i+=3){
    const tag=body.parts[body.index[i]],load=r.pack;
    if(tag>=17||!load&&(tag===6||tag>=12)||tag===13&&load===3||
      tag===14&&load!==2&&load!==4||tag===15&&load!==3||tag===16&&load!==4)continue;
    for(let j=0;j<3;j++)g.index.push(offset+body.index[i+j]);
  }
}
export function* village(bank,u,test,map,x,deep,v){
  const g=new Clay(),pivots=[],[roof,trim,wall,leaf]=colours[map],latest=stageFor(v.visits);
  const z=deep?-.37:-.205,at=x-.52;
  const round=map===1||map===5?6:14;
  function pivot(weight=()=>0){
    while(pivots.length<g.parts.length*4)pivots.push(weight(g.pos[pivots.length/4*3+1]),0,0,0);
  }
  function lamp(visit,a,b,d,r){
    g.tag=visit*10;
    g.lathe(a,b,d,[[0,r*.3],[.022,r*.24],[.026,r],[.034,r*.83]],bark,6);
    g.tag++;
    g.bean(a,b+.04,d,r,r*1.24,r,light,6,3);
    g.tag--;
    g.lathe(a,b+.048,d,[[0,r],[.004,r*1.2],[.012,0]],trim,7);
  }
  function house(visit,a,b,d){
    g.tag=visit*10;
    g.lathe(a,b,d,[[0,.074],[.012,.092],[.026,.088],[.085,.086],[.113,.077],[.14,.072]],wall,round,.035);
    // Rolled petals, comb ridges, bell skirts, a seed puff, spotted
    // toadstools and a faceted snow cap. Light underneath each eave.
    const ribs=[8,6,7,12,5,6][map],wave=[.017,.002,.024,.006,.008,.002][map];
    const spread=[.115,.103,.119,.103,.126,.095][map];
    g.grid(map===1?12:map===5?18:36,6,(t,f,i,j)=>{
      const r=t*TAU,lobes=Math.cos(r*ribs);
      const w=[.064,spread,spread+.004,spread*.94,.075,.042,0][j]*(1+(map===0?.068:.033)*lobes);
      const h=[.119,.11,.117,.132,.163,.188,.197][j]+wave*lobes*(1-f);
      g.vertex(a+w*Math.sin(r),b+h,d+w*Math.cos(r),j<3?trim:roof,
        (.82+.27*lobes)*[.4,.86,1.28,.76,.98,1.1,1.2][j]);
    });
    if(map===4)for(let i=0;i<10;i++){
      const r=i*2.4,w=i%2?.048:.081;
      g.bean(a+w*Math.sin(r),b+(i%2?.184:.158),d+w*Math.cos(r),.01,.006,.01,0xffefc2,5,2);
    }else if(map===5){
      for(let i=0;i<9;i++){
        const r=TAU*i/9;
        g.cord([V(a+.095*Math.sin(r),b+.114,d+.095*Math.cos(r)),
          V(a+.095*Math.sin(r),b+.098-.008*Math.cos(i*4),d+.095*Math.cos(r))],[.006,0],0xb9faff,4);
      }
    }else if(map===3){
      for(let i=0;i<15;i++){
        const r=i*2.4,w=.073*Math.sqrt(i/15),y=b+.232-.043*i/15;
        const tip=V(a+w*Math.sin(r),y,d+w*Math.cos(r));
        g.cord([V(a,b+.17,d),tip],.0015,trim,3);
        g.bean(tip.x,y,tip.z,.012,.006,.012,trim,4,2);
      }
    }else for(let i=0;i<ribs;i++)g.leaf(a,b+.197,d,i*TAU/ribs,.062,.019,map===0?.023:-.02,trim);
    const h=b+.074;
    const opening=map===1?6:14;
    g.bean(a,h,d+.079,.053,.06,.021,bark,opening,5);
    g.tag++;
    g.bean(a,h,d+.088,.044,.051,.017,honey,opening,6);
    g.tag--;
    g.cord([V(a-.058,h-.035,d+.109),V(a-.04,h-.035,d+.11),V(a+.04,h-.035,d+.11),
      V(a+.058,h-.035,d+.109)],[.003,.009,.009,.003],trim,8);
    g.cord([V(a,h-.032,d+.106),V(a,h+.05,d+.106)],.003,bark,4);
    g.cord([V(a-.045,h,d+.106),V(a+.045,h,d+.106)],.003,bark,4);
  }
  // The two porch seats sit beside the door itself, on the existing shelf.
  for(const r of v.residents)if(r.rare){
    const side=r.rare%2?-1:1;
    neighbour(g,pivots,r,x+.151*side,.002,deep?-.493:-.032,1,1,-side*.23);
    yield;
  }
  lamp(1,x-.19,0,-.079,.014);
  lamp(1,x+.19,0,-.079,.014);
  if(latest>=2){
    g.tag=20;
    g.cord([V(x-.155,-.027,-.13),V(at+.12,-.053,z),V(at-.12,-.024,z)],[.036,.049,.025],wall,9);
    g.lathe(at,0,z,[[-.07,.05,.034],[-.036,.18,.09],[-.018,.24,.14,wall],[-.008,.24,.14,trim],
      [0,.226,.13],[.002,.139,.086],[.002,0]],leaf,32,.035);
    for(let i=0;i<16;i++){
      const r=i*TAU/22;
      g.cord([V(at+.046*Math.sin(r),-.066,z+.034*Math.cos(r)),V(at+.157*Math.sin(r),-.046,z+.084*Math.cos(r)),
        V(at+.228*Math.sin(r),-.016,z+.13*Math.cos(r))],[.006,.004,.001],wall,4);
      g.leaf(at+.206*Math.sin(r),-.012,z+.12*Math.cos(r),r,.038,.017,.014*Math.sin(5*r),leaf);
    }
    house(2,at-.05,0,z-.018);
  }
  yield;
  const locals=v.residents.slice(4).filter(r=>!r.rare);
  if(latest>=3&&locals.length){
    pivot();
    neighbour(g,pivots,locals.at(-1),at-.05,.043,z+.086,3,.92,.22);
    yield;
  }
  if(latest>=4){
    g.tag=40;
    const end=V(x-.22,.192,z+.025);
    g.cord([V(end.x,0,z+.025),V(end.x-.015,.11,z+.025),end],.006,bark);
    const line=t=>V(at+.3*t,.17+.022*t-.046*Math.sin(t*Math.PI),z+.025);
    g.cord(Array.from({length:15},(_,i)=>line(i/14)),.0025,honey,4);
    pivot();g.tag=42;
    for(let i=0;i<4;i++){
      const a=at+.065+.05*i,h=line((a+.019-at)/.3).y;
      g.grid(5,4,(t,f)=>g.vertex(a+.039*t,h-(i%2?.052:.038)*f+.003*Math.cos(t*TAU),z+.025+.005*Math.sin(8*t+f),
        f===.75?light:i%2?trim:roof,.86+.2*Math.cos(8*t)),false);
      g.bean(a+.019,h+.003,z+.025,.004,.01,.004,honey,4,2);
    }
    pivot(y=>Math.max(0,(.15-y)*15));
  }
  if(latest>=5){
    g.tag=50;
    g.lathe(at-.245,-.018,z-.06,[[-.042,0],[0,.151],[.022,.144],[.022,0]],leaf,14,.035);
    house(5,at-.25,.005,z-.088);
  }
  if(latest>=6){
    g.tag=60;
    const a=at+.124;
    g.cord([V(a-.06,0,z),V(a-.06,.13,z),V(a-.043,.162,z),V(a,.17,z),V(a+.043,.162,z),
      V(a+.06,.13,z),V(a+.06,0,z)],.006,wall,7);
    for(let i=0;i<7;i++)g.leaf(a+(i-3)*.016,.163,z,i*2.4,.029,.014,.014,leaf);
    pivot();g.tag=65;
    for(const side of [-1,1])g.cord([V(a+.037*side,.16,z),V(a+.037*side,.053,z)],.0025,honey,4);
    g.bean(a,.05,z,.052,.008,.028,trim,8,4);
    pivot(y=>(.16-y)/.11);
  }
  yield;
  if(latest>=7)for(let i=0;i<8;i++)lamp(7,at+.19-i*.066,0,z+.10-.012*i*i/8,.008);
  if(latest>=8&&locals.length>1){
    pivot();
    neighbour(g,pivots,locals[0],at-.21,.005,z+.052,8,1,1.15);
    yield;
  }
  if(latest>=9){
    g.tag=90;
    g.cord([V(at-.29,.19,z),V(at-.15,.23,z),V(at,.2,z)],.0025,honey,4);
    for(let i=0;i<8;i++){
      const a=at-.274+.035*i,b=.217-.01*Math.abs(3.5-i);
      g.tag=91;g.bean(a,b,z,.01,.015,.01,i%2?trim:honey,6,3);
    }
  }
  if(latest>=10){
    g.tag=100;
    const a=at-.142,d=z+.079;
    g.lathe(a,0,d,[[0,.026],[.03,.012],[.034,.052],[.042,.051],[.043,0]],trim,12);
    for(let i=0;i<11;i++){
      const r=.031*(1-i/12);
      g.bean(a+r*Math.sin(i*2.4),.05+.002*i,d+r*Math.cos(i*2.4),.011,.01,.011,i%2?0xf0492b:0xffac18,6,4);
    }
  }
  pivot();
  const opening={value:0},away={value:0};
  const mesh=yield* g.pourInto(bank,villageLight({...u,latest:{value:latest},opening,away},test));
  mesh.geometry.setAttribute('pivot',new BufferAttribute(new Float32Array(pivots),4));
  mesh.name='Village';
  return s=>{
    opening.value=s.phase==='open'?s.elapsed:s.phase==='enter'?1.2+s.elapsed:10;
    const guest=s.folk[2];
    away.value=guest?.rare&&!guest.inside?guest.rare:0;
  };
}
