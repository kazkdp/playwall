import {interaction} from './journey/interaction.js';
import { AssetManager } from '@iwsdk/core';
import { sfx } from '../kit.js';
import { valleyTexture } from './journey/lake.js';
import { railway } from './journey/play.js';
const url=new URL('./model/emerald-express.glb',import.meta.url).href;
export default {
  create(ctx) {
    const input=interaction(ctx.world);
    let game,disposed=false,error;
    const state={phase:'preparing'};
    ctx.room.setPortal(false);
    Promise.all([
      AssetManager.loadGLTF(url,'little-railway-engine'),
      valleyTexture(new URL('./journey/emerald-valley.webp',import.meta.url).href),
      valleyTexture(new URL('./journey/meadow.webp',import.meta.url).href),
      valleyTexture(new URL('./journey/washes.webp',import.meta.url).href)
    ]).then(([asset,painting,meadow,washes])=>{
      if(disposed){painting.dispose();meadow.dispose();washes.dispose();return}
      const engine=asset.scene.clone();
      engine.traverse(o=>{if(o.isMesh){o.geometry=o.geometry.clone();o.material=o.material.clone()}});
      game=railway({...ctx,painting,meadow,washes},engine,sfx);
    }).catch(e=>{error=e});
    return {get ready(){return !!game||!!error},get state(){return game?.state??state},
      update(dt,t,touches,hands){if(error)throw error;if(game)game.update(dt,hands,input.update(game))},
      dispose(){disposed=true;input.dispose();game?.dispose()}
    };
  }
};
