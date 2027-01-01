import { AssetManager } from '@iwsdk/core';
import { ceramic } from './toys.js';
import boat from './assets/boat.glb?url';
import clown from './assets/fish-1.glb?url';
import tang from './assets/fish-2.glb?url';
import puffer from './assets/fish-3.glb?url';
import angel from './assets/fish-4.glb?url';
import lyre from './assets/fish-5.glb?url';
import sail from './assets/fish-6.glb?url';

// Models have baked transforms and vertex colours, plus optional WebP skin. Keep cached GLTF
// material, geometry and textures out of PlayWall's disposeGame traversal.
export function loadModels(boatRoot,fishRoots,inside,swim,crossing,alive) {
  return Promise.all([boat,clown,tang,puffer,angel,lyre,sail].map(async (url,i)=>{
    const gltf=await AssetManager.loadGLTF(url,'boombox-run-'+i);
    if (!alive()) return;
    const model=gltf.scene.clone(true);
    model.traverse(o=>{
      if (!o.isMesh) return;
      o.geometry.userData.shared=true;
      const map=o.material.map;
      if (map) map.userData.shared=true;
      o.material=i?ceramic(false,map,swim,crossing):inside;
      if(i===5)o.material.defines.GOLDEN=1;
    });
    (i?fishRoots[i-1]:boatRoot).add(model);
  }));
}
