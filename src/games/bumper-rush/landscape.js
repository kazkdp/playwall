import {
  BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, PlaneGeometry, SRGBColorSpace,
} from 'three';
import { paint, PI } from './paint.js';

export function random(seed) {
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}

// The sky is the only flat layer. The valley itself has overlapping banks,
// facets and rooftops so its silhouettes change as you lean at the glass.
function evening(world) {
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=768;
  const g=canvas.getContext('2d'), next=random(999);
  const sky=g.createLinearGradient(0,80,0,484);
  for(const [k,c] of [[0,'#384682'],[.29,'#8664a6'],[.51,'#ed8694'],[.69,'#ffb287'],[.91,'#ffdf9e'],[1,'#f7a285']])
    sky.addColorStop(k,c);
  g.fillStyle=sky;
  g.fillRect(0,0,2048,768);
  const glow=g.createRadialGradient(915,302,36,915,302,276);
  glow.addColorStop(0,'#fff58cde');glow.addColorStop(.43,'#ffce7544');glow.addColorStop(1,'#ffdb8400');
  g.fillStyle=glow;g.fillRect(0,0,2048,768);
  const oval=(x,y,w,h,c)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);g.fill();
  };
  oval(915,302,46,46,'#fff4bb');
  for(let j=0;j<27;j++) {
    const x=next()*2048,y=109+next()*228,r=16+next()*56;
    if(Math.abs(x-915)<150 && y>240) continue;
    const color=y<218?'#dc82a1':'#ffd59d';
    for(let i=0;i<6;i++) {
      const h=r*(.075+.24*next());
      oval(x+r*(i-2)*.31,y-h*.6,r*.44,h,color);
    }
    oval(x,y,r*1.62,4,'#ffdaa1');
    oval(x+r*.53,y+8,r*.83,1.4,'#ffe7ac');
  }
  for(let i=0;i<6;i++) oval(872+next()*82,312+i*6,27+next()*68,1.2,'#ffe9ac');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  const skyMesh=new Mesh(new PlaneGeometry(24,9),new MeshBasicMaterial({map,toneMapped:false}));
  skyMesh.position.z=-10.7;
  world.add(skyMesh);
}

// Colour is baked at the vertices, including light on west-facing slopes.
function ridges(world) {
  const xyz=[], rgb=[], c=new Color(), next=random(457);
  function face(a,b,d,color) {
    c.setHex(color);
    for(const pt of [a,b,d]) {
      xyz.push(...pt);
      rgb.push(c.r,c.g,c.b);
    }
  }
  const layers=[
    [-9.1,1.5,0xe69691,0xffc09c,0xffe1b0],
    [-7.8,1.17,0xb67287,0xeb9791,0xffcca1],
    [-6.5,.74,0x856488,0xbb7c8f,0xeaa08e],
  ];
  for(const [z,h,shade,sun,snow] of layers) {
    for(let i=-12;i<=12;i++) {
      const x=i*.81+.38*next(),y=h*(.39+.65*next())*Math.min(1,.24+Math.abs(x)*.33);
      const depth=z+next()*.48;
      const summit=[x,y,depth], left=[x-1.46,-.48,depth],right=[x+1.46,-.48,depth];
      const edge=[x+.42*next(),-.48,depth+.45];
      face(left,edge,summit,sun);
      face(edge,right,summit,shade);
      if(y<.61) continue;
      const a=[x-.34,y-(y+.48)*.34/1.46,depth+.006];
      const b=[x+.32,y-(y+.48)*.32/1.46,depth+.006];
      const tip=[x+.07,y-.43,depth+.22];
      face(a,tip,[x,y,depth+.006],snow);
      face(tip,b,[x,y,depth+.006],sun);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
  const mesh=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  world.add(mesh);
}

export function pine(p,x,y,z,h,green) {
  p.drum(0x593947,x,y+h*.22,z,h*.052,h*.44,0,h*.038,5);
  p.drum(green,x,y+h*.48,z,h*.28,h*.51,0,.002,7);
  p.drum(green,x,y+h*.74,z,h*.20,h*.54,0,.002,7);
}
export function maple(p,x,y,z,h,color) {
  p.drum(0x593645,x,y+h*.26,z,h*.09,h*.54,0,h*.066,6);
  p.ball(color,x,y+h*.67,z,.32*h,.38*h,.29*h,7);
  p.ball(color,x-.19*h,y+h*.53,z,.24*h,.26*h,.23*h,6);
}

function cottage(p,x,y,z,k,roof) {
  p.box(0xeeb575,x,y+.065*k,z,.195*k,.13*k,.145*k);
  for(const side of [-1,1]) {
    p.box(roof,x+side*.055*k,y+.174*k,z,.148*k,.024*k,.184*k,-side*.67);
    p.box(0x7a4351,x+side*.053*k,y+.075*k,z+.074*k,.044*k,.05*k,.008*k);
    p.box(0xffdb85,x+side*.053*k,y+.075*k,z+.079*k,.031*k,.042*k,.006*k,0,false);
  }
  p.box(0xffd391,x,y+.13*k,z,.128*k,.128*k,.143*k,PI/4);
  p.box(0x6c3541,x,y+.036*k,z+.077*k,.032*k,.072*k,.009*k);
  p.box(0xa74c46,x+.062*k,y+.212*k,z-.022*k,.027*k,.085*k,.03*k);
}

function castle(p,x,y,z) {
  p.box(0xbb8087,x,y+.106,z,.53,.22,.23);
  for(let i=-6;i<=6;i++) p.box(0xf4b68c,x+i*.042,y+.227,z+.099,.027,.033,.034);
  for(let i=-2;i<=2;i++) {
    const h=.496-.111*Math.abs(i),r=i===0?.107:.07;
    const px=x+i*.135,pz=z+.062*Math.abs(i);
    p.drum(0xf6be93,px,y+.5*h,pz,r,h,0,r*.86,10);
    p.drum(0xa64a57,px,y+h,pz,r,.033,0,r*1.08,10);
    p.drum(i%2?0x485681:0x6c4573,px,y+h+r,pz,r*1.21,r*2,.0,.002,10);
    p.ball(0xffca55,px,y+h+2*r,pz,.013);
    p.box(0x794760,px,y+h-.071,pz+r*.9,.022,.062,.008);
    if(!i) {
      p.drum(0xeaab52,px,y+h+2*r+.05,pz,.005,.097);
      p.box(0xec5654,px+.059,y+h+2*r+.073,pz,.114,.05,.006);
    }
  }
}

// A winding river and a broad sun path, all below the bridge deck.
function river(world) {
  const p=paint(), next=random(711);
  p.box(0x37859a,0,-.481,-3,14,.04,5.98);
  for(let i=0;i<155;i++) {
    const z=-next()*5.7,x=(next()-.5)*6;
    p.box(i%4?0x76bac0:0xffcd8f,x,-.457,z,.04+next()*.24,.002,.009,0,false);
  }
  for(let i=0;i<27;i++) {
    const z=-i*.17;
    p.box(0xffd996,-.51+.12*Math.sin(i*4),-.455,z,.06+next()*.24,.003,.02,0,false);
  }
  p.mesh(world);
}

function villages(world) {
  const p=paint(), next=random(1143);
  // Two staggered runs of pasture. Leave a river gorge beneath the centre.
  for(const side of [-1,1]) {
    for(let i=0;i<11;i++) {
      const z=-.77-.47*i,x=side*(1.74+i*.074+.16*next());
      const top=-.32+i*.035+.055*next();
      p.ball(0x76717a,x,-.56,z,.84,.39,.69,9);
      p.ball(i%2?0x649868:0x83a861,x,top-.36,z,.82,.37,.72,10);
      for(let j=0;j<5;j++) {
        const tx=x+side*(next()-.55)*.92, tz=z+(next()-.5)*.56;
        const ty=top-.25*((tx-x)**2+(tz-z)**2);
        if (j===1 && i>1) cottage(p,tx,ty,tz,.57+.42*next(),i%3?0xb74747:0x28707a);
        else pine(p,tx,ty,tz,.135+.205*next(),i%2?0x265665:0x2e7061);
      }
    }
    for(let i=0;i<7;i++) {
      const x=side*(1.33+.59*i);
      p.ball(0x997693,x,-.36,-5.56,.69,.47+.19*next(),.61,10);
    }
  }
  p.ball(0x705a74,1.95,-.353,-4.35,.72,.55,.63,12);
  p.ball(0xa3aa62,1.95,.053,-4.35,.62,.172,.56,12);
  castle(p,1.95,.173,-4.35);
  for(const [x,y,z,k] of [[1.36,-.303,-1.64,.88],[1.59,-.26,-1.93,1.17],[-1.46,-.235,-2.35,.73]])
    cottage(p,x,y,z,k,0xce5444);
  const x=-1.17,z=-2.86;
  p.ball(0x71a657,x,-.43,z,.374,.289,.427,9);
  p.drum(0xf7cf9c,x,-.003,z,.128,.354,0,.079,12);
  p.drum(0xb43f47,x,.238,z,.133,.149,0,.005,12);
  p.box(0x754452,x,-.119,z+.115,.054,.123,.018);
  p.mesh(world);
  const blades=paint();
  for(let i=0;i<4;i++) {
    const a=i*PI/2;
    blades.box(0x7c453f,.155*Math.cos(a),.155*Math.sin(a),0,.318,.012,.016,a);
    blades.box(0xffe4ae,.208*Math.cos(a),.208*Math.sin(a),.012,.202,.061,.01,a);
    blades.box(0xf07b50,.283*Math.cos(a),.283*Math.sin(a),.02,.014,.061,.009,a);
  }
  blades.drum(0xb54d39,0,0,.03,.036,.043,PI/2);
  const mill=blades.mesh(world);
  mill.position.set(x,.177,z+.152);
  return mill;
}

export function landscape(world) {
  evening(world);
  ridges(world);
  river(world);
  const mill=villages(world);
  const balloons=paint();
  for (const [x,y,z,r,c] of [[-2.17,.622,-5,.136,0xec5556],[.9,.454,-3.66,.082,0x1d9c9b],[-1.084,.589,-4.24,.058,0xec7041]]) {
    balloons.ball(c,x,y,z,r,r*1.11,r,12);
    balloons.drum(0xffdd92,x,y,z,r*1.01,r*.35,0,r,12);
    balloons.drum(c,x,y-r,z,r*.29,r*.76,0,r*.81,12);
    balloons.box(0x8a5246,x,y-r*1.81,z,r*.46,r*.36,r*.41);
    for(const k of [-1,1]) balloons.drum(0x7a4850,x+r*.18*k,y-1.47*r,z,.005,r*.42,0,.005,5);
  }
  const floats=balloons.mesh(world);
  const flight=paint();
  for(let j=0;j<5;j++) {
    const x=j*.218,y=Math.sin(j*1.15)*.174,z=.051*j;
    flight.ball(0x573356,x,y,z,.014,.017,.033,5,false);
    for(const k of [-1,1]) {
      flight.box(0x573356,x+k*.032,y+.019,z,.074,.016,.018,k*.53,false);
      flight.box(0x573356,x+k*.076,y+.032,z,.029,.01,.014,-k*.29,false);
    }
  }
  const birds=flight.mesh(world);
  return (t,bend)=>{
    mill.rotation.z=t*.48;
    floats.position.set(-bend*.11,.038*Math.sin(t*.62),0);
    birds.position.set((t*.29)%12-6,.48+.047*Math.sin(t*1.3),-4.27);
    birds.scale.y=.91+.19*Math.sin(t*6);
  };
}
