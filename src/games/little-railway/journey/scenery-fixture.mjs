// Read shipped GLB meshes in Node without a browser image decoder.
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Texture} from 'three';

export async function loadScene(name){
 const buf=readFileSync(new URL('../model/'+name+'.glb',import.meta.url));
 const loader=new GLTFLoader();
 loader.register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new Texture())}));
 return (await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')).scene;
}
