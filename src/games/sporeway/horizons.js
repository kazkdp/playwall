import { SRGBColorSpace,TextureLoader } from 'three';
import { mapFor,nextLevel } from './landscape.js';
import { ease } from './layout.js';

// Bluebell Hollow is the only valley with a painted horizon. Load it during
// the crossing before, and let it go once the party has moved on.
const url=new URL('./bluebells.webp',import.meta.url).href;

export function horizons(){
  const loader=new TextureLoader();
  const uniforms={painting:{value:null},painted:{value:0},veil:{value:0},wind:{value:0}};
  let texture,firstLight;
  function release(){
    texture?.dispose();
    texture=firstLight=undefined;uniforms.painting.value=null;
  }
  return {uniforms,update(s,scene){
    const {map,time,wind}=s.world,wanted=map===2||mapFor(nextLevel(s.level))===2;
    if(wanted && !texture && typeof Image!=='undefined'){
      texture=loader.load(url,undefined,undefined,()=>{ /* Keep the sky gradient. */ });
      texture.colorSpace=SRGBColorSpace;uniforms.painting.value=texture;
    }else if(!wanted && texture)release();
    if(map===2 && texture?.image && firstLight===undefined)firstLight=time;
    uniforms.painted.value=firstLight===undefined?0:ease((time-firstLight)*2);
    uniforms.veil.value=scene.mist;
    uniforms.wind.value=wind;
  },dispose:release};
}
