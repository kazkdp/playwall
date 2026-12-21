import { AlwaysStencilFunc, DoubleSide, ReplaceStencilOp, Shape, ShapeGeometry,
  SRGBColorSpace, TextureLoader } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { Carver, blue, cream, gold, ink, lit, mesh, roll, scarlet, surface, TAU } from './craft.js';
import panorama from './valley.webp?url';

// Write the reserved depth-window bit before the opaque scenery pass.
export function aperture(group,w,h,z) {
  const a=w/2-.004,b=h/2-.004,c=Math.min(.05,h*.08,w*.08);
  const shape=new Shape();
  shape.moveTo(-a+c,-b); shape.lineTo(a-c,-b); shape.quadraticCurveTo(a,-b,a,-b+c);
  shape.lineTo(a,b-c); shape.quadraticCurveTo(a,b,a-c,b);
  shape.lineTo(-a+c,b); shape.quadraticCurveTo(-a,b,-a,b-c);
  shape.lineTo(-a,-b+c); shape.quadraticCurveTo(-a,-b,-a+c,-b);
  mesh(group,new ShapeGeometry(shape,5),ink({
    colorWrite:false,depthTest:false,depthWrite:false,stencilWrite:true,
    stencilRef:0x80,stencilWriteMask:0xff,stencilFunc:AlwaysStencilFunc,stencilZPass:ReplaceStencilOp,
  }),0,0,z).renderOrder=-90;
}

function standard(root,x,y,z,color) {
  const map=canvasTex(128,256,g=>{
    g.fillStyle=color; g.fillRect(0,0,128,256);
    g.strokeStyle='#ffc760'; g.lineWidth=6; g.strokeRect(5,6,118,244);
    g.fillStyle='#ffe5b8';
    g.fillRect(27,95,74,45);
    for(let i=-1;i<=1;i++) {
      const X=64+i*27, Y=i===0?58:79;
      g.fillRect(X-10,Y,20,140-Y);
      for(let j=-1;j<=1;j++) g.fillRect(X-11+j*9,Y-7,5,10);
    }
    g.fillStyle=color; g.fillRect(55,121,18,21); g.beginPath(); g.arc(64,121,9,0,TAU); g.fill();
    g.beginPath(); g.moveTo(0,256); g.lineTo(64,216); g.lineTo(128,256); g.lineTo(0,256);
    g.globalCompositeOperation='destination-out'; g.fill();
  });
  const flag=mesh(root,surface(10,8,(u,v)=>[(u-.5)*.31,v*.58,0]),
    lit({map,alphaTest:.45,side:DoubleSide}),x,y,z);
  const positions=flag.geometry.attributes.position;
  return t=>{
    for (let i=0;i<positions.count;i++)
      positions.setZ(i,.023*Math.sin((i%11)*1.2+t*3)+.073*(1-Math.floor(i/11)/8)*(1+Math.sin(t*4+x)));
    positions.needsUpdate=true;
    flag.geometry.computeVertexNormals();
  };
}

export function courtyard(parent) {
  let ready=false;
  const sky=ink({color:0x86ccf4});
  const tx=new TextureLoader().load(panorama,()=>{ sky.color.set(0xffffff); ready=true; },
    undefined,()=>{ sky.map=null; sky.needsUpdate=true; ready=true; });
  tx.colorSpace=SRGBColorSpace;
  sky.map=tx;
  // Curve the painting around the viewer. Stretch only the outside margins
  // around to the sides to keep the silhouette visible from oblique angles.
  mesh(parent,surface(72,4,(u,v)=>{
    const a=(u-.5)*1.39+Math.pow(u*2-1,13)*1.32;
    return [Math.sin(a)*17, 4.98-(1-v)*12.8,-Math.cos(a)*17];
  }),sky);
  const rng=roll(62), town=new Carver(), flags=[], crowds=[];
  // Stop at the rampart. Extending this floor to the sky shell occludes
  // the roofs and fills the horizon when looking down from standing height.
  town.box(0xb78464,0,-.91,-1.19,12,.13,2.38);
  const stone=[0xe5c295,0xcba780,0xd9b483,0xf4d5a0];
  const tile=()=>stone[Math.floor(rng()*4)];
  for (let i=-9;i<=9;i++) {
    const x=i*.33, z=-2.57;
    town.box(tile(),x,-.52,z,.322,1.01,.29);
    town.box(0xd5976e,x,-.077,z,.328,.036,.34);
    town.box(0xffdaab,x,.01,z,.33,.074,.374);
    town.box(tile(),x,.113,z,.198,.154,.29);
    if (Math.abs(i)>3) {
      town.oval(i%2?0x467444:0x82a745,x,-.086,z-.48,.45,.37+rng()*.33,.52,8);
      town.oval(0xb2b94d,x+.13,.201,z-.25,.29,.19,.29,7);
    }
  }
  for (const side of [-1,1]) {
    for(let j=0;j<3;j++) {
      const x=side*[1.88,3.47,4.45][j], z=[-3.44,-3.94,-6.32][j];
      const h=[1.22,1.78,1.44][j], r=j===1?.51:.37;
      town.drum(tile(),x,(h-1)/2,z,r,h+1,r,12);
      for (let n=1;n<7;n++) {
        town.drum(n%2?0xcb9872:0xc99675,x,h-.18-n*.223,z,r+.008,.015,r+.008,12);
      }
      town.drum(0xb88969,x,h-.16,z,r,.105,r+.065,12);
      town.drum(0xffdbab,x,h-.05,z,r+.065,.15,r+.065,12);
      town.drum(j===0?0xaa4531:0x43548a,x,h+.32,z,r+.026,.78,.008,12);
      town.oval(gold,x,h+.72,z,.036,.053,.036,6);
      for (let i=0;i<12;i++) {
        const a=i*TAU/12;
        town.box(tile(),x+Math.sin(a)*(r+.015),h+.063,z+Math.cos(a)*(r+.015),.139,.138,.107,0,a);
        if (i%2===0) town.box(0x53404a,x+Math.sin(a)*r,h-.42,z+Math.cos(a)*r,.069,.21,.024,0,a);
      }
      if (j===0) {
        town.box(gold,x,h-.22,z+r+.06,.45,.029,.029);
        flags.push(standard(parent,x,h-.79,z+r+.071,side<0?'#bf2735':'#2951a6'));
      }
    }
    // Two ranks of villagers on limestone terraces along the flanks.
    for (let row=0;row<2;row++) {
      for (let j=0;j<6;j++) {
        const x=side*(1.44+row*.32+j*.138),z=-.89-j*.39;
        const y=-.033+row*.317+j*.027;
        town.box(tile(),x,y-.51,z,.365,1.04,.409,0,-side*.34);
        town.box(0xae7059,x,y-.074,z,.39,.035,.415,0,-side*.34);
        town.box(0xffdaa4,x,y+.027,z,.412,.086,.413,0,-side*.34);
        town.box(0x795945,x-side*.18,y-.23,z,.061,.3,.115,0,-side*.39);
        const tone=[0xffbc89,0xac6643,0xed9c69,0xffd291][Math.floor(rng()*4)];
        const coat=[0x237383,0xd96133,0x354a91,0xf1bc55,0x6c8147,0x8d3150][(j+row)%6];
        const folk=crowds[(j+row)%3]??=new Carver();
        const X=x+side*(j%2?.037:-.059),H=y+.198+rng()*.055;
        const hair=[0x4c302c,0x845038,0xe18435][j%3];
        folk.oval(coat,X,H-.17,z,.113,.167,.11,8);
        folk.oval(hair,X,H+.064,z,.113,.119,.123,8);
        folk.oval(tone,X-side*.034,H+.04,z+.032,.098,.102,.108,10);
        for (let k of [-1,1]) {
          folk.oval(0x30252c,X-side*.093+k*.026,H+.055,z+.108+side*k*.022,.012,.02,.012,6);
          folk.oval(tone,X-side*.088,H-.065,z+k*.112,.037,.048,.04,6);
        }
        folk.oval(0x7a3032,X-side*.095,H+.009,z+.104,.024,.017,.02,6);
        if (j%3) {
          folk.drum(hair,X,H+.106,z,.134,.025,.134,10);
          folk.drum(coat,X,H+.151,z,.12,.081,.075,10);
        }
        if (j%2) {
          folk.oval(coat,X-side*.069,H+.014,z+.145,.032,.104,.038,6);
          folk.oval(tone,X-side*.069,H+.117,z+.145,.039,.05,.044,6);
        }
      }
    }
    // Oak boughs framing the upper corners, with sun on the outside leaves.
    const leaf=[0x34492e,0x4b7229,0x91ac28,0xbfc842,0x70871b];
    town.drum(0x77411f,side*2.13,.99,-1.34,.115,1.56,.08,8,0,0,side*.37);
    town.drum(0x68321d,side*1.8,1.44,-1.27,.061,1.05,.043,8,0,0,side*1.1);
    for(let i=0;i<49;i++) {
      const d=rng();
      town.oval(leaf[i%5],(1.22+d*1.38)*side,1.69-.32*d+rng()*.44,-1.41+rng()*.82,
        .189,.102,.148,6,0,rng(),rng()-.6);
    }
    // A drooping line of alternating silk pennants.
    for (let i=0;i<14;i++) {
      const f=i/13, x=side*(1.03+f*2.9),y=.895+f*.86-.27*Math.sin(f*Math.PI);
      town.add(surface(1,1,(u,v)=>[x+(u-.5)*v*.19,y+v*.25,-2.96+f*1.56+.06*v]),
        [scarlet,cream,blue,gold][i%4]);
      town.box(0x704738,x,y+.25,-2.9+f*1.56,.30,.017,.017,0,-side*.49,side*(.3-.29*Math.cos(f*Math.PI)));
    }
  }
  town.finish(parent,{side:DoubleSide,roughness:.95});
  const groups=crowds.map(c=>c.finish(parent));
  return {
    get ready(){return ready;},
    update(t,party) {
      for (const wave of flags) wave(t);
      groups.forEach((g,i)=>{g.position.y=(party?.105:.028)*Math.abs(Math.sin(i+t*(party?8:3)));});
    }
  };
}
