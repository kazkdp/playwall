// Headless GLB acceptance checks for the three future shells. No texture decode.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Box3,Vector3,Texture} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const limits={Bramble:[142,8000],SunsetCab:[136,6000],SunsetTrailer:[100,4000]};
const names=process.argv.slice(2);
for(const name of names.length?names:Object.keys(limits)){
 const [length,budget]=limits[name];
 const buf=readFileSync(new URL('../../model/'+name+'.glb',import.meta.url));
 const json=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
 assert.ok(!json.animations&&!json.skins&&!json.cameras,'Only static shells');
 assert.ok((json.images?.length??0)<=1&&!json.images?.some(im=>im.uri),'One embedded atlas at most');
 assert.ok(!json.buffers.some(b=>b.uri),'Self-contained GLB');
 const loader=new GLTFLoader();
 loader.register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new Texture())}));
 const {scene}=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'');
 const hull=new Box3().setFromObject(scene,true);
 const lo=hull.min.multiplyScalar(1000),hi=hull.max.multiplyScalar(1000);
 const size=hull.getSize(new Vector3());
 console.log(name,'bounds (mm)',lo.toArray(),hi.toArray());
 assert.ok(lo.x>=-60.01&&hi.x<=60.01&&Math.abs(lo.x+hi.x)<4&&size.x>=100,'Width or lateral pivot');
 assert.ok(lo.z>=-length-.01&&hi.z<=length+.01&&size.z>=length*1.8,'Length or longitudinal pivot');
 assert.ok(Math.abs(lo.y-50)<.1&&hi.y<=170.01&&hi.y>=140,'Deck or roof height');
 let tris=0,calls=0;
 for(const o of scene.children){
   assert.ok(o.isMesh&&o.children.length===0&&[name,name+'Lights'].includes(o.name),'Flat named meshes only');
   assert.ok(o.position.length()<1e-6&&o.quaternion.angleTo(scene.quaternion)<1e-6&&
     o.scale.distanceTo(scene.scale)<1e-6,'Apply transforms');
   assert.ok(o.material.opacity===1&&!o.material.transparent&&!o.material.transmission,'Opaque surfaces only');
   tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
   calls++;
 }
 assert.ok(scene.getObjectByName(name)&&calls<=2&&tris<=budget,'Mesh name, batch or triangle budget');
 console.log('OK',calls,'draws',tris,'triangles',buf.length,'bytes');
}
