import * as T from 'three';

// Sweep a counter-clockwise section along Z. Split face normals at each
// machined edge. Each face can have its own finish in the same draw.
function section(profile,length,capped=true){
  const xyz=[],rgb=[],uv=[],indices=[];
  function vertex(i,side,color){
    const [x,y]=profile[i];
    xyz.push(x,y,side*length/2);
    uv.push((side+1)/2,.5+x/.021);
    rgb.push(...color);
  }
  for(let i=0;i<profile.length;i++){
    const j=(i+1)%profile.length,n=xyz.length/3;
    const c=new T.Color(profile[i][2]).toArray();
    vertex(i,-1,c);vertex(j,-1,c);vertex(j,1,c);vertex(i,1,c);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  if(capped)for(const side of [-1,1]){
    const n=xyz.length/3;
    for(let i=0;i<profile.length;i++){
      vertex(i,side,[.56,.41,.3]);
      if(i>=2)indices.push(n,n+i-(side>0?1:0),n+i-(side>0?0:1));
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

export function chamfer(x,y,b,length){
  return section([[-x+b,-y,0xb89d88],[x-b,-y,0xdabca9],[x,-y+b,0xe4d5c8],
    [x,y-b,0xfff1d8],[x-b,y,0xffffff],[-x+b,y,0xfff1d8],
    [-x,y-b,0xe4d5c8],[-x,-y+b,0xdabca9]],length);
}

// The grain is baked once. Mip levels soften the fine pores at room scale.
function oak(){
  const w=256,h=64,bytes=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h;
    const knot=Math.exp(-((u-.32)**2*105+(v-.57)**2*24));
    const ring=v*68+1.35*Math.sin(6*u+4*v)+knot*7;
    const grain=206+18*Math.sin(ring)+13*Math.cos(2.4*ring)+
      9*Math.sin(173*u+91*j)-30*knot-35*Math.max(0,Math.cos(4*ring))**8;
    bytes.set([grain,grain*.95,grain*.86,255],4*(j*w+i));
  }
  const tex=new T.DataTexture(bytes,w,h);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export function joinery(batch){
  // The room rails retain the original running surface and gauge.
  const sleepers=batch(chamfer(.0085,.007,.0015,.128).rotateY(Math.PI/2),0x683822,600);
  sleepers.material.map=oak();
  sleepers.material.roughness=.58;
  const rails=batch(section([
    [-.004,-.0045,0x52473f],[.004,-.0045,0x807166],[.004,-.003,0xb08763],
    [.0014,-.002,0x625955],[.0014,.001,0x94755b],[.0033,.002,0xc8bbae],
    [.0033,.0038,0xffecd0],[.0026,.0045,0xffffff],[-.0026,.0045,0xffecd0],
    [-.0033,.0038,0xc8bbae],[-.0033,.002,0x94755b],[-.0014,.001,0x625955],
    [-.0014,-.002,0xb08763],[-.004,-.003,0x807166]
  ],1,false).scale(.88,1,1),0xc3b6aa,1200);
  Object.assign(rails.material,{metalness:.55,roughness:.26});
  const plates=batch(chamfer(.011,.0014,.0006,.015),0x533d32,1200);
  const screws=batch(new T.CylinderGeometry(.00225,.003,.0028,6,1,false),0xfac571,1200);
  Object.assign(screws.material,{metalness:.48,roughness:.28});
  for(const o of [sleepers,plates,rails])o.material.vertexColors=true;
  return {sleepers,plates,screws,rails};
}
