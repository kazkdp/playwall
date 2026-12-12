import * as T from 'three';
import {mesh} from './art.js';

// One texture for both signboards. Keep the lettering legible at oblique angles.
export function signs(parent){
 if(typeof document==='undefined')return;
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
 const g=canvas.getContext('2d');
 for(let i=0;i<2;i++){
   g.save();g.translate(i*512,0);
   g.fillStyle=i?'#67252a':'#103c39';g.fillRect(0,0,512,128);
   g.strokeStyle='#f0b966';g.lineWidth=5;g.strokeRect(7,7,498,114);
   g.fillStyle='#ffebbd';g.font='bold 54px Georgia,serif';g.textAlign='center';
   g.fillText(i?'ROSEBANK':'PINE HOLLOW',256,83,420);
   for(const x of [28,484]){g.beginPath();g.arc(x,64,6,0,Math.PI*2);g.fill()}
   g.restore();
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const geo=new T.PlaneGeometry(.132,.033,1,1);
 const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv');
 const vertices=[],coords=[];
 for(const side of [-1,1])for(const i of geo.index.array){
   vertices.push(pos.getX(i)+side*.174,pos.getY(i)+.026,.316);
   coords.push(uv.getX(i)*.5+(side>0?.5:0),uv.getY(i));
 }
 geo.dispose();
 const boards=new T.BufferGeometry();
 boards.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 boards.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 mesh(parent,boards,new T.MeshBasicMaterial({map:texture}));
}

// Soft occlusion on the platform. All static objects and all moving feet
// share one small instanced draw, with no shadow camera or depth texture.
export function contacts(parent){
 const n=64,pixels=new Uint8Array(n*n*4);
 for(let i=0;i<n*n;i++){
   const d=((i%n+.5)/n*2-1)**2+((Math.floor(i/n)+.5)/n*2-1)**2;
   pixels.set([255,255,255,Math.round(172*Math.max(0,1-d)**2)],4*i);
 }
 const map=new T.DataTexture(pixels,n,n);
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const shade=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({map,color:0x311424,transparent:true,depthWrite:false}),24);
 parent.add(shade);shade.frustumCulled=false;
 const matrix=new T.Matrix4();
 function add(x,z,w,h){
   matrix.makeScale(w,1,h).setPosition(x,.05222,z);
   shade.setMatrixAt(shade.count++,matrix);
 }
 shade.count=0;
 for(const side of [-1,1]){
   add(side*.137,.101,.071,.046);
   add(side*.119,.268,.057,.027);
   add(side*.084,.210,.019,.021);
   for(const x of [.093,.153])add(side*x,.163,.024,.022);
 }
 const fixed=shade.count;
 return guests=>{
   shade.count=fixed;
   for(const {body} of guests){
     const {x,z}=body.position;
     if(body.visible&&Math.abs(x)<.279){
       add(x,z,.021,.016);
       add(x-.006,z-.003,.025,.019);
     }
   }
   shade.instanceMatrix.needsUpdate=true;
 };
}
