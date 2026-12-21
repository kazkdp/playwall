import { AlwaysStencilFunc, DoubleSide, ReplaceStencilOp, Path, Shape, ShapeGeometry,
  SRGBColorSpace, TextureLoader } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { Carver, blue, brass, cream, gold, ink, lit, mesh, roll, scarlet, surface, TAU } from './craft.js';
import { OFFSET } from './rink.js';
import panorama from './valley.webp?url';

// Write the reserved depth-window bit before the opaque scenery pass.
export function aperture(group,w,h,z) {
  function trace(shape,inset) {
    const a=w/2-inset,b=h/2-inset,c=Math.min(.047,h*.08,w*.08)-inset;
    shape.moveTo(-a+c,-b); shape.lineTo(a-c,-b); shape.quadraticCurveTo(a,-b,a,-b+c);
    shape.lineTo(a,b-c); shape.quadraticCurveTo(a,b,a-c,b);
    shape.lineTo(-a+c,b); shape.quadraticCurveTo(-a,b,-a,b-c);
    shape.lineTo(-a,-b+c); shape.quadraticCurveTo(-a,-b,-a+c,-b);
    return shape;
  }
  // The core outline draws over foreground props. This depth-tested rim
  // disappears cleanly where the table emerges through the glass.
  for (const [outer,inner,color] of [[0,.004,0x8c4d22],[.004,.007,0xffdd82],[.007,.01,0x9dfaff]]) {
    const band=trace(new Shape(),outer);
    band.holes.push(trace(new Path(),inner));
    mesh(group,new ShapeGeometry(band,6),ink({color}),0,0,z+.001);
  }
  const shape=trace(new Shape(),.0098);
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
    const a=(u-.5)*1.23+Math.pow(u*2-1,27)*1.21;
    return [Math.sin(a)*17, 4.65-(1-v)*11.9,OFFSET-Math.cos(a)*17];
  }),sky);
  const rng=roll(62), town=new Carver(), flags=[], crowds=[];
  // Stop at the rampart. Extending this floor to the sky shell occludes
  // the roofs and fills the horizon when looking down from standing height.
  const back=-OFFSET-2.71, depth=OFFSET-back;
  town.box(0x99644d,0,-.91,back+depth/2,12,.13,depth);
  // The long court reveals the paving between the stands and the far rail.
  const stoneRoll=roll(159), rows=Math.ceil(depth/.32), pitch=depth/rows;
  for (let row=0;row<rows;row++) {
    const z=back+row*pitch;
    for (let i=-11;i<=11;i++) {
      const x=(i+(row%2)*.5)*.49;
      const tile=[0xc38963,0xd99c73,0xd09367,0xe4ad7a][Math.floor(stoneRoll()*4)];
      town.add(surface(1,1,(u,v)=>[x+(u-.5)*.48,-.839,z+(1-v)*(pitch-.009)]),tile);
    }
  }
  const stone=[0xd7a269,0xe7b67e,0xca885e,0xf2c994];
  const tile=()=>stone[Math.floor(rng()*4)];
  // Recessed parapet with staggered courses. Leave both painted towers
  // and the waterfall visible above the guests on the stands.
  for (let i=-12;i<=12;i++) {
    const x=i*.279, z=back;
    for(let j=-2;j<4;j++) town.box(tile(),x+(j%2)*.14,-.59+.152*j,z,.275,.15,.232);
    town.box(0x794539,x,-.092,z,.28,.046,.273);
    town.box(0xffdb9f,x,-.038,z,.278,.07,.282);
    town.box(tile(),x,.057,z,.159,.122,.211);
    town.box(0xffdea7,x,.127,z,.17,.022,.226);
  }
  for (const side of [-1,1]) {
    const mast=side*1.51, mastZ=-OFFSET-2.33;
    town.drum(0x643120,mast,.415,mastZ,.017,1.13,.017,8);
    town.box(gold,mast,.886,mastZ+.026,.32,.023,.027);
    town.oval(gold,mast,.98,mastZ,.043,.056,.043,8);
    flags.push(standard(parent,mast,.304,mastZ+.04,side<0?'#a62132':'#173b87'));
    // Two ranks of villagers on limestone terraces along the flanks.
    for (let row=0;row<2;row++) {
      for (let j=0;j<6;j++) {
        const x=side*(1.44+row*.31+j*.172),z=OFFSET-.89-j*.39;
        const y=-.075+row*.251+j*.022;
        town.box(0x794339,x,y-.51,z,.36,1.04,.399,0,-side*.413);
        for (let course=0;course<4;course++) {
          town.box(tile(),x,y-.17-course*.141,z,.383,.134,.419,0,-side*.413);
        }
        town.box(0xae7059,x,y-.074,z,.39,.035,.415,0,-side*.34);
        town.box(0xffdaa4,x,y+.027,z,.412,.086,.413,0,-side*.34);
        town.box(0x795945,x-side*.177,y-.265,z-.08,.051,.22,.094,0,-side*.413);
        // The flower boxes are staggered to keep hands clear of the railing.
        if(row===0 && j%2===0) {
          const ledge=x-side*.194;
          town.box(0x78412c,ledge,y-.124,z-.086,.105,.102,.342,0,-side*.41);
          for (let k=-2;k<=2;k++) {
            const xx=ledge-k*side*.026,zz=z-.086+k*.06;
            town.oval(k%2===0?0x479363:0x65833b,xx,y-.065,zz,.087,.072,.061,7);
            town.oval(k%2===0?0xffca36:0xff6b78,xx-side*.05,y-.018,zz,.035,.031,.034,7);
          }
        }
        if (j===0) {
          const faceZ=z+.234;
          const edge=side*(x*side-.037);
          // Softly pleated team colours on the ends of the grandstands.
          for (const [u0,u1,color] of [[-.5,.5,side<0?blue:scarlet],[-.49,-.44,gold],[.44,.49,gold]]) {
            town.add(surface(10,2,(u,v)=>{
              const w=u0+u*(u1-u0);
              const drape=(1-v)*(.34-.174*Math.abs(w));
              return [edge+w*.252,y-.065-drape,faceZ+side*w*.105+.016*Math.cos(18*w)+(color===gold?.012:0)];
            }),color);
          }
          town.box(brass,edge,y-.071,faceZ,.33,.028,.043,0,-side*.41);
          town.box(gold,edge,y-.224,faceZ+.029,.077,.077,.018,0,-side*.41,.785);
          town.box(cream,edge,y-.224,faceZ+.039,.035,.035,.02,0,-side*.41,.785);
        }
        const tone=[0xffbc89,0xac6643,0xed9c69,0xffd291][Math.floor(rng()*4)];
        const coat=[0x237383,0xd96133,0x354a91,0xf1bc55,0x6c8147,0x8d3150][(j+row)%6];
        const folk=crowds[(j+row)%3]??=new Carver();
        const X=x+side*(j%2?.042:-.068),H=y+.184+rng()*.05;
        const hair=[0x4c302c,0x845038,0xe18435][j%3];
        folk.oval(coat,X,H-.17,z,.113,.167,.11,8);
        folk.oval(hair,X,H+.064,z,.113,.119,.123,8);
        folk.oval(tone,X-side*.034,H+.04,z+.032,.098,.102,.108,10);
        for (let k of [-1,1]) {
          folk.oval(0x30252c,X-side*.093+k*.026,H+.055,z+.108+side*k*.022,.012,.02,.012,6);
          folk.oval(tone,X-side*.088,H-.065,z+k*.112,.037,.048,.04,6);
        }
        folk.oval(0x7a3032,X-side*.095,H+.009,z+.104,.024,.017,.02,6);
        folk.oval(0xffaa94,X-side*.098,H-.001,z+.109,.014,.006,.015,6);
        folk.drum(0xffdf8e,X,H-.052,z,.087,.021,.094,9);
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
    // Tie the silk pennants to the mast, out of the clear central view.
    for(let i=0;i<11;i++){
      const f=i/10,x=side*(1.59+f*2.16),y=.91+f*.66-.187*Math.sin(f*Math.PI);
      const z=mastZ+f*1.4;
      town.add(surface(2,1,(u,v)=>[x+(u-.5)*v*.17,y-(1-v)*.214,z-.058*(1-v)]),
        [scarlet,cream,blue,gold][i%4]);
      town.box(0x633823,x,y,z,.274,.011,.011,0,-side*.57,side*(.28-.25*Math.cos(f*Math.PI)));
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
