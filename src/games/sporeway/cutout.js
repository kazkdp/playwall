import { ShaderMaterial,NoBlending } from 'three';

// Depth-tested passthrough silhouette, using the same inset and shared
// skeleton as the IWSDK visual. Never dispose the borrowed geometry.
export function cutout(world){
  const mat=new ShaderMaterial({
    transparent:true,blending:NoBlending,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
        #include <skinbase_vertex>
        vec3 transformed=position-normal*.0012;
        #include <skinning_vertex>
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
  });
  const slots=[{id:'left'},{id:'right'}];
  return {
    update(){
      for(const h of slots){
        const model=world?.input?.xr?.visualAdapters?.hand?.[h.id]?.visual?.model;
        if(h.skin?.parent && model===h.model){h.copy.visible=h.skin.visible;continue}
        h.copy?.removeFromParent();h.skin=h.copy=null;h.model=model;
        model?.traverse(o=>{if(!h.skin && o.isSkinnedMesh && o.renderOrder!==999)h.skin=o});
        if(!h.skin?.parent)continue;
        const copy=h.copy=h.skin.clone(false);
        copy.material=mat;copy.renderOrder=998;copy.frustumCulled=false;h.skin.parent.add(copy);
      }
    },
    dispose(){for(const h of slots)h.copy?.removeFromParent();mat.dispose()},
  };
}
