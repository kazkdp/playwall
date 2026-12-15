import {bramble,emerald,sunset,retireTrain} from './journey/fleet.js';
import engineURL from './model/emerald-express.glb?url';
import brambleURL from './model/Bramble.glb?url';
import cabURL from './model/SunsetCab.glb?url';
import trailerURL from './model/SunsetTrailer.glb?url';
import coachURL from './model/LanternCoach.glb?url';
import {performanceMonitor} from './journey/performance.js';
import waystopsURL from './model/Waystops.glb?url';
import {interaction} from './journey/interaction.js';
import { AssetManager, DEFAULT_ASSET_LOAD_TIMEOUT_MS } from '@iwsdk/core';
import { sfx } from '../kit.js';
import { skyTexture } from './journey/texture.js';
import { railway, mineEnabled } from './journey/play.js';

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

// Stage each train outside IWSDK's persistent cache. The mounted scene
// takes ownership on success. Failed or late loads stay with the transaction.
async function loadTrain(name,timeout=8000){
  const tx=AssetManager.createGLTFLoadTransaction();
  const urls=name===bramble?{bramble:brambleURL}:name===sunset?
    {cab:cabURL,trailer:trailerURL}:mineEnabled?{engine:engineURL}:{engine:engineURL,coachModel:coachURL};
  const models={};
  let timer;
  const loading=Promise.allSettled(Object.entries(urls).map(async ([key,url])=>{
    const {source,gltf}=await tx.stage(url,key);
    // A model borrowed from another cache user must survive our disposal.
    const scene=source==='cache'?instance(gltf):gltf.scene;
    if(source==='cache')scene.traverse(o=>{
      if(o.material?.map)o.material.map=o.material.map.clone();
    });
    models[key]=scene;
  }));
  try{
    await Promise.race([loading,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Train download timed out')),timeout);
    })]);
    if(!models.engine&&!models.bramble&&!(models.cab&&models.trailer))throw new Error('Missing '+name);
    return models;
  }catch(error){
    // stage() can finish after the deadline. Roll back only once it settles.
    loading.then(()=>tx.rollback());
    throw error;
  }finally{clearTimeout(timer)}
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
    let initial;
    function releaseInitial(){
      if(initial)for(const scene of Object.values(initial))retireTrain(scene);
      initial=null;
    }
    Promise.all([
      loadTrain(emerald,DEFAULT_ASSET_LOAD_TIMEOUT_MS).then(models=>{
        initial=models;
        if(disposed||error)releaseInitial();
      }),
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
    ]).then(([,station,gates,props,marsh,daySky,painting,billows,waystops,hillSky,trackKit])=>{
      if(disposed)return;
      game=railway({...ctx,loadTrain,coachModel:initial.coachModel,hillSky,windroot:instance(station),gateModel:instance(gates),
        waystops:waystops&&instance(waystops),trackKit:trackKit?.scene,scenery:props.scene,marshModel:instance(marsh),daySky,painting,billows},initial.engine,sfx);
      initial=null;
      pending.clear();
      monitor=performanceMonitor(ctx);
    }).catch(e=>{error=e;releasePending();releaseInitial()});
    return {get ready(){return !!game||!!error},get state(){return game?.state??state},
      update(dt,t,touches,hands){
        if(error)throw error;
        if(!game)return;
        monitor?.begin();
        game.update(dt,hands,input?.update(game));
        monitor?.end(game.state);
      },
      dispose(){disposed=true;releasePending();releaseInitial();input?.dispose();monitor?.dispose();game?.dispose()}
    };
  }
};
