// Offline only. Run after a fresh Blender PNG bake, before shipping the GLB.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const [input,output]=process.argv.slice(2);
assert(input&&output&&input!==output,'Usage: node blender/pack-atlas.mjs source.glb packed.glb');
const glb=readFileSync(input);
const n=glb.readUInt32LE(12);
const doc=JSON.parse(glb.subarray(20,20+n));
const bin=glb.subarray(28+n);
assert.equal(glb.readUInt32LE(20+n),bin.length);
assert.equal(doc.buffers.length,1);
assert.equal(doc.images.length,1);
const [image]=doc.images;
assert.equal(image.mimeType,'image/png');
const view=doc.bufferViews[image.bufferView];
const start=view.byteOffset??0;
const end=start+view.byteLength;
const data=execFileSync('magick',['png:-','-quality','94','-define','webp:method=6',
  '-define','webp:use-sharp-yuv=true','webp:-'],{input:bin.subarray(start,end),maxBuffer:16*1024*1024});
assert.equal(data.toString('ascii',8,12),'WEBP');
const ext='EXT_texture_webp';
for(const texture of doc.textures){
  assert.equal(texture.source,0);
  (texture.extensions??={})[ext]={source:texture.source};
  delete texture.source;
}
for(const key of ['extensionsUsed','extensionsRequired']){
  (doc[key]??=[]).push(ext);
}
image.mimeType='image/webp';
// Shift everything after the atlas by a multiple of four, preserving alignment.
const delta=4*Math.ceil((data.length-view.byteLength)/4);
const body=Buffer.concat([bin.subarray(0,start),data,Buffer.alloc(view.byteLength+delta-data.length),bin.subarray(end)]);
for(const other of doc.bufferViews){
  if(other===view)continue;
  const offset=other.byteOffset??0;
  if(offset>=end)other.byteOffset=offset+delta;
  else assert(offset+other.byteLength<=start,'Overlapping atlas buffer');
}
view.byteLength=data.length;
doc.buffers[0].byteLength+=delta;
const json=Buffer.from(JSON.stringify(doc));
const header=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const prefix=Buffer.from(glb.subarray(0,20));
prefix.writeUInt32LE(28+header.length+body.length,8);
prefix.writeUInt32LE(header.length,12);
const chunk=Buffer.from(glb.subarray(20+n,28+n));
chunk.writeUInt32LE(body.length,0);
writeFileSync(output,Buffer.concat([prefix,header,chunk,body]));
