import brambleURL from './model/Bramble.glb?url';
import cabURL from './model/SunsetCab.glb?url';
import trailerURL from './model/SunsetTrailer.glb?url';
import coachURL from './model/LanternCoach.glb?url';
import {performanceMonitor} from './journey/performance.js';
import waystopsURL from './model/Waystops.glb?url';
import {interaction} from './journey/interaction.js';
import { AssetManager } from '@iwsdk/core';
import { sfx } from '../kit.js';
import { skyTexture } from './journey/texture.js';
import { railway, mineEnabled } from './journey/play.js';
const url=new URL('./model/emerald-express.glb',import.meta.url).href;
// The procedural supports also work in a checkout without the optional kit.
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
    let game,monitor,disposed=false,error;
    const state={phase:'preparing'};
    ctx.room.setPortal(false);
    // Until railway() takes ownership, an early exit or a failed model
    // load must also release skies that finish downloading afterwards.
    const pending=new Set();
    async function loadSky(url){
      const texture=await skyTexture(url);
      if(disposed||error)texture.dispose();
      else pending.add(texture);
      return texture;
    }
    function releasePending(){
      for(const texture of pending)texture.dispose();
      pending.clear();
    }
    const optional=(url,key)=>mineEnabled?null:AssetManager.loadGLTF(url,'little-railway-'+key).catch(()=>null);
    Promise.all([
      AssetManager.loadGLTF(url,'little-railway-engine'),
      AssetManager.loadGLTF(new URL('./model/Windroot.glb',import.meta.url).href,'little-railway-windroot'),
      AssetManager.loadGLTF(new URL('./model/Gates.glb',import.meta.url).href,'little-railway-gates'),
      AssetManager.loadGLTF(new URL('./model/Wayside.glb',import.meta.url).href,'little-railway-wayside'),
      AssetManager.loadGLTF(new URL('./model/LanternMarsh.glb',import.meta.url).href,'little-railway-marsh'),
      loadSky(new URL('./journey/summer-sky.webp',import.meta.url).href),
      loadSky(new URL('./journey/sundown.webp',import.meta.url).href),
      loadSky(new URL('./journey/billows.webp',import.meta.url).href),
      mineEnabled?null:AssetManager.loadGLTF(waystopsURL,'little-railway-waystops').catch(()=>null),
      mineEnabled?null:loadSky(new URL('./journey/honeywind.webp',import.meta.url).href).catch(()=>null),
      kit?AssetManager.loadGLTF(kit,'little-railway-trackkit').catch(()=>null):null,
      optional(coachURL,'coach'),optional(brambleURL,'bramble'),
      optional(cabURL,'sunset-cab'),optional(trailerURL,'sunset-trailer')
    ]).then(([asset,station,gates,props,marsh,daySky,painting,billows,waystops,hillSky,trackKit,coach,bramble,cab,trailer])=>{
      if(disposed)return;
      const models={bramble:bramble&&instance(bramble)};
      if(cab&&trailer){models.cab=instance(cab);models.trailer=instance(trailer)}
      game=railway({...ctx,models,coachModel:coach&&instance(coach),hillSky,windroot:instance(station),gateModel:instance(gates),
        waystops:waystops&&instance(waystops),trackKit:trackKit?.scene,scenery:props.scene,marshModel:instance(marsh),daySky,painting,billows},instance(asset),sfx);
      pending.clear();
      monitor=performanceMonitor(ctx);
    }).catch(e=>{error=e;releasePending()});
    return {get ready(){return !!game||!!error},get state(){return game?.state??state},
      update(dt,t,touches,hands){
        if(error)throw error;
        if(!game)return;
        monitor?.begin();
        game.update(dt,hands,input?.update(game));
        monitor?.end(game.state);
      },
      dispose(){disposed=true;releasePending();input?.dispose();monitor?.dispose();game?.dispose()}
    };
  }
};
