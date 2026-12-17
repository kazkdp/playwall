// Offline only. Run with the directory containing the three original PP15 files.
// Keep the authored triangles, normals, colour WebP and UVs. A tangent can split
// at a mirrored seam even when the incoming glTF vertex is shared.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import * as Mikk from 'three/addons/libs/mikktspace.module.js';

const source=process.argv[2];
assert(source,'Supply the extracted PP15 directory');
const output=name=>new URL('./art/'+name,import.meta.url);
const size=2048;
async function channels(name) {
  const {info,data}=await sharp(join(source,name)).raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height,info.channels],[size,size,3]);
  return data;
}

// RG = tangent XY, B = occlusion, A = roughness. Positive Z is reconstructed
// after filtering. No metallic response on wood. No chroma subsampling.
const normal=await channels('TreeHero_Normal.png'),orm=await channels('TreeHero_ORM.png');
const rgba=Buffer.alloc(size*size*4);
for(let i=0,j=0;i<normal.length;i+=3,j+=4) {
  assert(normal[i+2]>=127 && !orm[i+2] && orm[i+1]>0,'Unexpected data channels');
  rgba[j]=normal[i];
  rgba[j+1]=normal[i+1];
  rgba[j+2]=orm[i];
  rgba[j+3]=orm[i+1];
}
const packed=await sharp(rgba,{raw:{width:size,height:size,channels:4}})
  .webp({lossless:true,effort:6}).toBuffer();
assert(rgba.equals(await sharp(packed).raw().toBuffer()),'Surface data lost in packing');

// This importer targets the PP15 format only, with one tightly packed view
// per accessor. Compute MikkTSpace once here, never on the headset.
const file=await readFile(join(source,'TreeHero.glb'));
const end=file.readUInt32LE(12)+20;
const gltf=JSON.parse(file.subarray(20,end)),bin=file.subarray(end+8);
const part=gltf.meshes[0].primitives[0];
assert.deepEqual(part.attributes,{POSITION:0,NORMAL:1,TEXCOORD_0:2});
assert.equal(part.indices,3);
assert.equal(gltf.bufferViews.length,5);
assert.equal(gltf.images[0].bufferView,4);
const views=gltf.bufferViews.map(v=>bin.subarray(v.byteOffset,v.byteOffset+v.byteLength));
function input(i,ArrayType) {
  const v=views[i];
  assert(!(gltf.accessors[i].byteOffset || gltf.bufferViews[i].byteStride));
  assert.equal(gltf.accessors[i].bufferView,i);
  return new ArrayType(v.buffer,v.byteOffset,v.length/ArrayType.BYTES_PER_ELEMENT);
}
const p=input(0,Float32Array),n=input(1,Float32Array),uv=input(2,Float32Array);
assert.equal(gltf.accessors[3].componentType,5123);
const index=input(3,Uint16Array);
function corners(a,width) {
  return Float32Array.from({length:index.length*width},(_,k)=>a[index[Math.floor(k/width)]*width+k%width]);
}
await Mikk.ready;
const frames=Mikk.generateTangents(corners(p,3),corners(n,3),corners(uv,2));
const seen=new Map(),arrays=[[],[],[],[]];
for(let i=0;i<index.length;i++) {
  const v=index[i],t=frames.subarray(i*4,i*4+4);
  // Same handedness correction as Three's computeMikkTSpaceTangents for glTF.
  t[3]*=-1;
  assert(t.every(Number.isFinite) && Math.abs(t[3])===1);
  const key=v+'/'+t.join('/');
  if(!seen.has(key)) {
    seen.set(key,seen.size);
    arrays[0].push(...p.subarray(3*v,3*v+3));
    arrays[1].push(...n.subarray(3*v,3*v+3));
    arrays[2].push(...uv.subarray(2*v,2*v+2));
    arrays[3].push(...t);
  }
  index[i]=seen.get(key);
}
assert(seen.size<65536);
part.attributes.TANGENT=gltf.accessors.length;
gltf.accessors.push({bufferView:5,componentType:5126,type:'VEC4',count:seen.size});
gltf.bufferViews.push({buffer:0,target:34962});
for(const [i,k] of [0,1,2,5].entries()) {
  views[k]=Buffer.from(new Float32Array(arrays[i]).buffer);
  if(i<3) gltf.accessors[i].count=seen.size;
}
const chunks=[];
let offset=0;
for(const [i,v] of views.entries()) {
  Object.assign(gltf.bufferViews[i],{byteOffset:offset,byteLength:v.length});
  const pad=Buffer.alloc((4-v.length%4)%4);
  chunks.push(v,pad);
  offset+=v.length+pad.length;
}
gltf.buffers[0].byteLength=offset;
const json=Buffer.from(JSON.stringify(gltf));
const metadata=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.from(file.subarray(0,20));
header.writeUInt32LE(28+metadata.length+offset,8);
header.writeUInt32LE(metadata.length,12);
const chunkHeader=Buffer.from(file.subarray(end,end+8));
chunkHeader.writeUInt32LE(offset);
await writeFile(output('TreeHero.glb'),Buffer.concat([header,metadata,chunkHeader,...chunks]));
await writeFile(output('oak-surface.webp'),packed);
console.log(seen.size,'vertices,',index.length/3,'triangles,',packed.length,'bytes of packed surface data');
