import {Grabbed,GrabSystem,OneHandGrabbable} from '@iwsdk/core';
import {Mesh,MeshBasicMaterial,SphereGeometry,ShaderMaterial,NoBlending} from 'three';

// Use the SDK hand skeleton for the same passthrough cutout as PlayWall's
// other digging games. Keep the SDK outline and nearer crystal facets intact.
export function interaction(world){
 const mask=new ShaderMaterial({
   transparent:true,depthWrite:false,blending:NoBlending,
   vertexShader:`
     #include <common>
     #include <skinning_pars_vertex>
     void main(){
       #include <skinbase_vertex>
       vec3 transformed=position-normal*.0012;
       #include <skinning_vertex>
       gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
     }`,
   fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
 });
 const skins=new Map();
 function showHands(){
   for(const side of ['left','right']){
     const model=world.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model;
     let w=skins.get(side);
     if(w&&(w.model!==model||!w.skin.parent)){
       w.clone.removeFromParent();skins.delete(side);w=null;
     }
     if(!w&&model){
       let skin;
       model.traverse(o=>{if(!skin&&o.isSkinnedMesh&&o.renderOrder<998)skin=o});
       if(!skin?.parent)continue;
       const clone=skin.clone(false);
       clone.material=mask;clone.renderOrder=998;clone.frustumCulled=false;
       skin.parent.add(clone);
       w={model,skin,clone};skins.set(side,w);
     }
     if(w)w.clone.visible=w.skin.visible;
   }
 }
 const system=world.getSystem(GrabSystem);
 const proxy=new Mesh(new SphereGeometry(.022,8,6),new MeshBasicMaterial({colorWrite:false,depthWrite:false}));
 proxy.name='Little Railway sunstone';
 let entity;
 function clear(){
   if(entity){
     if(entity.hasComponent(Grabbed))system?.forceRelease(entity);
     entity.dispose();entity=null;proxy.removeFromParent();
   }
   for(const w of skins.values())w.clone.removeFromParent();
   skins.clear();
 }
 function update(game){
   const state=game.state;
   if(state.phase!=='loading'||state.inside){clear();return null}
   showHands();
   if(!entity&&state.pickup&&system){
     entity=world.createTransformEntity(proxy);
     entity.addComponent(OneHandGrabbable,{translate:true,rotate:false});
   }
   if(!entity)return null;
   if(entity.hasComponent(Grabbed))return system.getHolderHand(entity);
   if(state.pickup)proxy.position.copy(state.pickup).applyMatrix4(game.root.matrixWorld);
   else{entity.dispose();entity=null;proxy.removeFromParent()}
   return null;
 }
 return {update,dispose(){clear();mask.dispose();proxy.geometry.dispose();proxy.material.dispose()}};
}
