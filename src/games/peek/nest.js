import * as T from 'three';
import { windowed } from './fracture.js';

// One faceted five-point seal, also used as the key to the golden door.
export function sealGeometry(){
  const p=[],colors=[],color=new T.Color();
  function tip(i){
    const a=i*Math.PI/5,r=i%2 ? .5 : 1;
    return [r*Math.sin(a),r*Math.cos(a),0];
  }
  for(const s of [-1,1])for(let i=0;i<10;i++){
    p.push(...tip(i),...tip(i+1),0,0,.36*s);
    color.setHex(i%2?0xffa31c:0xffe55b);
    colors.push(...color.toArray(),...color.toArray(),1,.94,.55);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

// The whole loft and its ten miniature keepsakes share one draw. Each
// souvenir owns a contiguous range so only earned pieces join the shelf.
export function nest(parent){
  const pos=[],colors=[],ranges=[];
  const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,14,9),
    cylinder=new T.CylinderGeometry(1,1,1,20),cone=new T.ConeGeometry(1,1,14),
    star=sealGeometry(),pivot=new T.Object3D(),v=new T.Vector3(),color=new T.Color();
  function part(g,c,x,y,z,w,h,d,roll=0,pitch=0){
    pivot.position.set(x,y,z);pivot.rotation.set(pitch,0,roll);pivot.scale.set(w,h,d);pivot.updateMatrix();
    const {position,normal}=g.attributes;
    for(let i=0;i<(g.index?.count??position.count);i++){
      const k=g.index?g.index.getX(i):i;
      v.fromBufferAttribute(position,k).applyMatrix4(pivot.matrix);pos.push(v.x,v.y,v.z);
      if(normal){
        v.fromBufferAttribute(normal,k).transformDirection(pivot.matrix);
        color.setHex(c).multiplyScalar(.82+.18*v.y-.13*v.x+.08*v.z);
      }else color.fromBufferAttribute(g.attributes.color,k);
      colors.push(color.r,color.g,color.b);
    }
  }
  const box=(...a)=>part(cube,...a);
  const ball=(c,x,y,z,r,h=r,d=r,a=0)=>part(orb,c,x,y,z,r,h,d,a);
  const gold=0xffbd46,cream=0xffedb5,wood=0x853e35,oak=0xc9723e,blue=0x234067;
  // Wrap the player in timber, with a round moonlit window over the mantel.
  box(0x392450,0,.67,0,3,2.8,3);
  for(let i=-8;i<=8;i++){
    box(i%2?0x345771:0x305168,i*.16,.6,-1.27,.157,2,.08);
    box(i%2?0x995039:0xaf583c,i*.17,-.39,0,.168,.08,2.9);
  }
  for(const s of [-1,1]){
    box(wood,s*1.21,.42,0,.15,1.65,2.85);
    box(0x6e3235,s*.64,1.08,0,1.56,.14,2.88,-s*.46);
    for(let k=0;k<6;k++)box(oak,s*.64,1.01,-1.15+k*.45,1.56,.08,.09,-s*.46);
    box(0x673443,s*.92,.45,-1.16,.09,1.61,.12);
    for(let k=0;k<3;k++)ball(0xc44458,s*.83,.31+k*.29,-1.06,.073,.4,.09);
    ball(gold,s*.83,.4,-1.02,.082,.045,.11);
  }
  for(const [z,r,c] of [[-1.19,.46,wood],[-1.16,.43,gold],[-1.13,.41,0x182754]])
    ball(c,0,.55,z,r,r,.025);
  ball(cream,.17,.65,-1.1,.117,.117,.009);
  ball(0x182754,.208,.686,-1.085,.101,.101,.009);
  for(let j=0;j<26;j++){
    const r=.36*Math.sqrt(j/26),a=j*2.4;
    part(star,gold,r*Math.cos(a),.55+r*Math.sin(a),-1.095,.011,.012,.01);
  }
  box(oak,0,.55,-1.07,.028,.8,.033);
  box(oak,0,.55,-1.07,.8,.028,.033);
  for(let i=-8;i<=8;i++){
    const y=.84+i*i*.0037;
    box(wood,.11*i,y,-.86,.114,.008,.01,.067*i);
    ball(i%3?0xffdc78:0xff9071,.11*i,y-.03,-.86,.022,.03,.022);
  }
  // Braided rug, flight journals, and two pendant lanterns.
  for(const [i,c] of [gold,0xa93147,cream,0x167678,0x214f69].entries())
    part(cylinder,c,0,-.349+i*.003,-.42,.76-i*.062,.005,.55-i*.05);
  for(const s of [-1,1]){
    box(wood,s*.65,.76,-.63,.009,.65,.009);
    part(cylinder,gold,s*.65,.49,-.63,.098,.037,.098);
    ball(cream,s*.65,.394,-.63,.081,.111,.081);
    part(cylinder,oak,s*.65,.295,-.63,.071,.026,.071);
    for(let i=0;i<4;i++){
      box([blue,0xc94532,0x228682,oak][i],s*.58,-.314+.067*i,-.76,.29,.064,.21);
      box(cream,s*.585,-.314+.067*i,-.65,.25,.041,.01);
    }
  }
  for(const y of [.142,-.113]){
    box(wood,0,y,-.9,1.16,.051,.23);
    box(gold,0,y+.013,-.78,1.16,.01,.014);
  }
  const fixed=pos.length/3;
  for(let id=0;id<10;id++){
    const x=(id%5-2)*.216,y=id<5?.17:-.085,z=-.872,start=pos.length/3;
    part(cylinder,gold,x,y,z,.077,.018,.064);
    const bead=(c,u,h,r,b=r,a=0)=>ball(c,x+u,y+h,z,r,b,r,a);
    if(id===0){
      box(oak,x,y+.074,z,.025,.124,.024,-.14);
      for(let k=-2;k<=2;k++)bead(0x37bc73,k*.026,.141-.009*k*k,.021,.058,-k*.83);
    }else if(id===1){
      bead(0xffe941,0,.081,.042,.063);
      for(const s of [-1,1])bead(0x91edff,s*.051,.12,.024,.052,-s*.48);
    }else if(id===2){
      bead(0xb5b1ff,0,.084,.073);
      for(let i=0;i<3;i++)ball(0x7976b9,x+.036*Math.cos(2*i),y+.084+.034*Math.sin(2*i),z+.061,.015);
    }else if(id===3){
      box(0x43b73b,x,y+.067,z,.014,.122,.014);
      for(let k=0;k<8;k++)bead(gold,.05*Math.cos(k*.785),.112+.05*Math.sin(k*.785),.023);
      ball(wood,x,y+.112,z+.021,.035);
    }else if(id===4){
      for(let k=-1;k<=1;k++)bead(cream,k*.043,.06,.046,k?.043:.079);
    }else if(id===5){
      bead(0xeefaff,0,.062,.057);bead(0xffffff,0,.141,.042);
      ball(0xff752a,x,y+.14,z+.041,.012);
      for(const s of [-1,1])ball(blue,x+s*.017,y+.152,z+.038,.006);
    }else if(id===6){
      bead(cream,0,.06,.033,.054);bead(0xff4855,0,.117,.077,.053);
      for(let j=-1;j<=1;j++)ball(cream,x+.037*j,y+.135,z+.065-.012*j*j,.011);
    }else if(id===7){
      bead(0x22ae81,0,.096,.034,.085);
      for(const s of [-1,1])bead(0x2ac18a,s*.04,.09,.02,.049,-s*.56);
      bead(0xff6684,0,.175,.022);
    }else if(id===8)part(star,gold,x,y+.097,z,.091,.091,.08,.25);
    else{
      part(cylinder,cream,x,y+.068,z,.051,.118,.051);
      part(cone,0x9a6bee,x,y+.165,z,.075,.085,.075);
      box(wood,x,y+.049,z+.05,.031,.064,.012);
    }
    ranges.push([start,pos.length/3-start]);
  }
  for(const g of [cube,orb,cylinder,cone,star])g.dispose();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=windowed(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  const mesh=new T.Mesh(geo,mat);mesh.name='Peek’s loft';mesh.visible=false;parent.add(mesh);
  geo.setIndex(new T.BufferAttribute(new Uint32Array(pos.length/3),1));
  function collect(themes){
    const idx=Array.from({length:fixed},(_,i)=>i);
    for(const theme of themes){
      const [start,n]=ranges[theme];
      for(let i=0;i<n;i++)idx.push(start+i);
    }
    geo.index.array.set(idx);geo.index.needsUpdate=true;geo.setDrawRange(0,idx.length);
  }
  return {mesh,collect};
}
