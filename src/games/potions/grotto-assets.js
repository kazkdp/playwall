// PP15 production seam. The procedural room is already playable when
// either download begins. IWSDK owns both source scenes and their maps.
import { Group, Matrix4, Mesh, ShaderMaterial, SRGBColorSpace } from 'three';
import { fitOak, oakAnchors } from './oak-fit.js';
import { grottoStone, ROCKS, slateKit } from './grotto-shape.js';
import { fittedGarden } from './grotto-ferns.js';
import { PORTAL_CLIP } from './grotto.js';
import { ORCHARD_SPILL } from './oak-material.js';
import { ANCIENT_OAK, OAK_FRAME, OAK_GRAIN } from './ancient-oak.js';
import { CANOPY_LIGHT, SUN_DIRECTION } from './lighting.js';
import { homeSight } from './home-sight.js';

function inspect({gltf},names) {
  const parts=new Map(),identity=new Matrix4();
  let atlas;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{
    if(!o.isMesh) return;
    const {geometry:g,material:m}=o;
    const {position,normal,uv}=g.attributes;
    const map=m.map;
    const frame=g.attributes.tangent;
    if(o.name==='Oak' && (frame?.itemSize!==4 || frame.count!==position?.count ||
        !frame.array.every(Number.isFinite))) throw Error('Invalid oak tangent frame');
    if(parts.has(o.name) || !names.includes(o.name) || o.isSkinnedMesh ||
       !m.isMeshBasicMaterial || m.transparent || !map?.isTexture ||
       map.colorSpace!==SRGBColorSpace || map.image?.width!==2048 || map.image?.height!==2048 || (atlas && atlas!==map) ||
       !o.matrixWorld.equals(identity) || !g.index?.count || g.index.count%3 ||
       position?.itemSize!==3 || normal?.itemSize!==3 || uv?.itemSize!==2 ||
       normal.count!==position.count || uv.count!==position.count ||
       ![position,normal,uv].every(a=>a.array.every(Number.isFinite)) ||
       g.index.array.some(i=>i>=position.count)) {
      throw Error('Invalid grotto part '+o.name);
    }
    parts.set(o.name,g);
    atlas=map;
  });
  if(parts.size!==names.length) throw Error('Incomplete grotto model');
  return {parts,atlas};
}

function surface(geo,atlas,magic,oak) {
  atlas.anisotropy=4;
  const material=new ShaderMaterial({
    uniforms:{...magic,atlas:{value:atlas}},defines:oak?{OAK:1}:{},
    vertexShader:`
      ${ORCHARD_SPILL}
      ${CANOPY_LIGHT}
      #ifdef OAK
        #ifndef USE_TANGENT
          attribute vec4 tangent;
        #endif
        ${OAK_FRAME}
        ${OAK_GRAIN}
      #else
        attribute float exposure;
      #endif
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
        #ifdef OAK
          grainLayout();
          woodN=normal;
          woodT=tangent;
          dapple=patchLight;
        #else
          float sky=clamp(.34+.66*dot(normal,${SUN_DIRECTION}),0.,1.);
          float lip=sky*sky*(.37+.63*patchLight);
          float cool=max(0.,dot(normal,vec3(.78,.46,-.42)));
          key+=mix(vec3(.19,.36,.47),vec3(.97,.98,.81),sky)*(.77+.28*patchLight);
          key+=vec3(.56,.33,.10)*lip+vec3(.043,.28,.32)*cool*cool;
          key*=exposure*exposure;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec4 rackBands[3];
      uniform vec2 wallSize;
      varying vec2 st;
      varying vec3 p,eye,spill,key;
      uniform vec3 heartCentre,nectarLight;
      #ifdef OAK
        ${OAK_FRAME}
        ${ANCIENT_OAK}
      #endif
      void main() {
        #ifndef OAK
          ${PORTAL_CLIP}
        #endif
        vec3 c=texture2D(atlas,st).rgb;
        #ifdef OAK
          c=shadeOak(c);
          for(int i=0;i<3;i++) {
            vec4 band=rackBands[i];
            vec2 d=abs(p.xy-band.xy);
            float contact=1.-smoothstep(.71*band.z,band.z+.035,d.x);
            float under=1.-smoothstep(.0,.092,abs(p.y-band.y+.026));
            c*=1.-band.w*contact*((1.-smoothstep(.0,.047,d.y))+.41*under);
          }
        #else
          // Let the oak own the warm light. Subdue the strong painted
          // striations on the slate, retaining the moss on upward faces.
          float moss=smoothstep(.002,.053,c.g-c.r);
          float tone=dot(c,vec3(.32,.51,.17));
          vec3 shale=mix(vec3(.019,.032,.042),vec3(.116,.164,.181),smoothstep(.012,.37,tone));
          vec3 velvet=c*vec3(.89,1.10,.76);
          c=mix(shale+.19*c,velvet,.88*moss)*key;
          float depth=max(0.,-p.z);
          c*=mix(vec3(.30,.37,.49),vec3(.81,.87,.91),smoothstep(-.17,.076,p.z));
          // Cool the fractured returns behind the sunlit outer lips.
          c*=mix(vec3(.54,.68,.87),vec3(1.08,1.04,.97),smoothstep(-.061,.07,p.z));
          // The first return catches a little blue-green bounce. Stop
          // at the next course to keep the silhouettes against darkness.
          float bounce=smoothstep(.02,.24,depth)*(1.-smoothstep(.28,.68,depth));
          c+=vec3(.002,.017,.019)*bounce*(.33+key);
          c+=spill*(.07+.21*c);
          c*=1.-smoothstep(.04,1.12,depth);
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(geo,material);
  mesh.name=oak?'Living oak':'Grotto slate';
  return mesh;
}

function retire(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}

export function stageGrotto(assets,urls,{room,edge,scene,vines,magic,w,h,space}) {
  let exited=false,rolledBack=false;
  const group=new Group();
  const rollback=()=>{
    if(rolledBack) return;
    rolledBack=true;
    assets.rollback();
  };
  async function install() {
    let backing,plants;
    try {
      if(!urls?.oak || !urls?.stones) throw Error('Missing grotto model');
      // Neither stage may still be using the transaction at rollback.
      const results=await Promise.allSettled([
        assets.stage(urls.oak,'grotto-oak'),assets.stage(urls.stones,'grotto-stones'),
      ]);
      if(exited) return;
      for(const r of results) if(r.status==='rejected') throw r.reason;
      const tree=inspect(results[0].value,['Oak']),rocks=inspect(results[1].value,ROCKS);
      const oak=fitOak(tree.parts.get('Oak'),w,h,space);
      group.add(surface(oak,tree.atlas,magic,true));
      const home=magic.home.value;
      const anchors=oakAnchors(oak,w,h,space,home);
      if(anchors.lamps.some(p=>!p) || anchors.crystals.some(c=>!c.base)) {
        throw Error('Unseated grotto hardware');
      }
      const stones=slateKit(rocks.parts,w,h,scene.fit,home);
      group.add(surface(stones,rocks.atlas,magic,false));
      backing=grottoStone(w,h,space,home,scene.fit,true);
      plants=fittedGarden(w,h,space,anchors,stones);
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
      scene.anchors.oak=anchors;
      magic.bakedOak.value=true;
      scene.stone.geometry=backing;
      scene.geo.dispose();
      scene.geo=backing;
      // Preserve the held-glass and Home masks of the foliage material.
      // Only the newly planted flowers and ferns remain in this draw.
      edge.geometry.dispose();
      edge.geometry=plants;
      edge.name='Root and slate garden';
      return true;
    } catch(error) {
      group.removeFromParent();
      while(group.children.length) retire(group.children[0]);
      backing?.dispose();
      plants?.dispose();
      rollback();
      if(!exited) console.warn('Potion Pour retained the procedural grotto',error);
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
