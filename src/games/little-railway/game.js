import waystopsURL from './model/Waystops.glb?url';
import {interaction} from './journey/interaction.js';
import { AssetManager } from '@iwsdk/core';
import { sfx } from '../kit.js';
import { skyTexture } from './journey/texture.js';
import { railway, mineEnabled } from './journey/play.js';
const url=new URL('./model/emerald-express.glb',import.meta.url).href;
// Static Vite glob deliberately matches nothing until the artist bake lands.
const kit=import.meta.glob('./model/*Kit.glb',{eager:true,query:'?url',import:'default'})['./model/TrackKit.glb'];
function instance(asset){
  const scene=asset.scene.clone();
  scene.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry=o.geometry.clone();
    o.material=o.material.clone();
  });
  return scene;
}

export default {
  create(ctx) {
    const input=mineEnabled?interaction(ctx.world):null;
    let game,disposed=false,error;
    const state={phase:'preparing'};
    ctx.room.setPortal(false);
    Promise.all([
      AssetManager.loadGLTF(url,'little-railway-engine'),
      AssetManager.loadGLTF(new URL('./model/Windroot.glb',import.meta.url).href,'little-railway-windroot'),
      AssetManager.loadGLTF(new URL('./model/Gates.glb',import.meta.url).href,'little-railway-gates'),
      AssetManager.loadGLTF(new URL('./model/Wayside.glb',import.meta.url).href,'little-railway-wayside'),
      AssetManager.loadGLTF(new URL('./model/LanternMarsh.glb',import.meta.url).href,'little-railway-marsh'),
      skyTexture(new URL('./journey/summer-sky.webp',import.meta.url).href),
      skyTexture(new URL('./journey/sundown.webp',import.meta.url).href),
      skyTexture(new URL('./journey/billows.webp',import.meta.url).href),
      mineEnabled?null:AssetManager.loadGLTF(waystopsURL,'little-railway-waystops').catch(()=>null),
      mineEnabled?null:skyTexture(new URL('./journey/lotus-garden.webp',import.meta.url).href).catch(()=>null),
      kit?AssetManager.loadGLTF(kit,'little-railway-trackkit').catch(()=>null):null
    ]).then(([asset,station,gates,props,marsh,daySky,painting,billows,waystops,garden,trackKit])=>{
      if(disposed){garden?.dispose();daySky.dispose();painting.dispose();billows.dispose();return}
      game=railway({...ctx,garden,windroot:instance(station),gateModel:instance(gates),
        waystops:waystops&&instance(waystops),trackKit:trackKit?.scene,scenery:props.scene,marshModel:instance(marsh),daySky,painting,billows},instance(asset),sfx);
    }).catch(e=>{error=e});
    return {get ready(){return !!game||!!error},get state(){return game?.state??state},
      update(dt,t,touches,hands){if(error)throw error;if(game)game.update(dt,hands,input?.update(game))},
      dispose(){disposed=true;input?.dispose();game?.dispose()}
    };
  }
};
