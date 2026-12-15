// One SDK transaction per visit. The game owns the merged geometry, the
// transaction owns all source meshes and atlas textures until rollback.
import { AssetManager } from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import compactUrl from './art/valley-compact.glb?url';
import wideUrl from './art/valley-wide.glb?url';

export const BAKED_LIGHT = /* glsl */ `
  uniform sampler2D colourMap, detailMap, surfaceMap, glowMap;
  #define USE_NORMALMAP_TANGENTSPACE
  #include <normalmap_pars_fragment>
  vec3 lightValley(vec3 p,vec3 view,vec3 normalAtPoint,vec2 uv) {
    vec3 albedo=texture2D(colourMap,uv).rgb;
    vec3 orm=texture2D(surfaceMap,uv).rgb;
    vec3 glow=texture2D(glowMap,uv).rgb;
    vec3 detail=texture2D(detailMap,uv).xyz*2.-1.;
    detail.xy*=.65;
    vec3 n=normalize(normalAtPoint);
    mat3 tbn=getTangentFrame(p,n,uv);
    n=normalize(tbn*detail);
    if(!gl_FrontFacing) n=-n;
    vec3 sun=normalize(vec3(-.54,.76,.36));
    float key=max(0.,dot(n,sun));
    float gleam=pow(max(0.,dot(n,normalize(sun+view))),mix(62.,9.,orm.g));
    vec3 light=vec3(.61,.69,.78)+vec3(1.04,.88,.64)*key;
    vec3 spec=mix(vec3(.22),albedo,orm.b)*gleam*(1.-orm.g);
    vec3 windows=glow*(1.25+.14*sin(time*4.+p.x*9.))*(1.+.22*enchant);
    return (light*albedo+spec)*mix(.38,1.,orm.r)+windows;
  }
`;

// Mapping x depends on depth. Transform the normals by the inverse transpose
// of that local stretch and shear. Depth itself stays in wall metres.
function fitModel(parts,fit) {
  const geometry=mergeGeometries(parts.map(p=>p.geometry));
  const {position,normal}=geometry.attributes;
  let i=0;
  for(const part of parts) {
    const house=/^(Apothecary|Shingles)/.test(part.name);
    const end=i+part.geometry.attributes.position.count;
    for(;i<end;i++) {
      const x=position.getX(i), y=position.getY(i), d=-position.getZ(i);
      const px=fit.xAt(x,d);
      const sx=(fit.xAt(x+.001,d)-px)*1000;
      const shear=(fit.xAt(x,d-.001)-px)*1000;
      const nx=normal.getX(i)/sx, ny=normal.getY(i)/(house?fit.houseY:fit.sy);
      const nz=normal.getZ(i)-nx*shear;
      const length=Math.hypot(nx,ny,nz)||1;
      normal.setXYZ(i,nx/length,ny/length,nz/length);
      position.setXY(i,px,fit.yAt(y,house));
    }
  }
  return geometry;
}

export function loadValleyArt(land,fit) {
  const assets=AssetManager.createGLTFLoadTransaction();
  let disposed=false, ready=false;
  const timer=setTimeout(()=>{ ready=true; },2700);
  const loading=assets.stage(fit.wide ? wideUrl : compactUrl,'valley').then(({gltf})=>{
    if (disposed) return;
    const parts=gltf.scene.children;
    const mat=parts[0]?.material;
    if(parts.length!==9 || !mat?.map || !mat.normalMap || !mat.roughnessMap ||
       !mat.emissiveMap || !parts.every(p=>p.isMesh && p.material===mat &&
         p.geometry.attributes.normal && p.geometry.attributes.uv)) {
      throw new Error('Incomplete valley geometry or atlas');
    }
    const model=fitModel(parts,fit);
    const material=land.material;
    Object.assign(material.uniforms,{
      colourMap:{value:mat.map}, detailMap:{value:mat.normalMap},
      surfaceMap:{value:mat.roughnessMap}, glowMap:{value:mat.emissiveMap},
    });
    // Keep the existing mesh and its current PlayWall unfold state.
    material.defines.BAKED=1;
    material.needsUpdate=true;
    land.geometry.dispose();
    land.geometry=model;
  }).catch(error=>{
    if(!disposed) console.warn('Potion Pour is using the procedural valley',error);
  }).finally(()=>{
    clearTimeout(timer);
    ready=true;
  });
  return {
    get ready(){ return ready; },
    dispose(){
      disposed=true;
      clearTimeout(timer);
      // PlayWall disposes the attached geometry and material with the wall.
      loading.then(()=>assets.rollback());
    },
  };
}
