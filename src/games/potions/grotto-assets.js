// Mount the PP15 tree over the existing playable root. IWSDK owns its
// source mesh and texture until the transaction is released.
import { Group, Matrix4, Mesh, ShaderMaterial, SRGBColorSpace } from 'three';
import { fitOak, oakAnchors } from './oak-fit.js';
import { fittedGarden } from './grotto-ferns.js';
import { ORCHARD_SPILL } from './oak-material.js';
import { ANCIENT_OAK, OAK_FRAME, OAK_GRAIN } from './ancient-oak.js';
import { CANOPY_LIGHT } from './lighting.js';
import { homeSight } from './home-sight.js';

function inspect({gltf}) {
  const [oak]=gltf.scene.children;
  gltf.scene.updateMatrixWorld(true);
  if(gltf.scene.children.length!==1 || !oak?.isMesh || oak.isSkinnedMesh ||
     oak.name!=='Oak' || !oak.matrixWorld.equals(new Matrix4())) throw Error('Invalid oak model');
  const {geometry:g,material:m}=oak;
  const {position,normal,uv,tangent}=g.attributes;
  if(!m.isMeshBasicMaterial || m.transparent || !m.map?.isTexture ||
     m.map.colorSpace!==SRGBColorSpace || m.map.image?.width!==2048 || m.map.image?.height!==2048 ||
     !g.index?.count || g.index.count%3 || tangent?.itemSize!==4 ||
     position?.itemSize!==3 || normal?.itemSize!==3 || uv?.itemSize!==2 ||
     ![position,normal,uv,tangent].every(a=>a.count===position.count && a.array.every(Number.isFinite)) ||
     g.index.array.some(i=>i>=position.count)) throw Error('Invalid oak surface');
  return {source:g,atlas:m.map};
}

function surface(geo,atlas,magic) {
  atlas.anisotropy=4;
  const material=new ShaderMaterial({
    uniforms:{...magic,atlas:{value:atlas}},
    vertexShader:`
      ${ORCHARD_SPILL}
      ${CANOPY_LIGHT}
      #ifndef USE_TANGENT
        attribute vec4 tangent;
      #endif
      ${OAK_FRAME}
      ${OAK_GRAIN}
      uniform float wind;
      varying vec2 st;
      varying vec3 p,eye,spill,key;
      uniform vec3 lampL,lampR,flameL,flameR;
      vec3 lantern(vec3 ray,vec3 flame) {
        float fall=max(0.,1.-dot(ray,ray)*9.);
        return mix(vec3(1.,.43,.094),flame,.38)*fall*fall*
          (.41+.72*max(0.,dot(normal,normalize(ray+vec3(.0001)))));
      }
      void main() {
        st=uv;
        p=position;
        eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
        spill=reflectedSap(p);
        float patchLight=sunPatch(p,wind);
        key=1.23*(lantern(lampL-p,flameL)+lantern(lampR-p,flameR));
        grainLayout();
        woodN=normal;
        woodT=tangent;
        dapple=patchLight;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec4 rackBands[3];
      uniform vec2 wallSize;
      varying vec2 st;
      varying vec3 p,eye,spill,key;
      uniform vec3 heartCentre,nectarLight;
      ${OAK_FRAME}
      ${ANCIENT_OAK}
      void main() {
        vec3 c=shadeOak(texture2D(atlas,st).rgb);
        for(int i=0;i<3;i++) {
          vec4 band=rackBands[i];
          vec2 d=abs(p.xy-band.xy);
          float contact=1.-smoothstep(.71*band.z,band.z+.035,d.x);
          float under=1.-smoothstep(.0,.092,abs(p.y-band.y+.026));
          c*=1.-band.w*contact*((1.-smoothstep(.0,.047,d.y))+.41*under);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(geo,material);
  mesh.name='Living oak';
  return mesh;
}

function retire(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}

export function stageOak(assets,url,{room,edge,fit,vines,magic,w,h,space}) {
  let exited=false,rolledBack=false;
  const group=new Group();
  const rollback=()=>{
    if(rolledBack) return;
    rolledBack=true;
    assets.rollback();
  };
  async function install() {
    let plants;
    try {
      if(!url) throw Error('Missing oak model');
      const model=await assets.stage(url,'oak');
      if(exited) return;
      const {source,atlas}=inspect(model);
      const oak=fitOak(source,w,h,space);
      group.add(surface(oak,atlas,magic));
      const home=magic.home.value;
      const anchors=oakAnchors(oak,w,h,space,home);
      if(anchors.lamps.some(p=>!p) || anchors.crystals.some(c=>!c.base)) {
        throw Error('Unseated oak hardware');
      }
      plants=fittedGarden(w,h,space,anchors);
      homeSight(room,magic)(group);
      // Publish synchronously. The vines, fruit clocks and wildlife retain
      // their original route objects. A failed fit restores the old seats.
      try {
        vines.seat([oak],anchors);
        room.add(group);
      } catch(error) {
        vines.seat([edge.geometry]);
        throw error;
      }
      fit.anchors.oak=anchors;
      magic.bakedOak.value=true;
      // Preserve the held-glass and Home masks of the foliage material.
      // Only the newly planted flowers and ferns remain in this draw.
      edge.geometry.dispose();
      edge.geometry=plants;
      edge.name='Root garden';
      return true;
    } catch(error) {
      group.removeFromParent();
      while(group.children.length) retire(group.children[0]);
      plants?.dispose();
      rollback();
      if(!exited) console.warn('Potion Pour retained the procedural oak',error);
      return false;
    }
  }
  // Give prewarm a chance to compile the final surfaces. Never stall the
  // first rack on a slow network. The playable fallback is already mounted.
  let ready=false;
  const timer=setTimeout(()=>{ready=true;},2700);
  const loading=install().finally(()=>{clearTimeout(timer);ready=true;});
  return {loading,get ready(){return ready;},dispose(){
    clearTimeout(timer);
    exited=true;
    group.removeFromParent();
    while(group.children.length) retire(group.children[0]);
    loading.then(rollback);
  }};
}
